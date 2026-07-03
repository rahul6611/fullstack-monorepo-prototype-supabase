/** Shared API contract types — used by api, web, mobile, desktop */

export type Platform = "web" | "mobile" | "desktop";

export interface HealthResponse {
  status: "ok";
  platform: Platform;
  timestamp: string;
}

export interface ApiResponse<T> {
  data: T;
  error?: string;
}

export interface GreetingRequest {
  name: string;
}

export interface GreetingResponse {
  message: string;
  platform: Platform;
}
