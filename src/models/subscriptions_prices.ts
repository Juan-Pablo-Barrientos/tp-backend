import { DataTypes } from "sequelize";
import sequelizeORM from "../infrastructure/connection";

const SubscriptionPrices = sequelizeORM.define(
  "subscriptions_prices",
  {
    effectiveDate: {
      // DATE (no DATEONLY: su validación rechazaba el alta). La búsqueda
      // por fecha exacta se hace con DATE(effectiveDate) en el controller,
      // porque Sequelize serializa '2030-01-01' como '2030-01-01 03:00:00'
      // (TZ) y nunca matcheaba el 00:00:00 guardado.
      type: DataTypes.DATE,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },

    price: DataTypes.DECIMAL(10, 2),
  },
  {
    paranoid: true,
    deletedAt: "destroyTime",
  },
);
export default SubscriptionPrices;
