import { Request, Response } from "express";
// fetch global de Node (>=18): reemplaza al require("node-fetch") anterior.

// La WEATHERAPIKEY nunca se expone por API (antes GET /api/weather la
// devolvía a cualquier autenticado). Solo se usa server-side, acá.
const getCurrentWeather = async (req: Request, res: Response) => {
  const response = await fetch(
    "https://api.weatherapi.com/v1/current.json?key=" +
      process.env.WEATHERAPIKEY +
      "&q=" +
      req.query.lat +
      "," +
      req.query.lng +
      "&aqi=no",
  );
  const data = await response.json();
  if (data != null) {
    return res.status(200).json({ data: data, error: false });
  } else {
    return res.status(404).json({ msg: `Posts not found.`, error: true });
  }
};

const getForecast = async (req: Request, res: Response) => {
  const response = await fetch(
    "https://api.weatherapi.com/v1/forecast.json?key=" +
      process.env.WEATHERAPIKEY +
      "&q=" +
      req.query.lat +
      "," +
      req.query.lng +
      "&aqi=no&days=10",
  );
  const data = await response.json();
  if (data != null) {
    return res.status(200).json({ data: data, error: false });
  } else {
    return res.status(404).json({ msg: `Posts not found.`, error: true });
  }
};

export { getCurrentWeather, getForecast };
