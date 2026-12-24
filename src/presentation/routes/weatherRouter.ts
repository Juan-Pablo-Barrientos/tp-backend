import express from "express";
const router = express.Router();

import * as weatherController from "../controllers/weatherController";

// API de clima tal como la consume el frontend Angular:
// GET /api/weather, /api/weather/currentWeather, /api/weather/forecast
router.get("/", weatherController.weatherApiKey);
router.get("/currentWeather", weatherController.getCurrentWeather);
router.get("/forecast", weatherController.getForecast);

export default router;
