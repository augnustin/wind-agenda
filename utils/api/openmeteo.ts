import type { Coords, WeatherDatum, OpenMeteoData } from "../types";
import { URLSearchParams } from "url"

const { OPENMETEO_API_URL } = process.env;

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
  const response = await fetch(url);
  const result = await response.json().catch(() => null);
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
