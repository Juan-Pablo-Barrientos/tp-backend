import { Request, Response } from "express";
import Sequelize from "sequelize";
import { MessageResponse } from "../../auth/responses/Message.response";
import { IdParams } from "../../contracts/common/id_param";
import { addPollsRequest } from "../../contracts/requests/polls/addPolls.request";
import { updatePollsRequest } from "../../contracts/requests/polls/updatePolls.request";
import { ErrorHelper } from "../../core/helpers/error.helper";
import sequelizeORM from "../../infrastructure/connection";
import * as models from "../../models/index";

// Postgres pliega a minusculas los identificadores sin comillas ("PollId", "Polls"); MySQL cita con backticks
const q = sequelizeORM.getDialect() === "postgres" ? '"' : "`";

const getPollsById = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PollsID = req.params.id;
    const response = await models.Polls.findByPk(PollsID, {
      include: { all: true },
    });
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json(MessageResponse.Error("Polls not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getTodaysPoll = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const TODAY = new Date();
    const response = await models.Polls.findOne({
      attributes: {
        include: [
          [
            Sequelize.literal(`
      (SELECT COUNT(*) FROM poll_values JOIN user_votes ON poll_values.id = user_votes.${q}pollValueId${q} WHERE poll_values.${q}PollId${q} = ${q}Polls${q}.id  ) 
      `),
            "totalVotes",
          ],
        ],
      },
      include: [
        { model: models.Categories },
        {
          model: models.PollValues,
          attributes: {
            include: [
              [
                Sequelize.literal(`
            (SELECT COUNT(*) FROM user_votes WHERE user_votes.${q}pollValueId${q} = poll_values.id GROUP BY user_votes.${q}pollValueId${q})
            `),
                "votesByUsers",
              ],
            ],
          },
        },
      ],
      where: {
        pollDate: TODAY,
      },
    });
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json(MessageResponse.Error("Poll not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getAllPolls = async (req: Request, res: Response<MessageResponse<unknown>>) => {
  const categoryId = req.query.categoryId;
  const conditions = [{}];
  if (categoryId != null) {
    conditions.push({ categoryId: categoryId });
  }
  try {
    const response = await models.Polls.findAll({
      include: [
        {
          model: models.PollValues,
          attributes: ["id", "description"],
        },
        {
          model: models.Categories,
        },
      ],
      where: conditions,
    });
    return res.status(200).json(MessageResponse.Ok(response));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const addPolls = async (req: Request<Record<string, string>, unknown, addPollsRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const { categoryId, description, pollDate } = req.body;
    if (!categoryId) {
      return res
        .status(400)
        .json(MessageResponse.Error("categoryId field is required."));
    }
    if (!description) {
      return res
        .status(400)
        .json(MessageResponse.Error("description field is required."));
    }
    if (!pollDate) {
      return res
        .status(400)
        .json(MessageResponse.Error( "pollDate field is required."));
    }
    const sameDatePoll = await models.Polls.findOne({ where: { pollDate } });
    if (sameDatePoll) {
      res.status(409).json({ msg: "Poll date already taken", error: true });
    }
    if (!sameDatePoll) {
      const PollsInstance = await models.Polls.create(req.body, {
        include: [models.PollValues],
      });
      res.status(201).json(MessageResponse.Ok(PollsInstance));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};
const updatePolls = async (req: Request<IdParams, unknown, updatePollsRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PollsID = req.params.id;
    const Polls = await models.Polls.findByPk(PollsID);
    const PollValues = req.body.poll_values;
    const pollDate = req.body.pollDate;
    const sameDatePoll = await models.Polls.findOne({
      where: { pollDate },
    });
    if (sameDatePoll == null || sameDatePoll.getDataValue("id") == PollsID) {
      if (!Polls) {
        return res.status(404).json(MessageResponse.Error("Poll not found"));
      }
      await Polls.update(req.body);
      if (Array.isArray(PollValues)) {
        for (const pollValueInstance of PollValues as unknown as { id?: unknown; PollId?: unknown; description?: unknown }[]) {
          const id = Number(pollValueInstance?.id);
          const hasValidId = Number.isInteger(id) && id > 0;
          const description = pollValueInstance?.description;
          const hasDescription =
            description != null && String(description).trim() !== "";
          if (!hasDescription) {
            if (hasValidId) {
              await models.PollValues.destroy({ where: { id } });
            }
            continue;
          }
          const pollId = Number(pollValueInstance?.PollId);
          const hasValidPollId = Number.isInteger(pollId) && pollId > 0;
          if (hasValidId) {
            await models.PollValues.upsert({
              id,
              PollId: hasValidPollId ? pollId : Number(PollsID),
              description,
            });
          } else if (hasValidPollId) {
            // id vacío/no numérico (lo manda el form en opciones nuevas): crear sin id
            await models.PollValues.upsert({ PollId: pollId, description });
          }
          // sin PollId válido tampoco: se saltea el ítem sin crashear
        }
      }
      return res.status(200).json(MessageResponse.Ok(Polls));
    } else
      return res.status(409).json(MessageResponse.Error("Already taken"));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const deletePolls = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PollsID = req.params.id;
    const Polls = await models.Polls.findByPk(PollsID);
    if (Polls) {
      await Polls.destroy();
      res.status(200).json(MessageResponse.Ok(Polls));
    } else {
      res.status(404).json(MessageResponse.Error("Poll not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

export {
  addPolls,
  deletePolls,
  getAllPolls,
  getPollsById,
  getTodaysPoll,
  updatePolls
};

