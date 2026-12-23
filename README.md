# CampusConnect

CampusConnect is a backend-connected campus community MVP for verified adult students. It combines a React/Vite frontend with an Express + tRPC backend, Drizzle migrations, managed MySQL-compatible data, private profile photos, moderation tools, and safety controls.

## What is included

- Secure Manus OAuth sign-in and account onboarding
- Profile create/edit flows with private photo upload and signed URLs
- Discover, Matches, Messages, blocking, reporting, and safety controls
- Persistent discovery, match-notification, and message-notification preferences
- Admin verification, profile, and photo moderation queues
- Admin overview with active student/login counts
- Searchable student records using unique Student IDs
- Labelled read-only demo mode that hands off to real sign-in for changes
- Production Dockerfile with `/api/health` readiness endpoint

## Stack

- React 19, Vite, TypeScript, Tailwind CSS
- Express, tRPC, Drizzle ORM, MySQL-compatible managed database
- pnpm 10.18.0, Node.js 22
- Vitest for automated tests

## Local development

```bash
pnpm install
pnpm dev
```

The development server listens on port `3000` by default. Copy `.env.example` to `.env`, then supply local runtime values. Never commit `.env` or real secrets.

## Checks and database

```bash
pnpm check          # TypeScript validation
pnpm test -- --run  # Automated test suite
pnpm build          # Frontend plus production backend bundle
pnpm db:migrate     # Apply checked-in Drizzle migrations
```

The managed database is shared by development and production in the hosted Manus environment. Use an isolated database when testing destructive or write-heavy workflows.

## Production container

The root `Dockerfile` installs the pinned pnpm toolchain, builds the frontend and backend, and starts `dist/index.js` on `PORT` (default `3000`). The application exposes an unauthenticated health endpoint at `/api/health`.

## GitHub Actions and Render

`.github/workflows/ci-cd.yml` runs on pull requests and pushes to `main`:

1. Installs dependencies with the frozen lockfile.
2. Runs TypeScript checks, the Vitest suite, and the production build.
3. Builds the production Docker image on pushes to `main`.
4. Triggers a Render deploy hook after all checks pass on `main`.

`render.yaml` defines the Docker web service and documents the runtime values Render must receive. To enable deployment:

1. Create a Render Blueprint from this repository, or create a Docker Web Service using the root `Dockerfile`.
2. Configure the values listed in `render.yaml`, especially `DATABASE_URL`, Manus authentication/API values, storage settings, and `OWNER_OPEN_ID`.
3. Set the Render health check path to `/api/health`.
4. Create a Render Deploy Hook for the service.
5. Add the hook URL in GitHub as the repository Actions secret `RENDER_DEPLOY_HOOK_URL`.
6. Keep the GitHub Actions `production` environment protected if manual approval is required before deployment.

Render is configured with `autoDeploy: false` so GitHub Actions remains the single deployment trigger after CI succeeds. Render completes the container rollout asynchronously; verify `/api/health` and the application logs after each release.

## Repository structure

```text
client/       React pages and shared UI
server/       Express, tRPC routers, auth, storage and campus domain logic
shared/       Shared types and helpers
drizzle/      Schema, migrations and migration metadata
public/       Static assets and route manifest
.github/      CI/CD workflow
render.yaml   Render service blueprint
Dockerfile    Production container definition
```

## Current hosted preview

The validated Manus deployment is available at:

<https://campusconnec-4med4wyg.manus.space>

The Render workflow is prepared in this repository, but the Render Deploy Hook and runtime secrets must be configured in GitHub/Render before the first automated Render deployment can succeed.
