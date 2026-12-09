import { describe, expect, it } from "vitest";
import { directionToCardinalSymbol, extractWindIntervals, isLatitude, isLongitude } from "../utils/geo";
import { hours, PREFERENCES, SPOT, SUMMER_DAY } from "./helpers";

const extract = (data: ReturnType<typeof hours>) => extractWindIntervals(data, SPOT, PREFERENCES);

describe("extractWindIntervals", () => {
  it("keeps a windy daytime session of 4+ hours as one event", () => {
    const groups = extract(hours(`${SUMMER_DAY}T08:00Z`, [10, 18, 20, 22, 19, 16, 10]));
    expect(groups).toHaveLength(1);
    expect(groups[0].map(({ wind }) => wind)).toEqual([18, 20, 22, 19, 16]);
  });

  it("drops sessions shorter than 4 hours", () => {
    expect(extract(hours(`${SUMMER_DAY}T08:00Z`, [10, 18, 20, 22, 10]))).toEqual([]);
  });

  it("drops wind at night", () => {
    expect(extract(hours(`${SUMMER_DAY}T21:00Z`, [20, 20, 20, 20, 20, 20]))).toEqual([]);
  });

  it("splits sessions separated by a calm hour", () => {
    const groups = extract(hours(`${SUMMER_DAY}T07:00Z`, [20, 20, 20, 20, 5, 20, 20, 20, 20]));
    expect(groups.map((group) => group.length)).toEqual([4, 4]);
  });

  it("ignores wind outside the min/max range", () => {
    expect(extract(hours(`${SUMMER_DAY}T08:00Z`, [14, 14, 14, 14, 14]))).toEqual([]);
    expect(extract(hours(`${SUMMER_DAY}T08:00Z`, [51, 55, 60, 52, 51]))).toEqual([]);
  });

  it("includes the exact min and max values", () => {
    expect(extract(hours(`${SUMMER_DAY}T08:00Z`, [15, 50, 15, 50]))).toHaveLength(1);
  });
});

describe("directionToCardinalSymbol", () => {
  it("points where the wind blows to", () => {
    expect(directionToCardinalSymbol(0)).toBe("⮟"); // from N, blowing south
    expect(directionToCardinalSymbol(90)).toBe("⮜"); // from E, blowing west
    expect(directionToCardinalSymbol(270)).toBe("⮞"); // from W, blowing east
    expect(directionToCardinalSymbol(359)).toBe("⮟");
  });
});

describe("coordinate validation", () => {
  it("accepts valid ranges and rejects the rest", () => {
    expect(isLatitude(47.6)).toBe(true);
    expect(isLatitude(91)).toBe(false);
    expect(isLatitude(NaN)).toBe(false);
    expect(isLongitude(-180)).toBe(true);
    expect(isLongitude(500)).toBe(false);
  });
});
