import { vi } from "vitest";
import type { OpenMeteoData, WeatherDatum } from "../utils/types";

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
