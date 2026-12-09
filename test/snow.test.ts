import { describe, expect, it } from "vitest";
import { extractSnowfalls, generateSnowCalendar } from "../utils/snow";
import { ALPS, ALPS_ELEVATION, snowHours } from "./helpers";

const DAY = "2026-12-10";
const totals = (episodes: ReturnType<typeof snowHours>[]) =>
  episodes.map((episode) => episode.reduce((total, { snowfall }) => total + snowfall, 0));

// iCal escapes commas and folds lines at 75 octets: undo both before searching
const render = (hours: ReturnType<typeof snowHours>, elevation = ALPS_ELEVATION) =>
  generateSnowCalendar(extractSnowfalls(hours), ALPS, { elevation })
    .toString()
    .replace(/\r?\n /g, "")
    .replace(/\\,/g, ",");

describe("extractSnowfalls", () => {
  it("groups consecutive snowy hours into one episode", () => {
    const episodes = extractSnowfalls(snowHours(`${DAY}T00:00Z`, [0, 1, 2, 1, 0]));
    expect(episodes).toHaveLength(1);
    expect(episodes[0].map(({ snowfall }) => snowfall)).toEqual([1, 2, 1]);
  });

  it("bridges dry breaks of up to 3 hours", () => {
    expect(totals(extractSnowfalls(snowHours(`${DAY}T00:00Z`, [1, 1, 0, 0, 0, 1, 1])))).toEqual([4]);
  });

  it("splits episodes separated by more than 3 dry hours", () => {
    expect(totals(extractSnowfalls(snowHours(`${DAY}T00:00Z`, [1, 1, 0, 0, 0, 0, 1, 1])))).toEqual([2, 2]);
  });

  it("ignores flurries: under 0.1 cm/h, or under 2 cm in total", () => {
    expect(extractSnowfalls(snowHours(`${DAY}T00:00Z`, Array(48).fill(0.05)))).toEqual([]);
    expect(extractSnowfalls(snowHours(`${DAY}T00:00Z`, [0.5, 0.5, 0.5]))).toEqual([]);
  });

  it("keeps night-time snow", () => {
    expect(extractSnowfalls(snowHours(`${DAY}T01:00Z`, [1, 1, 1]))).toHaveLength(1);
  });
});

describe("generateSnowCalendar", () => {
  it("spans the hours the snow fell in, in UTC", () => {
    // Values are accumulated over the preceding hour: 10:00 is what fell from 09:00
    const ics = render(snowHours(`${DAY}T10:00Z`, [1, 1, 1]));
    expect(ics).toContain("DTSTART:20261210T090000Z");
    expect(ics).toContain("DTEND:20261210T120000Z");
    expect(ics).toContain("X-WR-CALNAME:Snow Agenda");
  });

  it("puts the fresh snow total in the title", () => {
    expect(render(snowHours(`${DAY}T10:00Z`, [2, 3, 1]))).toContain("SUMMARY:❄️ Neige : 6 cm");
    expect(render(snowHours(`${DAY}T10:00Z`, [8, 8, 8]))).toContain("SUMMARY:❄️❄️ Grosse chute : 24 cm !");
  });

  it("describes amount, intensity, snow depth and temperatures", () => {
    const ics = render(snowHours(`${DAY}T10:00Z`, [1, 2.5, 1.5], { temperature: -4, snowDepth: 50 }));
    expect(ics).toContain("Cumul : 5 cm de neige fraîche en 3 h, jusqu'à 2,5 cm/h");
    expect(ics).toContain("Neige au sol estimée après la chute : 55 cm");
    expect(ics).toContain("Températures : -4 °C pendant la chute");
    // Precipitation type map at the start of the snowfall (09:00 UTC)
    expect(ics).toContain("Détails: https://www.windy.com/fr/-Menu/menu?ptype,2026-12-10-09,45.3,6.58,9");
  });

  it("omits snow depth when the model does not provide it", () => {
    expect(render(snowHours(`${DAY}T10:00Z`, [1, 1, 1], { snowDepth: null }))).not.toContain("Neige au sol");
  });

  it("splits multi-day episodes per local day", () => {
    // 21:00Z → 03:00Z is 22:00 → 04:00 in Paris: 2 cm on Thursday, 4 cm on Friday
    const ics = render(snowHours(`${DAY}T22:00Z`, [1, 1, 1, 1, 1, 1]));
    expect(ics).toContain("Par jour : jeu. 10/12 2 cm · ven. 11/12 4 cm");
    expect(render(snowHours(`${DAY}T10:00Z`, [1, 1, 1]))).not.toContain("Par jour");
  });

  it("hints at snow quality from the temperature", () => {
    expect(render(snowHours(`${DAY}T10:00Z`, [1, 1, 1], { temperature: -10 }))).toContain("poudreuse probable");
    expect(render(snowHours(`${DAY}T10:00Z`, [1, 1, 1], { temperature: 0 }))).toContain("Neige humide et lourde probable");
    const mild = render(snowHours(`${DAY}T10:00Z`, [1, 1, 1], { temperature: -3 }));
    expect(mild).not.toContain("poudreuse");
    expect(mild).not.toContain("humide");
  });

  it("gives the freezing level and warns about rain when it is close to the spot", () => {
    const cold = render(snowHours(`${DAY}T10:00Z`, [1, 1, 1], { freezingLevel: 1500 }));
    expect(cold).toContain("Iso 0 °C : 1 500 m (point de prévision à 2 400 m)".replace(/ (\d{3}) m/g, " $1 m"));
    expect(cold).not.toContain("Pluie possible");
    expect(render(snowHours(`${DAY}T10:00Z`, [1, 1, 1], { freezingLevel: 2900 }))).toContain("⚠️ Pluie possible");
  });
});
