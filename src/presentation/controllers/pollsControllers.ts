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

// Opciones siempre en el orden cargado: posicion persistida al crear/editar,
// con el id como desempate estable (filas historicas con position backfilleado).
const pollValuesOrder = [
  [{ model: models.PollValues }, "position", "ASC"],
  [{ model: models.PollValues }, "id", "ASC"],
];

const ARGENTINA_TIME_ZONE = "America/Argentina/Buenos_Aires";
const argentinaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ARGENTINA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const formatArgentinaDate = (date: Date) => argentinaDateFormatter.format(date);

const BARE_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

const isRealCalendarDate = (value: string): boolean => {
  const match = BARE_DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
};

// Normaliza pollDate a "YYYY-MM-DD" segun el calendario argentino: acepta
// fecha pelada, datetime ISO y Date. Un datetime ISO sin zona se lee como
// fecha calendario tal cual esta escrita (es un DATEONLY); uno con zona se
// convierte al dia argentino que le corresponde. Otro formato: null.
const toArgentinaDateString = (value: unknown): string | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : formatArgentinaDate(value);
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (BARE_DATE_PATTERN.test(trimmed)) {
    return isRealCalendarDate(trimmed) ? trimmed : null;
  }
  if (!ISO_DATETIME_PATTERN.test(trimmed)) return null;
  const hasTimeZone = /(Z|[+-]\d{2}:?\d{2})$/.test(trimmed);
  if (!hasTimeZone) {
    const datePart = trimmed.slice(0, 10);
    return isRealCalendarDate(datePart) ? datePart : null;
  }
  const parsed = new Date(trimmed.replace(" ", "T"));
  return Number.isNaN(parsed.getTime()) ? null : formatArgentinaDate(parsed);
};

const getPollsById = async (req: Request<IdParams>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PollsID = req.params.id;
    const response = await models.Polls.findByPk(PollsID, {
      include: { all: true },
      order: pollValuesOrder,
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
      order: pollValuesOrder,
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
      order: pollValuesOrder,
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
    const pollDateStr = toArgentinaDateString(pollDate);
    if (pollDateStr == null) {
      return res
        .status(400)
        .json(MessageResponse.Error("pollDate must be a valid date."));
    }
    if (pollDateStr < formatArgentinaDate(new Date())) {
      return res
        .status(400)
        .json(MessageResponse.Error("pollDate cannot be in the past."));
    }
    const sameDatePoll = await models.Polls.findOne({ where: { pollDate } });
    if (sameDatePoll) {
      return res
        .status(409)
        .json(MessageResponse.Error("Poll date already taken"));
    }
    const pollValuesBody = (
      req.body as addPollsRequest & { poll_values?: unknown }
    ).poll_values;
    if (Array.isArray(pollValuesBody)) {
      pollValuesBody.forEach((value, index) => {
        if (value != null && typeof value === "object") {
          (value as { position?: number }).position = index;
        }
      });
    }
    const PollsInstance = await models.Polls.create(req.body, {
      include: [models.PollValues],
    });
    return res.status(201).json(MessageResponse.Ok(PollsInstance));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};
const updatePolls = async (req: Request<IdParams, unknown, updatePollsRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const PollsID = req.params.id;
    const Polls = await models.Polls.findByPk(PollsID);
    if (!Polls) {
      return res.status(404).json(MessageResponse.Error("Poll not found"));
    }
    const PollValues = req.body.poll_values;
    const pollDate = req.body.pollDate;
    const sameDatePoll = await models.Polls.findOne({
      where: { pollDate },
    });
    if (sameDatePoll == null || sameDatePoll.getDataValue("id") == PollsID) {
      await Polls.update(req.body);
      if (Array.isArray(PollValues)) {
        // Posicion para opciones nuevas: detras de la maxima ya persistida
        // en esta encuesta. Las existentes conservan la suya (no se les toca).
        let nextNewPosition: number | null = null;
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
            // id vacío/no numérico (lo manda el form en opciones nuevas): crear sin id,
            // con posicion detras de las ya persistidas en esta encuesta.
            let position: number;
            if (nextNewPosition == null) {
              const persistedValues = await models.PollValues.findAll({
                where: { PollId: Number(PollsID) },
                attributes: ["position"],
              });
              position =
                persistedValues.reduce((max: number, value: any) => {
                  const rawPosition =
                    typeof value?.getDataValue === "function"
                      ? value.getDataValue("position")
                      : value?.position;
                  const persistedPosition = Number(rawPosition);
                  return Number.isFinite(persistedPosition) && persistedPosition > max
                    ? persistedPosition
                    : max;
                }, -1) + 1;
            } else {
              position = nextNewPosition;
            }
            nextNewPosition = position + 1;
            await models.PollValues.upsert({ PollId: pollId, description, position });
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

