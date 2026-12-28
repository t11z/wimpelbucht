/*
 * What a house can wear, by id only. Colours and shapes belong to the picture and names to the
 * content, but the order of every list here is part of saved houses: only ever append.
 */
export const ROOFS = ['saddle', 'hip', 'shed', 'dome', 'cap'] as const;
export type RoofForm = (typeof ROOFS)[number];
export const WINDOWS = ['two', 'one', 'wide', 'round', 'bay', 'none'] as const;
export type WindowForm = (typeof WINDOWS)[number];

export const WALLS = ['cream', 'mint', 'sun', 'rose', 'sky', 'lavender', 'apple', 'coral', 'wood', 'ink'] as const;
export const COVERS = ['plaster', 'boards', 'laths', 'clinker', 'shingles'] as const;
export const ROOFINGS = ['berry', 'ink', 'petrol', 'terracotta', 'sun', 'leaf', 'lavender', 'reed'] as const;
export const DOORS = ['berry', 'petrol', 'ink', 'sun', 'wood', 'leaf', 'lavender'] as const;
export const TRIMS = ['cream', 'wood', 'ink', 'berry', 'petrol', 'sun'] as const;
export const PAPERS = ['sun', 'rose', 'sky', 'mint', 'stars', 'cream', 'apple', 'boards'] as const;
export const FLOORS = ['boards', 'dark', 'mint', 'red', 'blue', 'carpet', 'grass'] as const;
export const TONES = ['berry', 'petrol', 'ink', 'sun', 'leaf', 'lavender', 'wood', 'cream'] as const;
