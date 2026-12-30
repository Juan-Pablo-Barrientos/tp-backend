import { Request, Response } from "express";
import { Op } from "sequelize";
import { UniqueConstraintError } from "sequelize/lib/errors";
import { MessageResponse } from "../../auth/responses/Message.response";
import { IdParams } from "../../contracts/common/id_param";
import { addUser_votesRequest } from "../../contracts/requests/user_votes/addUser_votes.request";
import { updateUser_votesRequest } from "../../contracts/requests/user_votes/updateUser_votes.request";
import { ErrorHelper } from "../../core/helpers/error.helper";
import * as models from "../../models/index";

const findVoteByUserAndPoll = async (
  userId: unknown,
  pollId: unknown,
  options?: { paranoid: boolean },
) =>
  models.UserVotes.findOne({
    where: {
      [Op.and]: [{ userId: userId }, { pollId: pollId }],
    },
    ...(options ? { paranoid: options.paranoid } : {}),
  });

// user_votes no tiene columna id (ver supabase/schema.sql): un voto se
// identifica por la clave compuesta (userId, pollId), que llega en el body
// o en la query (precedencia unica: body ?? query, para update y delete).
// El :id de las rutas legadas no se usa.
const resolveVoteKey = (req: { body?: unknown; query?: unknown }) => {
  const body = (req.body ?? {}) as { userId?: unknown; pollId?: unknown };
  const query = (req.query ?? {}) as { userId?: unknown; pollId?: unknown };
  const userId = body.userId ?? query.userId;
  const pollId = body.pollId ?? query.pollId;
  if (userId == null || pollId == null) {
    return {
      error: MessageResponse.Error("userId and pollId fields are required."),
    };
  }
  return { userId, pollId };
};

const isUniqueViolation = (error: unknown) =>
  error instanceof UniqueConstraintError ||
  (error instanceof Error &&
    (error.name === "SequelizeUniqueConstraintError" ||
      (error as { parent?: { code?: string } }).parent?.code === "23505"));

// Consulta REST:getOne por query sobre la coleccion (GET /user_votes).
// El POST /user_votes/getOne historico queda como alias de compatibilidad
// porque el frontend Angular (sidebar) lo consume con {userId, pollId}.
const getUserVotesById = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const { userId, pollId } = req.body;
    if (userId == null || pollId == null) {
      return res.status(400).json(MessageResponse.Error("userId and pollId fields are required."));
    }
    const response = await findVoteByUserAndPoll(userId, pollId);
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json(MessageResponse.Error("User Vote not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getAllUserVotes = async (req: Request, res: Response<MessageResponse<unknown>>) => {
  try {
    const { userId, pollId } = req.query;
    if (userId != null && pollId != null) {
      const response = await findVoteByUserAndPoll(userId, pollId);
      if (response != null) {
        return res.status(200).json(MessageResponse.Ok(response));
      } else {
        return res.status(404).json(MessageResponse.Error("User Vote not found"));
      }
    }
    const response = await models.UserVotes.findAll();
    return res.status(200).json(MessageResponse.Ok(response));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const addUserVotes = async (req: Request<Record<string, string>, unknown, addUser_votesRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const { userId, pollId, pollValueId } = req.body;
    if (!userId) {
      return res
        .status(400)
        .json(MessageResponse.Error("user Id field is required."));
    }
    if (!pollId) {
      return res
        .status(400)
        .json(MessageResponse.Error("poll Id field is required."));
    }
    if (!pollValueId) {
      return res
        .status(400)
        .json(MessageResponse.Error("poll value id field is required."));
    }
    // Sin lock en memoria: la garantia es el unique(userId,pollId) de la base
    // sobre filas vivas; si otro voto gana la carrera, el save choca con ese
    // unique y se concilia sobre la fila ganadora (abajo).
    const response = await findVoteByUserAndPoll(userId, pollId);
    if (!response) {
      const userVoteInstance = models.UserVotes.build(req.body);
      try {
        await userVoteInstance.save();
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const existing = await findVoteByUserAndPoll(userId, pollId, {
          paranoid: false,
        });
        if (!existing) throw error;
        const deletedAt =
          typeof existing.getDataValue === "function"
            ? existing.getDataValue("destroyTime")
            : (existing as { destroyTime?: unknown }).destroyTime;
        if (deletedAt != null) {
          await existing.restore();
        }
        await existing.update({ pollValueId });
        return res.status(200).json(MessageResponse.Ok(existing));
      }
      return res.status(200).json(MessageResponse.Ok(userVoteInstance));
    } else {
      await response.update({ pollValueId: pollValueId });
      return res.status(200).json(MessageResponse.Ok(response));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};
const updateUserVotes = async (req:Request<IdParams, unknown, updateUser_votesRequest>,res:Response<MessageResponse<unknown>>) => {
  try {
    const voteKey = resolveVoteKey(req);
    if ("error" in voteKey) {
      return res.status(400).json(voteKey.error);
    }
    const userVotes = await findVoteByUserAndPoll(voteKey.userId, voteKey.pollId);

    if (userVotes) {
      userVotes.set(req.body);
      await userVotes.save();
      res.status(200).json(MessageResponse.Ok(userVotes));
    } else {
      res.status(404).json(MessageResponse.Error("User Not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const deleteUserVotes = async (req:Request<IdParams>,res:Response<MessageResponse<unknown>>) => {
  try {
    const voteKey = resolveVoteKey(req);
    if ("error" in voteKey) {
      return res.status(400).json(voteKey.error);
    }
    const userVotes = await findVoteByUserAndPoll(voteKey.userId, voteKey.pollId);
    if (userVotes) {
      await userVotes.destroy();
      res.status(200).json(MessageResponse.Ok(userVotes));
    } else {
      res.status(404).json(MessageResponse.Error("User vote not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

export {
  addUserVotes,
  deleteUserVotes,
  getAllUserVotes,
  getUserVotesById,
  updateUserVotes
};
