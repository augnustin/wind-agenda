import { describe, expect, it, vi } from "vitest";
import { fetchAPI, fetchRawAPI, fetchSnowAPI } from "../utils/api/openmeteo";
import { ALPS, ALPS_ELEVATION, openMeteoResponse, openMeteoSnowResponse, SPOT, stubFetch } from "./helpers";

describe("Open-Meteo client", () => {
  it("requests hourly wind in knots, with UTC times", async () => {
    const fetchMock = stubFetch(openMeteoResponse("2026-06-21T00:00Z", [10]));
    await fetchRawAPI(SPOT);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe("https://api.open-meteo.com/v1/forecast");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      latitude: "47.6",
      longitude: "-3.1",
      hourly: "wind_speed_10m,wind_direction_10m,wind_gusts_10m",
      wind_speed_unit: "kn",
      timezone: "GMT",
    });
  });

  it("parses times as UTC, whatever the server timezone", async () => {
    stubFetch(openMeteoResponse("2026-12-10T09:00Z", [15, 17]));
    const data = await fetchAPI(SPOT);
    expect(data).toEqual([
      { time: new Date("2026-12-10T09:00Z"), wind: 15, guts: 23, direction: 270 },
      { time: new Date("2026-12-10T10:00Z"), wind: 17, guts: 25, direction: 270 },
    ]);
  });

  it("reports Open-Meteo error messages", async () => {
    stubFetch({ error: true, reason: "Longitude must be in range of -180 to 180°." }, 400);
    await expect(fetchAPI(SPOT)).rejects.toThrow("Open-Meteo API error (HTTP 400): Longitude must be in range");
  });

  it("rejects non-JSON or unexpected responses", async () => {
    stubFetch("<html>Bad Gateway</html>", 502);
    await expect(fetchAPI(SPOT)).rejects.toThrow("Open-Meteo API error (HTTP 502): unexpected response");
    stubFetch({ something: "else" });
    await expect(fetchAPI(SPOT)).rejects.toThrow("Open-Meteo API error (HTTP 200): unexpected response");
  });

  it("gives up when Open-Meteo does not answer in time", async () => {
    // Simulate the 10s timeout firing immediately instead of waiting for it
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort(new DOMException("timeout", "TimeoutError")));
    vi.stubGlobal("fetch", (_url: string, { signal }: RequestInit) => Promise.reject(signal.reason));
    await expect(fetchAPI(SPOT)).rejects.toThrow("Open-Meteo API error: no response within 10s");
  });

  it("passes network failures through", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    await expect(fetchAPI(SPOT)).rejects.toThrow("fetch failed");
  });
});

describe("Open-Meteo snow client", () => {
  it("requests snowfall, snow depth, temperature and freezing level", async () => {
    const fetchMock = stubFetch(openMeteoSnowResponse("2026-12-10T00:00Z", [1]));
    await fetchSnowAPI(ALPS);
    const params = Object.fromEntries(new URL(fetchMock.mock.calls[0][0]).searchParams);
    expect(params).toMatchObject({
      latitude: "45.3",
      longitude: "6.58",
      hourly: "snowfall,snow_depth,temperature_2m,freezing_level_height",
      timezone: "GMT",
    });
    expect(params).not.toHaveProperty("wind_speed_unit");
  });

  it("parses times as UTC, snow depth in cm, and keeps the spot elevation", async () => {
    stubFetch(openMeteoSnowResponse("2026-12-10T09:00Z", [1.5], { temperature: -5, freezingLevel: 1200, snowDepth: 40 }));
    expect(await fetchSnowAPI(ALPS)).toEqual({
      elevation: ALPS_ELEVATION,
      hours: [{ time: new Date("2026-12-10T09:00Z"), snowfall: 1.5, snowDepth: 41.5, temperature: -5, freezingLevel: 1200 }],
    });
  });

  it("handles missing snowfall or snow depth values", async () => {
    const response = openMeteoSnowResponse("2026-12-10T09:00Z", [1]);
    response.hourly.snowfall = [null];
    response.hourly.snow_depth = [null];
    stubFetch(response);
    const [hour] = (await fetchSnowAPI(ALPS)).hours;
    expect(hour.snowfall).toBe(0);
    expect(hour.snowDepth).toBeUndefined();
  });

  it("reports Open-Meteo errors like the wind client", async () => {
    stubFetch({ error: true, reason: "Cannot initialize" }, 400);
    await expect(fetchSnowAPI(ALPS)).rejects.toThrow("Open-Meteo API error (HTTP 400): Cannot initialize");
  });
});

