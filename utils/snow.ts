import ical from "ical-generator";
import { find as findTZ } from "geo-tz";

import { HOUR } from "./constants";
import { min, max, avg } from "./array";
import type { Coords, SnowDatum, SnowForecast } from "./types";

const SNOWY_HOUR_MIN_CM = 0.1; // below that, it is just a few flakes
const MAX_DRY_GAP_HOURS = 3; // short breaks do not split a snowfall episode
const MIN_EPISODE_TOTAL_CM = 2; // ignore flurries
const HEAVY_SNOWFALL_CM = 20;
const POWDER_MAX_TEMPERATURE = -6; // °C, average while snowing
const WET_SNOW_MIN_TEMPERATURE = -1;
const RAIN_SNOW_LINE_BELOW_FREEZING_LEVEL = 300; // m: snow turns to rain roughly this far below the 0 °C isotherm

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const round = (value: number) => value.toFixed(0);
const formatAltitude = (meters: number) => `${(Math.round(meters / 100) * 100).toLocaleString("fr-FR")} m`;
const formatRange = (from: string, to: string) => (from === to ? from : `de ${from} à ${to}`);

/**
 * Snowfall episodes: runs of snowy hours, bridging dry breaks of up to MAX_DRY_GAP_HOURS,
 * keeping only those that bring at least MIN_EPISODE_TOTAL_CM. Day and night alike.
 */
export const extractSnowfalls = (hours: SnowDatum[]): SnowDatum[][] => {
  const snowyIndexes = hours.flatMap(({ snowfall }, index) => (snowfall >= SNOWY_HOUR_MIN_CM ? [index] : []));

  const episodes: number[][] = [];
  snowyIndexes.forEach((index) => {
    const current = episodes.at(-1);
    if (current && index - current[1] <= MAX_DRY_GAP_HOURS + 1) {
      current[1] = index;
    } else {
      episodes.push([index, index]);
    }
  });

  return episodes
    .map(([first, last]) => hours.slice(first, last + 1))
    .filter((episode) => sum(episode.map(({ snowfall }) => snowfall)) >= MIN_EPISODE_TOTAL_CM);
};

/** Snow per local day, attributed to the hour it fell in (each value covers the preceding hour) */
const dailyTotals = (episode: SnowDatum[], timeZone: string): [string, number][] => {
  const dayFormat = new Intl.DateTimeFormat("fr-FR", { timeZone, weekday: "short", day: "2-digit", month: "2-digit" });
  const totals = new Map<string, number>();
  episode.forEach(({ time, snowfall }) => {
    const day = dayFormat.format(new Date(time.getTime() - HOUR));
    totals.set(day, (totals.get(day) ?? 0) + snowfall);
  });
  return Array.from(totals);
};

/** Windy precipitation type map (rain / snow / mix) at the start of the snowfall: time as YYYY-MM-DD-HH, in UTC */
const windyLink = (start: Date, { lat, lng }: Coords) =>
  `https://www.windy.com/fr/-Menu/menu?ptype,${start.toISOString().slice(0, 13).replace("T", "-")},${lat},${lng},9`;

const describeSnowfall = (episode: SnowDatum[], { lat, lng }: Coords, elevation: number, timeZone: string): string[] => {
  const snowfalls = episode.map(({ snowfall }) => snowfall);
  const total = sum(snowfalls);
  const durationHours = episode.length;
  const snowingTemperatures = episode.filter(({ snowfall }) => snowfall >= SNOWY_HOUR_MIN_CM).map(({ temperature }) => temperature);
  const freezingLevels = episode.map(({ freezingLevel }) => freezingLevel);
  const depthAfter = episode.at(-1).snowDepth;
  const days = dailyTotals(episode, timeZone).filter(([, cm]) => cm >= 0.5);
  const averageTemperature = avg(snowingTemperatures);

  const lines = [`Cumul : ${round(total)} cm de neige fraîche en ${durationHours} h, jusqu'à ${max(snowfalls).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} cm/h`];
  if (days.length > 1) {
    lines.push(`Par jour : ${days.map(([day, cm]) => `${day} ${round(cm)} cm`).join(" · ")}`);
  }
  // Snow depth often comes from another model than snowfall, so the two do not add up: only show where it ends
  if (depthAfter !== undefined) {
    lines.push(`Neige au sol estimée après la chute : ${round(depthAfter)} cm`);
  }
  lines.push(`Températures : ${formatRange(round(min(snowingTemperatures)), round(max(snowingTemperatures)))} °C pendant la chute`);
  if (averageTemperature <= POWDER_MAX_TEMPERATURE) lines.push("Neige froide et légère : poudreuse probable");
  if (averageTemperature >= WET_SNOW_MIN_TEMPERATURE) lines.push("Neige humide et lourde probable");
  lines.push(
    `Iso 0 °C : ${formatRange(formatAltitude(min(freezingLevels)), formatAltitude(max(freezingLevels)))} (point de prévision à ${formatAltitude(elevation)})`
  );
  if (max(freezingLevels) - RAIN_SNOW_LINE_BELOW_FREEZING_LEVEL > elevation) {
    lines.push("⚠️ Pluie possible par moments à cette altitude");
  }
  lines.push(`Détails: ${windyLink(new Date(episode.at(0).time.getTime() - HOUR), { lat, lng })}`);
  return lines;
};

export const generateSnowCalendar = (episodes: SnowDatum[][], coords: Coords, { elevation }: Pick<SnowForecast, "elevation">) => {
  const timeZone = findTZ(coords.lat, coords.lng).at(0) ?? "UTC";
  // UTC dates, see generateCalendar
  const cal = ical({ name: "Snow Agenda" });

  episodes.forEach((episode) => {
    const total = sum(episode.map(({ snowfall }) => snowfall));
    cal.createEvent({
      // Each value is what fell during the preceding hour
      start: new Date(episode.at(0).time.getTime() - HOUR),
      end: episode.at(-1).time,
      summary: total >= HEAVY_SNOWFALL_CM ? `❄️❄️ Grosse chute : ${round(total)} cm !` : `❄️ Neige : ${round(total)} cm`,
      description: describeSnowfall(episode, coords, elevation, timeZone).join("\n\n"),
    });
  });

  return cal;
};
