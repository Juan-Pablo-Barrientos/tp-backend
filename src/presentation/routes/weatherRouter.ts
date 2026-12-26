import express from "express";
const router = express.Router();

import * as weatherController from "../controllers/weatherController";

// API de clima tal como la consume el frontend Angular:
// GET /api/weather/currentWeather, /api/weather/forecast
// (GET /api/weather ya no devuelve la WEATHERAPIKEY: ver weatherController.)
router.get("/currentWeather", weatherController.getCurrentWeather);
router.get("/forecast", weatherController.getForecast);
// Sin este corte, un GET sin ruta en /weather cae al authenticateJWT global
// del router padre (401 confuso en vez de 404 del endpoint inexistente).
router.use((req, res) => {
  res.status(404).json({ msg: "Not found.", error: true });
});

export default router;
