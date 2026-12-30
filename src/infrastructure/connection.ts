import dotenv from "dotenv";
import pg from "pg";
import { Sequelize } from "sequelize";

dotenv.config();

const databaseUrl = process.env.DATABASE_URL;
const isPostgres = !!databaseUrl && /^postgres(ql)?:\/\//.test(databaseUrl);

const sequelizeORM = isPostgres
  ? new Sequelize(databaseUrl!, {
      dialect: "postgres",
      // Explícito: si no, el bundler de Vercel no incluye `pg` (Sequelize lo requiere dinámico) y la función crashea al importar.
      dialectModule: pg,
      define: {
        createdAt: false,
        updatedAt: false,
      },
      dialectOptions: {
        ssl: { require: true, rejectUnauthorized: false },
      },
    })
  : new Sequelize(
      process.env.DB_NAME!,
      process.env.DB_USER!,
      process.env.DB_PASS!,
      {
        host: process.env.DB_HOST,
        dialect: "mysql",
        define: {
          createdAt: false,
          updatedAt: false,
        },
        dialectOptions: {
          // useUTC: false, //for reading from database
          dateStrings: true,
          typeCast: function (
            field: { type: string; string: () => void },
            next: () => unknown,
          ) {
            // for reading from database
            if (field.type === "DATETIME") {
              return field.string();
            }
            return next();
          },
        },
        timezone: "+00:00",
      },
    );
export default sequelizeORM;
