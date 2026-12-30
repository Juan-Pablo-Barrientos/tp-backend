import express, { NextFunction, Request, Response } from "express";
import { authenticateJWT } from "../../auth/middlewares/authenticateJWT.middleware";
import categoriesRouter from "./categoriesRouter";
import cityRouter from "./cityRouter";
import weatherRouter from "./weatherRouter";
import pollValuesRouter from "./poll_valuesRouter";
import pollsRouter from "./pollsRouter";
import postsRouter from "./postsRouter";
import provincesRouter from "./provincesRouter";
import subscriptionPricesRouter from "./subscription_pricesRouter";
import userVotesRouter from "./user_votesRouter";
import userRouter from "./userRouter";
import authorsRouter from "./authorsRouter";

const router = express.Router();

// Lecturas públicas, escrituras autenticadas (B5):
// el diario es público para leer (listado + detalle sin login, igual que
// lo consume el frontend Angular), pero crear/editar/borrar exige JWT.
// El frontend EJS de este repo invoca GET /api/posts y
// GET /api/posts/:id/autor desde el navegador, sin token.
const publicReads = (req: Request, res: Response, next: NextFunction) => {
  if (req.method === "GET") {
    return next();
  }
  // Contador de vistas de una nota: escritura publica sin JWT (es el
  // reemplazo explicito del incremento que antes hacia el GET de detalle).
  const requestPath = (req.originalUrl ?? req.path).split("?")[0];
  if (req.method === "POST" && /\/posts\/\d+\/view\/?$/.test(requestPath)) {
    return next();
  }
  authenticateJWT(req as never, res, next);
};

router.use("/users", userRouter);

router.use("/posts", publicReads, postsRouter);
router.use("/categories", publicReads, categoriesRouter);
router.use("/provinces", publicReads, provincesRouter);
// Lectura pública como posts/categories/provinces (la encuesta del día se
// muestra en la home sin login); escrituras autenticadas + rol Admin.
router.use("/polls", publicReads, pollsRouter);
// El clima es lectura pública igual que posts/categories/provinces: el
// frontend Angular lo pide sin Authorization. Solo expone datos de clima.
router.use("/weather", publicReads, weatherRouter);
// Detalle de Autor (B4): lectura pública sin datos sensibles (sin password/
// email/phoneNumber), igual que el User embebido en las notas.
router.use("/authors", publicReads, authorsRouter);
// Lecturas publicas tambien aca (mismo criterio que el resto de catalogos):
// antes estos cuatro recursos exigian JWT hasta para el GET. Las escrituras
// siguen autenticadas (publicReads para metodos != GET) y, segun el router,
// restringidas por rol Admin (city/poll_values/subscription_prices) o por
// cualquier usuario autenticado en el caso de votar (user_votes).
router.use("/poll_values", publicReads, pollValuesRouter);
router.use("/subscription_prices", publicReads, subscriptionPricesRouter);
router.use("/user_votes", publicReads, userVotesRouter);
router.use("/city", publicReads, cityRouter);

export default router;
