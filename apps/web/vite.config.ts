import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import electron from "vite-plugin-electron/simple";

const enableElectron =
  process.env.ELECTRON === "true" ||
  [
    "dev:electron",
    "build:electron",
    "build:electron:mac",
    "windows:release",
    "mac:release",
  ].includes(process.env.npm_lifecycle_event ?? "");

export default defineConfig({
  base: "./",
  resolve: {
    dedupe: ["react", "react-dom", "react-router", "react-router-dom"],
    alias: {
      react: path.resolve(__dirname, "node_modules/react"),
      "react-dom": path.resolve(__dirname, "node_modules/react-dom"),
    },
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-router-dom", "react-i18next"],
    esbuildOptions: {
      alias: {
        react: path.resolve(__dirname, "node_modules/react"),
        "react-dom": path.resolve(__dirname, "node_modules/react-dom"),
      },
    },
  },
  plugins: [
    react({
      babel: {
        plugins: [["babel-plugin-react-compiler"]],
      },
    }),
    ...(enableElectron
      ? [
          electron({
            main: {
              entry: "electron/main.ts",
            },
            preload: {
              input: "electron/preload.ts",
            },
          }),
        ]
      : []),
  ],
  server: {
    host: true,
    port: 5173,
  },
});
