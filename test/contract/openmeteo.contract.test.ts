import { describe, expect, it } from "vitest";
import { fetchAPI, fetchRawAPI, fetchRawSnowAPI, fetchSnowAPI } from "../../utils/api/openmeteo";
import { ALPS, SPOT } from "../helpers";

// Runs against the real Open-Meteo API (nightly in CI) to detect format or availability changes.
describe("Open-Meteo contract", () => {
  it("still returns the fields and units we rely on", async () => {
    const raw = await fetchRawAPI(SPOT);
    expect(raw.timezone).toBe("GMT");
    expect(raw.hourly_units).toMatchObject({ wind_speed_10m: "kn", wind_gusts_10m: "kn", wind_direction_10m: "°" });
    expect(raw.hourly.time[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:00$/);
  });

  it("returns 14 days of complete, plausible hourly data", async () => {
    const data = await fetchAPI(SPOT);
    expect(data).toHaveLength(14 * 24);
    data.forEach(({ time, wind, guts, direction }, i) => {
      if (i > 0) expect(time.getTime() - data[i - 1].time.getTime()).toBe(3_600_000);
      expect(wind).toBeTypeOf("number");
      expect(wind).toBeGreaterThanOrEqual(0);
      expect(wind).toBeLessThan(150);
      expect(guts).toBeGreaterThanOrEqual(0);
      expect(direction).toBeGreaterThanOrEqual(0);
      expect(direction).toBeLessThanOrEqual(360);
    });
    // The forecast starts today (UTC)
    expect(data[0].time.toISOString().slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
  });
});

describe("Open-Meteo snow contract", () => {
  it("still returns the snow fields and units we rely on", async () => {
    const raw = await fetchRawSnowAPI(ALPS);
    expect(raw.hourly_units).toMatchObject({ snowfall: "cm", snow_depth: "m", temperature_2m: "°C", freezing_level_height: "m" });
    expect(raw.elevation).toBeGreaterThan(1500); // high-altitude Alpine spot
  });

  it("returns 14 days of plausible snow data", async () => {
    const { hours } = await fetchSnowAPI(ALPS);
    expect(hours).toHaveLength(14 * 24);
    hours.forEach(({ snowfall, snowDepth, temperature, freezingLevel }) => {
      expect(snowfall).toBeGreaterThanOrEqual(0);
      expect(snowfall).toBeLessThan(20); // cm per hour
      if (snowDepth !== undefined) expect(snowDepth).toBeGreaterThanOrEqual(0);
      expect(temperature).toBeTypeOf("number");
      expect(freezingLevel).toBeGreaterThanOrEqual(0);
    });
  });
});

