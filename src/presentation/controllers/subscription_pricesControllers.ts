import { Request, Response } from "express";
import { Op, Sequelize } from "sequelize";
import { MessageResponse } from "../../auth/responses/Message.response";
import { addSubcription_priceRequest } from "../../contracts/requests/subscription_prices/addSubscriptionPrice.request";
import { updateSubcription_priceRequest } from "../../contracts/requests/subscription_prices/updateSubscription_price.request";
import { ErrorHelper } from "../../core/helpers/error.helper";
import * as models from "../../models/index";

// effectiveDate es DATE: comparar con igualdad directa serializa el parámetro
// con corrimiento TZ ('2030-01-01' -> '2030-01-01 03:00:00') y no matchea el
// 00:00:00 guardado. DATE() en SQL compara solo el día, sin TZ.
const findPriceByDate = async (effectiveDate: string, options: { paranoid?: boolean } = {}) => {
  const sequelize = models.SubscriptionPrices.sequelize;
  if (!sequelize) throw new Error("Sequelize instance is not available");
  return models.SubscriptionPrices.findOne({
    where: {
      [Op.and]: [Sequelize.literal(`DATE(effectiveDate) = ${sequelize.escape(effectiveDate)}`)],
    },
    paranoid: options.paranoid ?? true,
  });
};

// price ausente/vacío -> null "required"; no numérico o negativo -> null "invalid" vía caller.
// Se acepta 0 (el chequeo histórico `if (!price)` lo rechazaba como faltante).
const parsePrice = (price: unknown): number | null => {
  if (price === undefined || price === null || price === "") return null;
  const parsed = Number(price);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const getPriceByDate = async  (req: Request<{ effectiveDate: string }>, res: Response<MessageResponse<unknown>>) => {
  try {
    const response = await findPriceByDate(req.params.effectiveDate);
    if (response != null) {
      return res.status(200).json(MessageResponse.Ok(response));
    } else {
      return res.status(404).json(MessageResponse.Error("Price Not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const addPrice = async (req: Request<Record<string, string>, unknown, addSubcription_priceRequest>, res: Response<MessageResponse<unknown>>)  => {
  try {
    const { effectiveDate, price } = req.body;
    if (!effectiveDate) {
      return res
        .status(400)
        .json(MessageResponse.Error("effectiveDate field is required."));
    }
    if (price == null) {
      return res
        .status(400)
        .json(MessageResponse.Error("price field is required."));
    }
    const parsedPrice = parsePrice(price);
    if (parsedPrice === null) {
      return res
        .status(400)
        .json(MessageResponse.Error("price must be a non-negative number."));
    }
    // La PK es effectiveDate y el modelo es paranoid: recrear una fecha
    // soft-deleted chocaba contra la PK (500). Si esta borrada, se restaura
    // con el precio nuevo; si esta activa, es un duplicado (409).
    const existing = await findPriceByDate(effectiveDate, { paranoid: false });
    if (existing) {
      const isTrashed = existing.getDataValue("destroyTime") != null;
      if (!isTrashed) {
        return res.status(409).json(MessageResponse.Error("Price already exists for this effectiveDate"));
      }
      await existing.restore();
      existing.set({ price: parsedPrice });
      await existing.save();
      return res.status(201).json(MessageResponse.Ok(existing));
    }
    const subscriptionInstance = models.SubscriptionPrices.build({ effectiveDate, price: parsedPrice });
    await subscriptionInstance.save();
    res.status(201).json(MessageResponse.Ok(subscriptionInstance));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const getAllPrice = async (req: Request, res: Response<MessageResponse<unknown>>) => {
  try {
    const response = await models.SubscriptionPrices.findAll();
    return res.status(200).json(MessageResponse.Ok(response));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

const deletePrice = async (req: Request<{ effectiveDate: string }>, res: Response<MessageResponse<unknown>>) => {
  try {
    const price = await findPriceByDate(req.params.effectiveDate);
    if (price) {
      await price.destroy();
      res
        .status(200)
        .json(MessageResponse.Ok("Price deleted successfully"));
    } else {
      res.status(404).json(MessageResponse.Error("Price not found"));
    }
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};
// B1: completa el ABMC de subscriptions — faltaba el update (solo existían
// alta, consulta por fecha/listado y baja). La PK es effectiveDate, así que
// la actualización se direcciona por ese parámetro, igual que GET/DELETE.
const updatePrice = async (req: Request<{ effectiveDate: string }, unknown, updateSubcription_priceRequest>, res: Response<MessageResponse<unknown>>) => {
  try {
    const { price } = req.body;
    if (price == null) {
      return res
        .status(400)
        .json(MessageResponse.Error("price field is required."));
    }
    const parsedPrice = parsePrice(price);
    if (parsedPrice === null) {
      return res
        .status(400)
        .json(MessageResponse.Error("price must be a non-negative number."));
    }
    const existing = await findPriceByDate(req.params.effectiveDate);
    if (!existing) {
      return res.status(404).json(MessageResponse.Error("Price not found"));
    }
    existing.set({ price: parsedPrice });
    await existing.save();
    return res.status(200).json(MessageResponse.Ok(existing));
  } catch (error) {
    return res.status(500).json(ErrorHelper.Handle(error));
  }
};

export { addPrice, deletePrice, getAllPrice, getPriceByDate, updatePrice };

