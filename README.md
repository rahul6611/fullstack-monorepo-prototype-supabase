# Fullstack Monorepo Prototype

Architecture POC for **web**, **mobile**, **desktop**, and **API** under one roof with shared TypeScript packages.

## Structure

### Backend

```text
apps/
 └─ api/       (Node.js Express — Bun compatible)
```

### Shared Code

```text
packages/
 ├─ ui/         Shared UI components (web + native entry points)
 ├─ types/      Shared TypeScript types
 ├─ assets/     Shared logo, icons, media
 ├─ utils/      Shared constants and utility functions
 └─ services/   Shared typed API client
```

**Examples of what everyone shares:**

| Item | Package |
|------|---------|
| Logo / app name | `@repo/assets` |
| `User`, `ApiResponse<T>`, API contracts | `@repo/types` |
| API client (`createApiClient`) | `@repo/services` |
| Colors, spacing, `formatGreeting()` | `@repo/utils` |
| `PlatformBadge` component | `@repo/ui/web` or `@repo/ui/native` |

### Platform-Specific Code

```text
apps/web/       React + Vite — web-only pages, routing, CSS
apps/mobile/    React Native + Expo — native screens, camera, etc.
apps/desktop/   Electron — IPC, window management, wraps web app
```

**Examples:**

| Feature | Location |
|---------|----------|
| Mobile camera | `apps/mobile/` only |
| Electron IPC | `apps/desktop/src/main/`, `preload/` |
| Web pages / routing | `apps/web/src/pages/` |

## TypeScript Safety

Types are defined once in `@repo/types` and used everywhere:

```ts
export interface User {
  id: string;
  name: string;
  email: string;
}
```

Used by web, mobile, desktop, and backend — prevents type mismatches across the stack.

Shared TS configs live in `packages/typescript-config/` (internal tooling).

## Stack

| App | Tech |
|-----|------|
| Web | React + Vite |
| Mobile | React Native + Expo (expo-router) |
| Desktop | Electron wrapping web |
| API | Express + Node.js |
| Tooling | npm workspaces + Turborepo |

## Getting Started

```bash
cd fullstack-monorepo-prototype
npm install
npm run build
```

Run apps (separate terminals):

```bash
npm run dev -w @repo/api       # http://localhost:4000
npm run dev -w @repo/web       # http://localhost:5173
npm run dev -w @repo/mobile    # Expo
npm run dev -w @repo/desktop   # Electron + web
```

Validate types:

```bash
npm run typecheck
```

## Environment Variables

| App | Variable | Default |
|-----|----------|---------|
| Web / Desktop | `VITE_API_URL` | `http://localhost:4000` |
| Mobile | `EXPO_PUBLIC_API_URL` | `http://localhost:4000` |
| API | `PORT` | `4000` |

## Bun

```bash
cd apps/api && bun run src/index.ts
```

No code changes required.
