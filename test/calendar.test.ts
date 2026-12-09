import { describe, expect, it } from "vitest";
import { generateCalendar } from "../utils/calendar";
import { hours, PREFERENCES, SPOT, SUMMER_DAY } from "./helpers";

// iCal folds lines at 75 octets: unfold before searching
const render = (groups: ReturnType<typeof hours>[], preferences = PREFERENCES) =>
  generateCalendar(groups, SPOT, preferences).toString().replace(/\r?\n /g, "");

describe("generateCalendar", () => {
  it("writes events in UTC, ending one hour after the last windy hour", () => {
    const ics = render([hours(`${SUMMER_DAY}T10:00Z`, [18, 20, 20, 18])]);
    expect(ics).toContain("DTSTART:20260621T100000Z");
    expect(ics).toContain("DTEND:20260621T140000Z");
  });

  it("creates one event per session", () => {
    const ics = render([hours(`${SUMMER_DAY}T08:00Z`, [18, 18, 18, 18]), hours(`${SUMMER_DAY}T14:00Z`, [20, 20, 20, 20])]);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("flags strong sessions in the title", () => {
    expect(render([hours(`${SUMMER_DAY}T10:00Z`, [18, 18, 18, 18])])).toContain("SUMMARY:🌬️ Ça souffle !");
    expect(render([hours(`${SUMMER_DAY}T10:00Z`, [26, 30, 30, 26])])).toContain("SUMMARY:🌬️🌬️ Ça souffle fort !!");
  });

  it("summarises wind and gusts in the description", () => {
    const ics = render([hours(`${SUMMER_DAY}T10:00Z`, [16, 18, 20, 22])]);
    expect(ics).toContain("Établis entre 16 et 22 nœuds\\, 19 nœuds en moyenne");
    expect(ics).toContain("Rafales entre 24 et 30 nœuds\\, 27 nœuds en moyenne");
  });

  it("shows a strength and direction symbol for every hour, up to the max wind", () => {
    const ics = render([hours(`${SUMMER_DAY}T10:00Z`, [15, 25, 40, 50])]);
    expect(ics).toContain("Évolution : 🟩⮞🟨⮞🟧⮞🟥⮞");
    expect(ics).not.toContain("undefined");
  });

  it("does not modify the forecast data it is given", () => {
    const group = hours(`${SUMMER_DAY}T10:00Z`, [18, 18, 18, 18]);
    const lastHour = group.at(-1).time.getTime();
    render([group]);
    expect(group.at(-1).time.getTime()).toBe(lastHour);
  });
});
