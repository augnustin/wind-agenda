import type { Coords, WeatherDatum, OpenMeteoData } from "../types";
import { URLSearchParams } from "url"

const { OPENMETEO_API_URL } = process.env;
const TIMEOUT_MS = 10_000; // Calendar clients give up after ~30s: fail fast with a 502 instead

export const fetchRawAPI = async (coords: Coords, _forceRefresh = false): Promise<OpenMeteoData> => {
  const url = `${OPENMETEO_API_URL}?${new URLSearchParams({
    latitude: coords.lat.toString(),
    longitude: coords.lng.toString(),
    hourly: ["wind_speed_10m", 'wind_direction_10m', "wind_gusts_10m"].join(','),
    wind_speed_unit: "kn",
    forecast_days: "14",
    timezone: "GMT", // Times come back without offset: keep them UTC and parse them as such
    // models: "auto", // Make it customizable?
  }).toString()
  }`;
  // Covers the whole exchange, body download included
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const timeoutError = () => new Error(`Open-Meteo API error: no response within ${TIMEOUT_MS / 1000}s`);
  const response = await fetch(url, { signal }).catch((err) => {
    throw signal.aborted ? timeoutError() : err;
  });
  const result = await response.json().catch(() => {
    if (signal.aborted) throw timeoutError();
    return null;
  });
  if (!response.ok || !result || result.error || !result.hourly) {
    throw new Error(`Open-Meteo API error (HTTP ${response.status}): ${result?.reason ?? "unexpected response"}`);
  }
  return result;
};

const formatOpenMeteoAPI = (result: OpenMeteoData): WeatherDatum[] => {
  const {time, wind_speed_10m, wind_direction_10m, wind_gusts_10m} = result.hourly;

  return time.map((hour, index) => ({
    time: new Date(`${hour}Z`),
    wind: wind_speed_10m[index],
    guts: wind_gusts_10m[index],
    direction: wind_direction_10m[index],
  }));
};

export const fetchAPI = async (coords: Coords, _forceRefresh = false): Promise<WeatherDatum[]> => {
  return formatOpenMeteoAPI(await fetchRawAPI(coords, _forceRefresh));
};
