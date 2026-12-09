import express, { Express, NextFunction, Request, RequestHandler, Response } from "express";

import { queryParamsCheck } from "./utils/middleware";
import { fetchRawAPI as fetchOpenMeteoRawAPI, fetchAPI as fetchOpenMeteoAPI } from "./utils/api/openmeteo";
import { generateCalendar } from "./utils/calendar";
import { extractWindIntervals } from "./utils/geo";
import { DAY } from "./utils/constants";

const IS_PRODUCTION = process.env.NODE_ENV === "production";

// Express 4 does not catch rejected promises: forward them to the error handler instead of crashing the process
const asyncHandler =
  (handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) =>
    handler(req, res).catch(next);

export const app: Express = express();

// Liveness probe for Docker and uptime monitors: cheap, does not call the weather API
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", uptime: Math.round(process.uptime()) });
});

app.use(express.static("dist"));

app.get("/json", queryParamsCheck, asyncHandler(async (_req: Request, res: Response) => {
  res.json(await fetchOpenMeteoAPI(res.locals.coords, res.locals.forceRefresh));
}));

app.get("/raw", queryParamsCheck, asyncHandler(async (_req: Request, res: Response) => {
  res.json(await fetchOpenMeteoRawAPI(res.locals.coords, res.locals.forceRefresh));
}));

// End-to-end probe for uptime monitors (GET /cal?healthcheck): runs the real /cal pipeline on a reference spot,
// so a 200 through the public URL proves nginx, this server and Open-Meteo all work. Answers 503 otherwise.
const HEALTHCHECK_COORDS = { lat: 47.6, lng: -3.1 };
const HEALTHCHECK_PREFERENCES = { minWindSpeed: 15, strongWindSpeed: 25, maxWindSpeed: 50 };

const calHealthcheck: RequestHandler = async (req, res, next) => {
  if (req.query.healthcheck === undefined) return next();

  const startedAt = Date.now();
  res.set({ "cache-control": "no-store" });
  try {
    const weatherData = await fetchOpenMeteoAPI(HEALTHCHECK_COORDS);
    // Fail on stale or truncated forecasts too, not just on errors
    if (weatherData.length < 7 * 24) throw new Error(`Forecast too short: ${weatherData.length} hours`);
    if (Date.now() - weatherData[0].time.getTime() > DAY) throw new Error(`Stale forecast: starts ${weatherData[0].time.toISOString()}`);
    const groups = extractWindIntervals(weatherData, HEALTHCHECK_COORDS, HEALTHCHECK_PREFERENCES);
    const iCal = generateCalendar(groups, HEALTHCHECK_COORDS, HEALTHCHECK_PREFERENCES).toString();
    if (!iCal.startsWith("BEGIN:VCALENDAR")) throw new Error("Calendar generation failed");

    res.json({
      status: "ok",
      openMeteo: "ok",
      forecastHours: weatherData.length,
      events: groups.length,
      durationMs: Date.now() - startedAt,
    });
  } catch (err) {
    console.error("Healthcheck failed:", err);
    res.status(503).json({ status: "error", error: (err as Error).message, durationMs: Date.now() - startedAt });
  }
};

app.get("/cal", calHealthcheck, queryParamsCheck, asyncHandler(async (req: Request, res: Response) => {
  const weatherData = await fetchOpenMeteoAPI(res.locals.coords, res.locals.forceRefresh);
  const weatherDataGroups = extractWindIntervals(weatherData, res.locals.coords, res.locals.preferences);
  const iCal = generateCalendar(weatherDataGroups, res.locals.coords, res.locals.preferences).toString();
  res.set({ "content-type": `text/${IS_PRODUCTION ? "calendar" : "plain"}; charset=utf-8` }).end(iCal);
}));

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(502).send("Weather forecast temporarily unavailable");
});
