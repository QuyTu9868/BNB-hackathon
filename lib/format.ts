import { formatUnits, parseUnits } from "viem";

export const show = (value: bigint, lang: string, digits = 2) =>
  Number(formatUnits(value, 18)).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: digits });

/** Parses what a person typed. Returns null when it is not a positive amount. */
export function parseAmount(text: string): bigint | null {
  if (!/^\d+(\.\d{1,18})?$/.test(text.trim())) return null;
  const value = parseUnits(text.trim(), 18);
  return value > 0n ? value : null;
}

/** 0 → A1, 7 → H1, 8 → A2. */
export const cellName = (cell: number) => "ABCDEFGH"[cell % 8] + (Math.floor(cell / 8) + 1);
