import express from "express";
const router = express.Router();

import * as navigationController from "../../controllers/Navigation/index";
import * as weatherController from "../../controllers/weatherController";

// Frontend (EJS): solo shells HTML. Los datos vienen de la API (B5).
router.get("/", (req, res) => res.redirect("/home"));
router.get("/home", navigationController.homeRender);
router.get("/posts/show/:id", navigationController.postsShow);
router.get("/posts/edit/:id", navigationController.postsEdit);
router.get("/create", navigationController.create);
// Compatibilidad: en master estas rutas de clima vivían públicas en la raíz
// por el doble mount del Navigation router; el PR las había borrado (404).
router.get("/currentWeather", weatherController.getCurrentWeather);
router.get("/forecast", weatherController.getForecast);

export default router;
