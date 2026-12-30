import { DataTypes } from "sequelize";
import sequelizeORM from "../infrastructure/connection";

import Polls from "./polls";

const PollValues = sequelizeORM.define(
  "poll_values",
  {
    id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },

    description: DataTypes.STRING(200),
    position: DataTypes.INTEGER,
  },
  {
    paranoid: true,
    deletedAt: "destroyTime",
  },
);

Polls.hasMany(PollValues);
PollValues.belongsTo(Polls);
export default PollValues;
