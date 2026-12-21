// Types for ipa-hebrew.mjs, which the dashboard page imports too (the live
// "read as" preview while a word's sounds are typed).
export type IpaWord = { pre: string; shown: string; ipa: string; post: string };
export function ipaWords(ipa: string, text?: string): IpaWord[];
export function ipaToHebrew(ipa: string, text?: string): string;
