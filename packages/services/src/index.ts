import type {
  ApiResponse,
  GreetingRequest,
  GreetingResponse,
  HealthResponse,
} from "@repo/types";
import { DEFAULT_API_URL } from "@repo/utils";

export { DEFAULT_API_URL };

/** Typed HTTP client shared by web, mobile, and desktop */
export function createApiClient(baseUrl: string = DEFAULT_API_URL) {
  return {
    async health(): Promise<ApiResponse<HealthResponse>> {
      const res = await fetch(`${baseUrl}/api/health`);
      return res.json() as Promise<ApiResponse<HealthResponse>>;
    },

    async greet(name: string): Promise<ApiResponse<GreetingResponse>> {
      const body: GreetingRequest = { name };
      const res = await fetch(`${baseUrl}/api/greet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return res.json() as Promise<ApiResponse<GreetingResponse>>;
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
