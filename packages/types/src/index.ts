/** Shared domain types consumed by API + all clients */

export type Platform = "web" | "mobile" | "desktop";

export interface User {
  id: string;
  name: string;
  email: string;
}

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
