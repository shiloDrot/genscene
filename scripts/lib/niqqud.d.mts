// Types for niqqud.mjs (the dashboard page imports it).
export type Vowel = "" | "a" | "e" | "i" | "o" | "u";
export type Tile = { letter: string; vowel: Vowel; dagesh?: boolean; sin?: boolean };
export const DOTTED: Record<string, [string, string]>;
export function tilesFromHebrew(text: string): Tile[];
export function sounds(tiles: Tile[]): [string, Vowel][];
export function vowelTiles(tiles: Tile[]): number[];
export function tilesToIpa(tiles: Tile[], stress?: number | null): string;
export function tilesToHebrew(tiles: Tile[]): string;
export function tilesFromIpa(ipa: string, hebrew: string): { tiles: Tile[]; stress: number | null };
