import { Request, Response, NextFunction } from "express";
import { isLatitude, isLongitude } from "./geo";
import { CALENDAR_TYPES } from "./types";
import type { CalendarType, QueryParams, ParsedQueryParams } from "./types";

const parseQueryParams = ({ lat, lng, refresh, min, strong, max, type }: QueryParams): ParsedQueryParams => {
  return {
    type: (type || "wind") as CalendarType,
    coords: {
      lat: parseFloat(lat),
      lng: parseFloat(lng),
    },
    forceRefresh: refresh !== undefined,
    preferences: {
      minWindSpeed: parseInt(min) || 15,
      strongWindSpeed: parseInt(strong) || 25,
      maxWindSpeed: parseInt(max) || 50,
    },
  };
};

export const queryParamsCheck = (req: Request, res: Response, next: NextFunction) => {
  const parsedQueryParams = parseQueryParams(req.query);
  if (!isLatitude(parsedQueryParams.coords.lat) || !isLongitude(parsedQueryParams.coords.lng)) {
    return res.status(400).send("lat & lng query parameters missing or malformed");
  }
  if (!CALENDAR_TYPES.includes(parsedQueryParams.type)) {
    return res.status(400).send(`type must be one of: ${CALENDAR_TYPES.join(", ")}`);
  }
  res.locals = parsedQueryParams;
  next();
};
