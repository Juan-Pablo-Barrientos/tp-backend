import { v2 } from "cloudinary";
import dotenv from "dotenv";
import { NextFunction, Request, Response } from "express";
import jwt, { type SignOptions } from "jsonwebtoken";
import process from "node:process";
import { hashPassword, isHashedPassword, verifyPassword } from "../../auth/password";
import { AuthenticatedRequest } from "../../auth/interfaces/authenticated_request.interface";
import { MessageResponse } from "../../auth/responses/Message.response";
import { IdParams } from "../../contracts/common/id_param";
import { addUserRequest } from "../../contracts/requests/user/addUser.request";
import { changePasswordRequest } from "../../contracts/requests/user/changePassword.request";
import { emailxistRequest } from "../../contracts/requests/user/emailExist.request";
import { loginRequest } from "../../contracts/requests/user/login.request";
import { updateUserRequest } from "../../contracts/requests/user/updateUser.request";
import { userExistRequest } from "../../contracts/requests/user/userExist.request";
import { ErrorHelper } from "../../core/helpers/error.helper";
import * as models from "../../models/index";
const cloudinary = v2;
dotenv.config({ path: `.env.${process.env.ENV}` });
// .env (gitignored) manda sobre los placeholders de .env.<ENV>, pero solo en claves Cloudinary: un override global pisaría PORT del entorno.
const localEnv = dotenv.config({ path: ".env" }).parsed || {};
for (const k of ["CLOUD_NAME", "API_KEY", "API_SECRET", "SECURE"]) {
  if (localEnv[k] !== undefined) process.env[k] = localEnv[k];
}
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.API_KEY,
  api_secret: process.env.API_SECRET,
  secure: process.env.SECURE === "true",
});

// Subida desde memoria (multer memoryStorage): sin archivo en disco en serverless.
interface UploadStreamOptions {
  use_filename?: boolean;
  unique_filename?: boolean;
  overwrite?: boolean;
}
type UploadStreamResult = Awaited<ReturnType<typeof cloudinary.uploader.upload>>;
const uploadToCloudinary = (buffer: Buffer, options: UploadStreamOptions) =>
  new Promise<UploadStreamResult>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) =>
      err || !result ? reject(err ?? new Error("Cloudinary upload failed")) : resolve(result),
    );
    stream.end(buffer);
  });

const getUserById = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const userID = req.params.id;
    const response = await models.User.findByPk(userID, {
      attributes: { exclude: ["password"] },
    });
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json(MessageResponse.Error("User Not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const withoutPassword = (user: { toJSON(): Record<string, unknown> }): Record<string, unknown> => {
  const json = user.toJSON();
  delete json.password;
  return json;
};

const changePassword = async (req: Request<Record<string, string>, unknown, changePasswordRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const { newPassword, oldPassword } = req.body;
    if (!newPassword) {
      return res
        .status(400)
        .json(MessageResponse.Error("new password field is required."));
    }
    if (!oldPassword) {
      return res
        .status(400)
        .json(MessageResponse.Error("old password field is required."));
    }
    // La identidad sale del JWT (la ruta ya paso authenticateJWT), no de un
    // id que mande el body: antes cualquier usuario podia cambiar la
    // password de otro conociendo la suya... y el front Angular manda
    // `userId`, que el campo `id` requerido ni siquiera aceptaba.
    // Solo un Admin puede actuar sobre otra cuenta, indicandola por body.
    const authUser = (req as AuthenticatedRequest).user;
    if (!authUser) {
      return res.status(401).json(MessageResponse.Forbidden);
    }
    const claimedId = req.body.id ?? req.body.userId;
    const isAdmin = authUser.role === "Admin";
    if (claimedId != null && Number(claimedId) !== authUser.id_user && !isAdmin) {
      return res.status(403).json(MessageResponse.Forbidden);
    }
    const targetId = isAdmin && claimedId != null ? Number(claimedId) : authUser.id_user;
    const response = await models.User.findByPk(targetId);
    if (response != null) {
      if (verifyPassword(oldPassword, String(response.getDataValue("password")))) {
        await response.update({ password: hashPassword(newPassword) });
        return res.status(200).json(MessageResponse.Ok(withoutPassword(response)));
      } else {
        return res.status(404).json(MessageResponse.Error("Wrong password."));
      }
    } else {
      return res.status(404).json(MessageResponse.Error("User not found."));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getAllUser = async (req: Request, res: Response<MessageResponse<unknown>>) => {
  try {
    const response = await models.User.findAll({
      attributes: { exclude: ["password"] },
    });
    return res.status(200).json((MessageResponse.Ok(response)));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};
const userExist = async (req: Request<userExistRequest>, res: Response) => {
  try {
    const username = req.params.username;
    const response = await models.User.findOne({ where: { username } });
    if (response != null) {
      return res
        .status(200)
        .json({ msg: `User exist.`, error: false, exist: true });
    } else {
      return res
        .status(200)
        .json({ msg: `User not found.`, error: false, exist: false });
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};
const emailExist = async (req: Request<emailxistRequest>, res: Response) => {
  try {
    const email = req.params.email;
    const response = await models.User.findOne({ where: { email } });
    if (response != null) {
      return res
        .status(200)
        .json({ msg: `Email exist.`, error: false, exist: true });
    } else {
      return res
        .status(200)
        .json({ msg: `Email not found.`, error: false, exist: false });
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const USER_ROLES = ["Client", "Author", "Admin"] as const;

// El registro publico no puede auto-asignarse un rol privilegiado: sin un
// JWT de Admin valido el rol queda forzado a Client (se ignora el del body;
// el front Angular manda "Client"). Solo un Admin autenticado puede crear
// usuarios con otro rol, y debe ser uno valido.
const resolveRegistrationRole = (req: Request, requestedRole: string | undefined): string | null => {
  const authHeader = req.headers.authorization;
  const authSecret = process.env.AUTH_SECRET;
  if (authHeader?.toLowerCase().startsWith("bearer ") && authSecret) {
    try {
      const payload = jwt.verify(authHeader.split(/\s+/)[1], authSecret);
      if (typeof payload !== "string" && payload.role === "Admin" && typeof payload.id_user === "number") {
        const role = requestedRole ?? "Client";
        return (USER_ROLES as readonly string[]).includes(role) ? role : null;
      }
    } catch {
      // token invalido: se trata como registro anonimo (rol Client)
    }
  }
  return "Client";
};

const addUser = async (req: Request<Record<string, string>, unknown, addUserRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const { name, surname, username, password, email, phoneNumber } = req.body;
    const role = resolveRegistrationRole(req, req.body.role);

    if (!name) {
      return res
        .status(400)
        .json(MessageResponse.Error("name field is required."));
    }
    if (!surname) {
      return res
        .status(400)
        .json(MessageResponse.Error("surname field is required."));
    }
    if (!username) {
      return res
        .status(400)
        .json(MessageResponse.Error("username field is required."));
    }
    if (!password) {
      return res
        .status(400)
        .json(MessageResponse.Error("password field is required."));
    }
    if (!email) {
      return res
        .status(400)
        .json(MessageResponse.Error("email field is required."));
    }
    if (!role) {
      return res
        .status(400)
        .json(MessageResponse.Error("invalid role field."));
    }
    if (!phoneNumber) {
      return res
        .status(400)
        .json(MessageResponse.Error("phone number field is required."))
    }
    const alreadyExistingUser =
      (await models.User.findOne({ where: { username } })) ??
      (await models.User.findOne({ where: { email } }));

    if (alreadyExistingUser === null) {
      // Allowlist explicita (sin spread del body): nada de id/postPermission/
      // subscribed forzados por el cliente mas alla de estos campos.
      const optional = req.body as addUserRequest & { subscribed?: boolean; bio?: string; path_img?: string };
      const userInstance = models.User.build({
        name,
        surname,
        username,
        email,
        phoneNumber,
        role,
        subscribed: optional.subscribed,
        bio: optional.bio,
        path_img: optional.path_img,
        password: hashPassword(password),
      });
      await userInstance.save();
      res.status(200).json(MessageResponse.Ok(withoutPassword(userInstance)));
    } else {
      res.status(409).json(MessageResponse.Error("User already exist"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};
const updateUser = async (req: Request<IdParams, unknown, updateUserRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const userID = req.params.id;
    const user = await models.User.findByPk(userID);
    let img: { buffer: Buffer } | undefined;
    const files = req.files as Record<string, { buffer: Buffer }[]> | undefined;
    if (files && Object.keys(files).length !== 0) {
      img = files["myImage"][0];
    }
    if (img) {
      const options = {
        use_filename: false,
        unique_filename: false,
        overwrite: true,
      };
      const result = await uploadToCloudinary(img.buffer, options);
      req.body.path_img = result.secure_url;
    }
    if (user) {
      const body: Record<string, unknown> = { ...(req.body as Record<string, unknown>) };
      if (typeof body.password === "string" && body.password) {
        body.password = hashPassword(body.password);
      }
      user.set(body);
      await user.save();
      res.status(200).json(MessageResponse.Ok(withoutPassword(user)));
    } else {
      res.status(404).json(MessageResponse.Error("User not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const deleteUser = async (req:  Request<IdParams>,res: Response<MessageResponse<unknown>>) => {
  try {
    const userID = req.params.id;
    const user = await models.User.findByPk(userID);
    if (user) {
      await user.destroy();
      res
        .status(200)
        .json(MessageResponse.Ok("User deleted successfully"));
    } else {
      res.status(404).json(MessageResponse.Error("User not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getUserByIdWithPosts = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const userID = req.params.id;
    const response = await models.User.findByPk(userID, {
      attributes: { exclude: ["password"] },
      include: [
        {
          model: models.Posts,
          include: [{ model: models.Categories, paranoid: false }],
        },
      ],
    });
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json(MessageResponse.Error("User not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const login = async (req: Request<Record<string, string>, unknown, loginRequest>, res: Response<MessageResponse<unknown>>, next: NextFunction) => {
  const body = req.body;
  try {
    const user = await loginCore(body);
    if (user) return res.status(200).send(MessageResponse.Ok(user));
    else return res.status(404).send(MessageResponse.Error("User or password are incorrect"));
  } catch (error) {
    return next(error);
  }
};

const loginCore = async (usernPass: loginRequest) => {
  const userLogin = await loginRepository(usernPass);
  if (userLogin) {
    const userToJson = userLogin.toJSON();
    if (userToJson) {
      const storedPassword = String(userToJson.password ?? "");
      if (verifyPassword(usernPass.password, storedPassword)) {
        // Upgrade transparente de contraseñas legacy en texto plano.
        if (!isHashedPassword(storedPassword)) {
          await userLogin.update({ password: hashPassword(usernPass.password) });
        }
        const authSecret = process.env.AUTH_SECRET;
        if (!authSecret) {
          throw new Error("AUTH_SECRET is not configured");
        }

        const authExpires = process.env.AUTH_EXPIRES;
        const signOptions: SignOptions = {};
        if (authExpires) {
          signOptions.expiresIn = authExpires as SignOptions["expiresIn"];
        }

        userToJson.jwt = jwt.sign(
          { id_user: userToJson.id, role: userToJson.role },
          authSecret,
          signOptions,
        );
        delete userToJson.password;
        return userToJson;
      }
    }
  }
};

const loginRepository = async (usernPass: loginRequest) => {
  const { username } = usernPass;
  const getUsr = await models.User.findOne({
    where: {
      username: username,
    },
    attributes: [
      "id",
      "name",
      "surname",
      "role",
      "phoneNumber",
      "subscribed",
      "bio",
      "password",
      "email",
    ],
  });
  return getUsr;
};

export {
  addUser,
  changePassword,
  deleteUser,
  emailExist,
  getAllUser,
  getUserById,
  getUserByIdWithPosts,
  login,
  updateUser,
  userExist
};

