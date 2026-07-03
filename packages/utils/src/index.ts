import type { Platform } from "@repo/types";

export * from "./constants.js";

export function formatGreeting(name: string, platform: Platform): string {
  const trimmed = name.trim();
  const displayName = trimmed.length > 0 ? trimmed : "Guest";
  return `Hello, ${displayName}! Running on ${platform}.`;
}
