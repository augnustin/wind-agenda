import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../app";
import { openMeteoResponse, openMeteoSnowResponse, stubFetch } from "./helpers";

// Two windy daytime sessions in the summer, separated by a calm hour
const WINDY_FORECAST = openMeteoResponse("2026-06-21T08:00Z", [18, 20, 22, 20, 5, 26, 28, 30, 28]);

describe("HTTP API", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {}); // expected errors in 502 tests
  });

  it("GET /health answers without calling the weather API", async () => {
    const fetchMock = stubFetch({});
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("GET /cal returns a calendar with the windy sessions", async () => {
    stubFetch(WINDY_FORECAST);
    const res = await request(app).get("/cal?lat=47.6&lng=-3.1");
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/^BEGIN:VCALENDAR/);
    expect(res.text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(res.text).toContain("DTSTART:20260621T080000Z");
    expect(res.text).toContain("DTSTART:20260621T130000Z");
  });

  it("GET /cal applies the min/strong/max preferences", async () => {
    stubFetch(WINDY_FORECAST);
    const res = await request(app).get("/cal?lat=47.6&lng=-3.1&min=25");
    expect(res.text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(res.text).toContain("Ça souffle fort");
  });

  it("GET /json returns parsed hourly data", async () => {
    stubFetch(WINDY_FORECAST);
    const res = await request(app).get("/json?lat=47.6&lng=-3.1");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(9);
    expect(res.body[0]).toEqual({ time: "2026-06-21T08:00:00.000Z", wind: 18, guts: 26, direction: 270 });
  });

  it.each([
    ["missing coordinates", ""],
    ["missing longitude", "lat=47.6"],
    ["latitude out of range", "lat=95&lng=-3.1"],
    ["longitude out of range", "lat=47.6&lng=500"],
    ["non-numeric value", "lat=abc&lng=-3.1"],
  ])("rejects %s with 400 without calling the weather API", async (_label, query) => {
    const fetchMock = stubFetch(WINDY_FORECAST);
    const res = await request(app).get(`/cal?${query}`);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers 502 when the weather API fails, and keeps serving afterwards", async () => {
    stubFetch({ error: true, reason: "Internal error" }, 500);
    expect((await request(app).get("/cal?lat=47.6&lng=-3.1")).status).toBe(502);

    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    expect((await request(app).get("/json?lat=47.6&lng=-3.1")).status).toBe(502);

    stubFetch(WINDY_FORECAST);
    expect((await request(app).get("/cal?lat=47.6&lng=-3.1")).status).toBe(200);
  });

  describe("GET /cal?type=snow", () => {
    // Two snowfall episodes, 6 cm then 24 cm
    const SNOWY_FORECAST = openMeteoSnowResponse("2026-12-10T00:00Z", [2, 2, 2, 0, 0, 0, 0, 0, 8, 8, 8]);

    it("returns a snow calendar from the snow forecast", async () => {
      const fetchMock = stubFetch(SNOWY_FORECAST);
      const res = await request(app).get("/cal?lat=45.3&lng=6.58&type=snow");
      expect(res.status).toBe(200);
      expect(res.text).toContain("X-WR-CALNAME:Snow Agenda");
      expect(res.text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
      expect(res.text).toContain("SUMMARY:❄️ Neige : 6 cm");
      expect(res.text).toContain("SUMMARY:❄️❄️ Grosse chute : 24 cm !");
      expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get("hourly")).toContain("snowfall");
    });

    it("ignores the wind preferences", async () => {
      stubFetch(SNOWY_FORECAST);
      const res = await request(app).get("/cal?lat=45.3&lng=6.58&type=snow&min=99&strong=100&max=101");
      expect(res.status).toBe(200);
      expect(res.text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    });

    it("keeps wind as the default and explicit type", async () => {
      for (const query of ["", "&type=", "&type=wind"]) {
        const fetchMock = stubFetch(WINDY_FORECAST);
        const res = await request(app).get(`/cal?lat=47.6&lng=-3.1${query}`);
        expect(res.text).toContain("X-WR-CALNAME:Wind Agenda");
        expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get("hourly")).toContain("wind_speed_10m");
      }
    });

    it.each(["rain", "SNOW"])("rejects type=%s with 400", async (type) => {
      const fetchMock = stubFetch(SNOWY_FORECAST);
      const res = await request(app).get(`/cal?lat=45.3&lng=6.58&type=${type}`);
      expect(res.status).toBe(400);
      expect(res.text).toBe("type must be one of: wind, snow");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("answers 502 when the weather API fails", async () => {
      stubFetch({ error: true, reason: "Internal error" }, 500);
      expect((await request(app).get("/cal?lat=45.3&lng=6.58&type=snow")).status).toBe(502);
    });
  });

  describe("GET /cal?healthcheck", () => {
    // 14 days of light wind starting today, like a real Open-Meteo answer
    const today = `${new Date().toISOString().slice(0, 10)}T00:00Z`;
    const HEALTHY_FORECAST = openMeteoResponse(today, Array(14 * 24).fill(10));

    it("answers 200 without coordinates when Open-Meteo works", async () => {
      const fetchMock = stubFetch(HEALTHY_FORECAST);
      const res = await request(app).get("/cal?healthcheck");
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: "ok", openMeteo: "ok", forecastHours: 336, events: 0 });
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it.each([
      ["an error", () => stubFetch({ error: true, reason: "Internal error" }, 500), "Internal error"],
      ["a network failure", () => vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed"))), "fetch failed"],
      ["a truncated forecast", () => stubFetch(openMeteoResponse(today, [10, 10])), "Forecast too short"],
      ["a stale forecast", () => stubFetch(openMeteoResponse("2026-01-01T00:00Z", Array(336).fill(10))), "Stale forecast"],
    ])("answers 503 when Open-Meteo returns %s", async (_label, setup, error) => {
      setup();
      const res = await request(app).get("/cal?healthcheck");
      expect(res.status).toBe(503);
      expect(res.body.status).toBe("error");
      expect(res.body.error).toContain(error);
    });
  });
});
