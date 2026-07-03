import type { Platform } from "@repo/types";

declare global {
  interface Window {
    electronAPI?: {
      getPlatform: () => Promise<Platform>;
    };
  }
}

export {};
