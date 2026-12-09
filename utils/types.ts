import { CARDINAL_SYMBOLS } from "./constants";

export type Coords = {
  lat: number;
  lng: number;
};

export interface UserPreferences {
  minWindSpeed: number;
  strongWindSpeed: number;
  maxWindSpeed: number;
}

export type QueryParams = {
  [P in keyof Coords]: string;
} & {
  refresh?: string;
  min?: string;
  max?: string;
  strong?: string;
  type?: string;
};

export const CALENDAR_TYPES = ["wind", "snow"] as const;
export type CalendarType = (typeof CALENDAR_TYPES)[number];

export type ParsedQueryParams = {
  coords: Coords;
  preferences: UserPreferences;
  forceRefresh: boolean;
  type: CalendarType;
};

export type StormglassData = {
  hours: [
    {
      time: string;
      windDirection: {
        sg: number;
        icon?: number;
        noaa?: number;
      };
      windSpeed: {
        sg: number;
        icon?: number;
        noaa?: number;
      };
    }
  ];
};

export type OpenMeteoData = {
  latitude: number
  longitude: number
  generationtime_ms: number
  utc_offset_seconds: number
  timezone: string
  timezone_abbreviation: string
  elevation: number
  hourly_units: {
    time: string
    wind_speed_10m: string
    wind_direction_10m: string
    wind_gusts_10m: string
  }
  hourly: {
    time: string[]
    wind_speed_10m: number[]
    wind_direction_10m: number[]
    wind_gusts_10m: number[]
  }
}

export type WeatherDatum = {
  time: Date;
  wind: number;
  guts?: number;
  direction: number;
};

export type CardinalSymbol = (typeof CARDINAL_SYMBOLS)[number];

export type OpenMeteoSnowData = Omit<OpenMeteoData, "hourly_units" | "hourly"> & {
  hourly_units: {
    time: string;
    snowfall: string; // cm
    snow_depth: string; // m
    temperature_2m: string; // °C
    freezing_level_height: string; // m
  };
  hourly: {
    time: string[];
    snowfall: (number | null)[]; // accumulated over the preceding hour
    snow_depth: (number | null)[];
    temperature_2m: number[];
    freezing_level_height: number[];
  };
};

export type SnowDatum = {
  time: Date; // end of the hour: snowfall is what fell during the preceding hour
  snowfall: number; // cm
  snowDepth?: number; // cm on the ground, when the model provides it
  temperature: number; // °C
  freezingLevel: number; // m
};

export type SnowForecast = {
  elevation: number; // m, of the forecast point
  hours: SnowDatum[];
};
