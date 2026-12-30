import cors from "cors";
import dotenv from "dotenv";
import express, { Express } from "express";
import fs from "fs";
import path from "path";
import routesIndex from "./presentation/routes/index";
import routesNavigation from "./presentation/routes/Navigation/Index";

dotenv.config();

const app: Express = express();
const port = process.env.PORT ?? "3000";

// Vistas EJS del frontend servido por este mismo proceso (B5).
// En dev (ts-node) __dirname es src/; compilado, dist/. El .ejs no lo
// copia tsc, por eso se resuelven las rutas contra el árbol fuente.
const firstExisting = (candidates: string[]) =>
  candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0];

const viewsDir = firstExisting([
  path.resolve(__dirname, "core/views"),
  path.resolve(process.cwd(), "src/core/views"),
  path.resolve(__dirname, "../src/core/views"),
]);
const resourcesDir = firstExisting([
  path.resolve(__dirname, "core/views/resources"),
  path.resolve(process.cwd(), "src/core/views/resources"),
  path.resolve(__dirname, "../src/core/views/resources"),
]);

app.set("view engine", "ejs");
app.set("views", viewsDir);

app.use(express.json());
app.use(cors());
app.use("/api/", routesIndex);
app.use("/", routesNavigation);
app.use(express.static(resourcesDir));

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`⚡️[server]: Server is running at http://localhost:${port}`);
  });
}

export default app;
