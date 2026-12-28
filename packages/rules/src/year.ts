/* The words for the year and the day. They stand by themselves, so that the page gets them without the schemas. */

/** The seasons in their order. Day one is the first day of the first of them. */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
export const WEATHERS = ['sun', 'cloud', 'rain', 'wind', 'fog', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];
/** What the hands of the clock are good for: nobody counts minutes, but everybody knows when it gets dark. */
export const PHASES = ['day', 'evening', 'night'] as const;
export type Phase = (typeof PHASES)[number];
