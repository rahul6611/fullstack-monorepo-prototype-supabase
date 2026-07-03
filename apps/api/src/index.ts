import cors from "cors";
import express from "express";
import type {
  ApiResponse,
  GreetingRequest,
  GreetingResponse,
  HealthResponse,
} from "@repo/types";
import { formatGreeting } from "@repo/utils";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  const payload: ApiResponse<HealthResponse> = {
    data: {
      status: "ok",
      platform: "web",
      timestamp: new Date().toISOString(),
    },
  };
  res.json(payload);
});

app.post("/api/greet", (req, res) => {
  const body = req.body as GreetingRequest;
  const message = formatGreeting(body.name ?? "", "web");

  const payload: ApiResponse<GreetingResponse> = {
    data: {
      message,
      platform: "web",
    },
  };
  res.json(payload);
});

app.listen(PORT, () => {
  console.log(`API running at http://localhost:${PORT}`);
});
