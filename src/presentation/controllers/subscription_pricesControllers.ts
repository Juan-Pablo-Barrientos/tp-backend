import { Request, Response } from "express";
import { Op, Sequelize } from "sequelize";
import { MessageResponse } from "../../auth/responses/Message.response";
import { addSubcription_priceRequest } from "../../contracts/requests/subscription_prices/addSubscriptionPrice.request";
import { ErrorHelper } from "../../core/helpers/error.helper";
import * as models from "../../models/index";

// effectiveDate es DATE: comparar con igualdad directa serializa el parámetro
// con corrimiento TZ ('2030-01-01' -> '2030-01-01 03:00:00') y no matchea el
// 00:00:00 guardado. DATE() en SQL compara solo el día, sin TZ.
const findPriceByDate = async (effectiveDate: string) => {
  const sequelize = models.SubscriptionPrices.sequelize;
  if (!sequelize) throw new Error("Sequelize instance is not available");
  return models.SubscriptionPrices.findOne({
    where: {
      [Op.and]: [Sequelize.literal(`DATE(effectiveDate) = ${sequelize.escape(effectiveDate)}`)],
    },
  });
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
    if (!price) {
      return res
        .status(400)
        .json(MessageResponse.Error("price field is required."));
    }
    const subscriptionInstance = models.SubscriptionPrices.build({ effectiveDate, price });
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
export { addPrice, deletePrice, getAllPrice, getPriceByDate };

