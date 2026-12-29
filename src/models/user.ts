import { DataTypes } from "sequelize";
import sequelizeORM from "../infrastructure/connection";

const User = sequelizeORM.define(
  "users",
  {
    id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
    },

    email: DataTypes.STRING(200),

    name: DataTypes.STRING(200),

    surname: DataTypes.STRING(200),
    postPermission: DataTypes.BOOLEAN,

    username: {
      type: DataTypes.STRING(45),
      allowNull: false,
    },
    password: {
      // Almacena el hash pbkdf2 (ver auth/password.ts); ver migración
      // 20261229230000-widen-user-password para bases existentes.
      type: DataTypes.STRING(255),
      allowNull: false,
    },

    role: {
      type: DataTypes.STRING(45),
      allowNull: false,
    },

    phoneNumber: DataTypes.STRING(45),

    subscribed: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
    },
    path_img: DataTypes.STRING,

    bio: DataTypes.TEXT,
  },
  {
    paranoid: true,
    deletedAt: "destroyTime",
  },
);
export default User;
