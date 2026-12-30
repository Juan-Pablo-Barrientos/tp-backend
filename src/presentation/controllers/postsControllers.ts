import { NextFunction, Request, Response } from "express";
import { Op, Sequelize } from "sequelize";
import { v2 as cloudinary } from "cloudinary";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { AuthenticatedRequest } from "../../auth/interfaces/authenticated_request.interface";
import { MessageResponse } from "../../auth/responses/Message.response";
import { IdParams } from "../../contracts/common/id_param";
import { addPostsRequest } from "../../contracts/requests/posts/addPosts.request";
import { updatePostsRequest } from "../../contracts/requests/posts/updatePosts.request";
import { ErrorHelper } from "../../core/helpers/error.helper";
import * as models from "../../models/index";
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
const uploadToCloudinary = (buffer: any, options: any) =>
  new Promise<any>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err: any, result: any) =>
      err ? reject(err) : resolve(result),
    );
    stream.end(buffer);
  });

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.USER_EMAIL,
    pass: process.env.PASS_EMAIL,
  },
});

// Las lecturas de posts son públicas (publicReads): el User embebido nunca
// debe exponer password (texto plano en DB) ni datos de contacto.
const publicUserAttributes = { exclude: ["password", "email", "phoneNumber"] };

const isOwnerOrAdmin = (req: AuthenticatedRequest, ownerId: unknown) => {
  const user = req.user;
  return !!user && (user.role === "Admin" || user.id_user === Number(ownerId));
};

const getPostsById = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PostsID = req.params.id;
    const response = await models.Posts.findByPk(PostsID);
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json({ msg: `Posts not found.`, error: true });
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getAllPosts = async (req: Request, res: Response<MessageResponse<unknown>>) => {
  const autorId = req.query.autorId;
  const categoryId = req.query.categoryId;
  const keyWord = req.query.title;
  const provinceId = req.query.provinceId;

  const conditions = [{}];
  if (categoryId != null) {
    conditions.push({ categoryId: categoryId });
  }
  if (provinceId != null) {
    conditions.push({ provinceId: provinceId });
  }
  if (autorId != null) {
    conditions.push({ userId: autorId });
  }
  if (keyWord != null || keyWord == "") {
    conditions.push({ title: { [Op.substring]: keyWord } });
  }
  try {
    const response = await models.Posts.findAll({
      where: conditions,
      include: [
        {
          model: models.User,
          attributes: publicUserAttributes,
        },
        {
          model: models.Categories,
        },
        {
          model: models.Provinces,
        },
      ],
    });
    return res.status(200).json(MessageResponse.Ok(response));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const addPosts = async (req: Request<Record<string, string>, unknown, addPostsRequest>, res: Response<MessageResponse<unknown>>, next: NextFunction) => {
  const post = req.body as addPostsRequest & { userId?: number; clicks?: number; postDate?: unknown; path_img?: string };
  // El autor es el usuario del JWT, nunca el userId que mande el cliente.
  const authUser = (req as AuthenticatedRequest).user;
  if (!authUser) {
    return res.status(401).json(MessageResponse.Forbidden);
  }
  post.userId = authUser.id_user;
  post.clicks = 0;
  // Date directo: Sequelize lo serializa por dialecto (el CAST ... AS datetime no existe en Postgres)
  post.postDate = new Date();
  let postCreated: { getDataValue(name: string): unknown } | null = null;
  try {
    const files = (req as AuthenticatedRequest & { files?: Record<string, { buffer: Buffer }[]> }).files;
    const img = files?.["myImage"]?.[0];
    if (!img) {
      return res.status(400).json(MessageResponse.Error("image is required"));
    }
    const options = {
      use_filename: false,
      unique_filename: false,
      overwrite: true,
    };
    const result = await uploadToCloudinary(img.buffer, options);
    post.path_img = result.secure_url;
    postCreated = await models.Posts.create(post);
    return res.status(201).send(postCreated as unknown as MessageResponse<unknown>);
  } catch (error) {
    return next(error);
  } finally {
    const createdPost = postCreated;
    if (createdPost) {
      const subscribedUsers = await models.User.findAll({
        where: { subscribed: true },
      });
      subscribedUsers.forEach((user: { getDataValue(name: string): unknown }) => {
        const mailOptions = {
          from: "Remitente",
          to: `${user.getDataValue("email")}`,
          subject: `Primicia: ${createdPost.getDataValue("title")}`,
          html: `<!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="UTF-8" />
              <meta http-equiv="X-UA-Compatible" />
              <title>Noticia</title>
              <style>
                .fit-picture{
                  width:100%;
                }
              </style>
            <div class="" style="width:50%">
            <img src="${createdPost.getDataValue("path_img")}" class="fit-picture">
            <div class="card-body px-4">
            <h4 class="card-title">Titulo ${createdPost.getDataValue("title")}</h4>
            <p class="card-text">${createdPost.getDataValue("body")}
            </p>
              <div class="row">
                  <div class="col ">
                    <a href="https://tp-frontend.vercel.app/PostAuthor/${createdPost.getDataValue("id")}" class="btn btn-primary text-white " >Leer más</a>
                  </div>
               </div>
              </div>
            </div>
            </body>
          </html>`,
        };
        transporter.sendMail(mailOptions, (err) => {
          if (err) {
            console.log("error");
          }
        });
      });
    }
  }
};

const updatePosts = async (req: Request<IdParams, unknown, updatePostsRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PostsID = req.params.id;
    const Posts = await models.Posts.findByPk(PostsID);
    const files = (req as unknown as AuthenticatedRequest & { files?: Record<string, { buffer: Buffer }[]> }).files;
    const img = files?.["myImage"]?.[0];
    if (Posts) {
      if (!isOwnerOrAdmin(req as unknown as AuthenticatedRequest, Posts.getDataValue("userId"))) {
        return res.status(403).json(MessageResponse.Forbidden);
      }
      if (img) {
        const options = {
          use_filename: false,
          unique_filename: false,
          overwrite: true,
        };
        const result = await uploadToCloudinary(img.buffer, options);
        Posts.set({
          path_img: result.secure_url,
        });
      }
      Posts.set({
        categoryId: req.body.categoryId,
        provinceId: req.body.provinceId,
        title: req.body.title,
        body: req.body.body,
      });
      // Feedback B5: el checkbox de suscripción se enviaba pero el update lo
      // descartaba. Por multipart llega como string "true"/"false".
      if (req.body.requiresSubscription !== undefined) {
        Posts.set({
          requiresSubscription:
            req.body.requiresSubscription === true ||
            (req.body.requiresSubscription as unknown) === "true",
        });
      }
      await Posts.save();
      res.status(200).json(MessageResponse.Ok(Posts));
    } else {
      res
        .status(404)
        .json(MessageResponse.Error("Post not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const deletePosts = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PostsID = req.params.id;
    const Posts = await models.Posts.findByPk(PostsID);
    if (Posts) {
      if (!isOwnerOrAdmin(req as unknown as AuthenticatedRequest, Posts.getDataValue("userId"))) {
        return res.status(403).json(MessageResponse.Forbidden);
      }
      await Posts.destroy();
         res.status(200).json(MessageResponse.Ok(Posts))
    } else {
      res.status(404).json(MessageResponse.Error("Post not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getPostsByIdWithAuthor = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PostsID = req.params.id;
    const response = await models.Posts.findByPk(PostsID, {
      include: [
        {
          model: models.User,
          attributes: publicUserAttributes,
        },
        {
          model: models.Categories,
        },
        {
          model: models.Provinces,
        },
      ],
    });
    if (response) {
      response.clicks += 1;
      await response.save();
    }
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json(MessageResponse.Error("Post not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getMostClickedPosts = async (req: Request, res: Response<MessageResponse<unknown>>) => {
  try {
    const numWeeks = 54;
    const now = new Date();
    const minusWeek = new Date(
      new Date().setDate(new Date().getDate() - 7 * numWeeks),
    );

    const response = await models.Posts.findAll({
      order: [["clicks", "DESC"]],
      where: {
        postDate: {
          [Op.gt]: minusWeek,
          [Op.lt]: now,
        },
      },
    });
    return res.status(200).json(MessageResponse.Ok(response));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

export {
  addPosts,
  deletePosts,
  getAllPosts,
  getMostClickedPosts,
  getPostsById,
  getPostsByIdWithAuthor,
  updatePosts
};

