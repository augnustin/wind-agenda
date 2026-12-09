import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../app";
import { openMeteoResponse, stubFetch } from "./helpers";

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
});
