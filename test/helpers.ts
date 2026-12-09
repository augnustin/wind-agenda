import { vi } from "vitest";
import type { OpenMeteoData, OpenMeteoSnowData, SnowDatum, WeatherDatum } from "../utils/types";

export const SPOT = { lat: 47.6, lng: -3.1 }; // South Brittany
export const PREFERENCES = { minWindSpeed: 15, strongWindSpeed: 25, maxWindSpeed: 50 };

// A summer day at SPOT: sunrise ~04:10 UTC, sunset ~20:20 UTC
export const SUMMER_DAY = "2026-06-21";

/** Consecutive hourly data points (UTC) starting at `start`, one per wind value */
export const hours = (start: string, winds: number[], direction = 270): WeatherDatum[] =>
  winds.map((wind, i) => ({
    time: new Date(new Date(start).getTime() + i * 3_600_000),
    wind,
    guts: wind + 8,
    direction,
  }));

/** Open-Meteo shaped response, as returned with timezone=GMT (times without offset) */
export const openMeteoResponse = (start: string, winds: number[], direction = 270): OpenMeteoData => {
  const data = hours(start, winds, direction);
  return {
    latitude: SPOT.lat,
    longitude: SPOT.lng,
    generationtime_ms: 1,
    utc_offset_seconds: 0,
    timezone: "GMT",
    timezone_abbreviation: "GMT",
    elevation: 0,
    hourly_units: { time: "iso8601", wind_speed_10m: "kn", wind_direction_10m: "°", wind_gusts_10m: "kn" },
    hourly: {
      time: data.map(({ time }) => time.toISOString().slice(0, 16)),
      wind_speed_10m: data.map(({ wind }) => wind),
      wind_direction_10m: data.map(({ direction }) => direction),
      wind_gusts_10m: data.map(({ guts }) => guts),
    },
  };
};

/** Replace global fetch with a stub answering `body` with `status` */
export const stubFetch = (body: unknown, status = 200) => {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status })
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

export const ALPS = { lat: 45.3, lng: 6.58 }; // Europe/Paris
export const ALPS_ELEVATION = 2387;

/** Consecutive hourly snow data points (UTC) starting at `start`, one per snowfall value (cm) */
export const snowHours = (
  start: string,
  snowfalls: number[],
  { temperature = -4, freezingLevel = 1500, snowDepth = 50 as number | null } = {} // null: model has no snow depth
): SnowDatum[] => {
  let depth = snowDepth ?? undefined;
  return snowfalls.map((snowfall, i) => {
    if (depth !== undefined) depth += snowfall;
    return {
      time: new Date(new Date(start).getTime() + i * 3_600_000),
      snowfall,
      snowDepth: depth,
      temperature,
      freezingLevel,
    };
  });
};

/** Open-Meteo shaped snow response (snow depth in meters, like the real API) */
export const openMeteoSnowResponse = (start: string, snowfalls: number[], options = {}): OpenMeteoSnowData => {
  const data = snowHours(start, snowfalls, options);
  return {
    latitude: ALPS.lat,
    longitude: ALPS.lng,
    generationtime_ms: 1,
    utc_offset_seconds: 0,
    timezone: "GMT",
    timezone_abbreviation: "GMT",
    elevation: ALPS_ELEVATION,
    hourly_units: { time: "iso8601", snowfall: "cm", snow_depth: "m", temperature_2m: "°C", freezing_level_height: "m" },
    hourly: {
      time: data.map(({ time }) => time.toISOString().slice(0, 16)),
      snowfall: data.map(({ snowfall }) => snowfall),
      snow_depth: data.map(({ snowDepth }) => (snowDepth === undefined ? null : snowDepth / 100)),
      temperature_2m: data.map(({ temperature }) => temperature),
      freezing_level_height: data.map(({ freezingLevel }) => freezingLevel),
    },
  };
};
