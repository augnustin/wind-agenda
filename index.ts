import express, { Express, NextFunction, Request, RequestHandler, Response } from "express";
import cron from "node-cron";

import { queryParamsCheck } from "./utils/middleware";
import { fetchRawAPI as fetchOpenMeteoRawAPI, fetchAPI as fetchOpenMeteoAPI } from "./utils/api/openmeteo";
import { generateCalendar } from "./utils/calendar";
import { reset } from "./utils/cache";
import { extractWindIntervals } from "./utils/geo";

const PORT = process.env.PORT || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

cron.schedule("0 0 * * *", async () => {
  console.info("Reseting cache files");
  const deletedFiles = await reset();
  if (deletedFiles.length) {
    console.info(`${deletedFiles} deleted`);
  }
});

// Express 4 does not catch rejected promises: forward them to the error handler instead of crashing the process
const asyncHandler =
  (handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) =>
    handler(req, res).catch(next);

const app: Express = express();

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

app.get("/cal", queryParamsCheck, asyncHandler(async (req: Request, res: Response) => {
  const weatherData = await fetchOpenMeteoAPI(res.locals.coords, res.locals.forceRefresh);
  const weatherDataGroups = extractWindIntervals(weatherData, res.locals.coords, res.locals.preferences);
  const iCal = generateCalendar(weatherDataGroups, res.locals.coords, res.locals.preferences).toString();
  res.set({ "content-type": `text/${IS_PRODUCTION ? "calendar" : "plain"}; charset=utf-8` }).end(iCal);
}));

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(502).send("Weather forecast temporarily unavailable");
});

app.listen(PORT, () => {
  console.info(`Wind calendar listening on port ${PORT}`);
});
