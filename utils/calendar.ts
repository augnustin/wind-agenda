import ical from "ical-generator";
import type { Coords, WeatherDatum, UserPreferences } from "./types";
import { HOUR, STRENGTH_SYMBOLS } from "./constants";
import { directionToCardinalSymbol } from "./geo";
import { min, max, avg, mode } from "./array";

const addHour = (date: Date): Date => new Date(date.getTime() + HOUR);

const zeroPad = (num: number, places: number): string => String(num).padStart(places, "0");

const getDate = (date: Date): String =>
  `${date.getFullYear()}${zeroPad(date.getMonth() + 1, 2)}${zeroPad(date.getDate(), 2)}`;

export const getMSInterval = (date1: Date, date2: Date = new Date()) => {
  return date2.getTime() - date1.getTime();
};

export const isBefore = (date1: Date, date2: Date = new Date()) => getMSInterval(date1, date2) > 0;
export const isAfter = (date1: Date, date2: Date = new Date()) => getMSInterval(date2, date1) > 0;

const generateSymbols = (weatherDataGroup: WeatherDatum[], { strongWindSpeed, maxWindSpeed }): string[] => {
  const [GREEN, ...ABOVE] = STRENGTH_SYMBOLS;  

  return weatherDataGroup.map(({ wind, direction }) => {
    // Clamped: wind == maxWindSpeed would otherwise index one past the last symbol
    const strongWindRatioIndex = Math.min(
      ABOVE.length - 1,
      Math.floor((ABOVE.length * (wind - strongWindSpeed)) / (maxWindSpeed - strongWindSpeed))
    );
    const strengthSymbol = wind < strongWindSpeed ? GREEN : ABOVE[strongWindRatioIndex];
    const directionSymbol = directionToCardinalSymbol(direction);
    return `${strengthSymbol}${directionSymbol}`;
  });
};

export const generateCalendar = (
  weatherDataGroups: WeatherDatum[][],
  { lat, lng }: Coords,
  preferences: UserPreferences
) => {
  // No calendar timezone: without a VTIMEZONE generator, ical-generator would print UTC clock times
  // as floating local times. Plain UTC (…Z) dates are converted correctly by every calendar app.
  const cal = ical({ name: "Wind Agenda" });

  weatherDataGroups.forEach((weatherDataGroup) => {
    const start = weatherDataGroup.at(0).time;
    const end = addHour(weatherDataGroup.at(-1).time);
    const winds = weatherDataGroup.map(({ wind }) => wind);
    const guts = weatherDataGroup.map(({guts}) => guts).filter(v => v);
    const minWind = min(winds);
    const maxWind = max(winds);
    const avgWind = avg(winds);
    const minGuts = min(guts);
    const maxGuts = max(guts);
    const avgGuts = avg(guts);

    cal.createEvent({
      start,
      end,
      summary: avgWind >= preferences.strongWindSpeed ? "🌬️🌬️ Ça souffle fort !!" : "🌬️ Ça souffle !",
      description: [
        `Établis entre ${minWind.toFixed(0)} et ${maxWind.toFixed(0)} nœuds, ${avgWind.toFixed(0)} nœuds en moyenne`,
        `Rafales entre ${minGuts.toFixed(0)} et ${maxGuts.toFixed(0)} nœuds, ${avgGuts.toFixed(0)} nœuds en moyenne.`,
        `Évolution : ${generateSymbols(weatherDataGroup, preferences).join("")}`,
        `Détails: https://www.windy.com/${lat}/${lng}?arome,${getDate(start)},${lat},${lng},11`,
      ].join("\n\n"),
    });
  });

  return cal;
};
