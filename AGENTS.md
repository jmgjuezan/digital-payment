# AGENTS.md

## Project Context
- **Description**: Digital Payment application is a small software that records payments or transfer either GCash, Maya or via Bank depending on what device is used.
- **Tech Stack**: Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, Prisma, Supabase, Vercel.

## Core Commands
- **Install**: `npm install`
- **Dev**: `npm dev`
- **Build**: `npm build`
- **All tests**: `npm test`
- **Unit tests only**: `npm run test:unit`
- **Integration tests only**: `npm run test:integration`
- **Browser automation only**: `npm run test:automation`
- **Coverage (unit tests)**: `npm run test:coverage`

`npm test` requires Docker Desktop and resets the local Supabase database through the integration and browser automation runners.

## Requirements Execution Guardrails
- **AI Operational Guardrails**: Strictly adhere to the standards outlined in [AI_GUARDRAILS.md](AI_GUARDRAILS.md) for blast radius control, security, domain invariants, and verification.
- **Code Style**: Functional programming patterns, strict TypeScript mode, single quotes, no semicolons.
- **Testing**: Write unit tests using Vitest *before* completing the feature logic. Maintain the 80% coverage thresholds in [CODE_COVERAGE.md](CODE_COVERAGE.md) and run `npm run test:coverage` for code changes. Use `npm test` to run unit, integration, and browser automation tests. Refer to [TESTING.md](TESTING.md) for testing standards and patterns.
- **Scope Limits**: Keep Git diffs tightly contained to the requested feature. Do not refactor unrelated files.
- **Safety**: Do not install new third-party packages or update `package.json` without asking first.
- **Supabase Secrets and Local State**: Never commit credentials, service-role or secret keys, or generated local Supabase state. Keep `supabase/.temp/` and `supabase/.branches/` ignored; commit only intentional Supabase configuration, migrations, and seed files. Before committing, inspect the staged file list and diff for environment files, generated runtime files, and secrets.
- **Security**: Follow security standards in [SECURITY.md](SECURITY.md) for authentication, authorization, input validation, and data access. Implement resource-level authorization for write operations to ensure users can only modify their own data (except admins and moderators).

## UI: Mobile-first
Design and implement every screen for phones first (320px–430px), then scale up. This app is used on the device that owns the wallet (GCash, Maya, or bank).
- Default layout is a single column. Use `md:` / `lg:` only after the mobile layout works.
- Touch targets at least 44px. Prefer full-width primary actions stacked at the bottom of forms.
- Avoid horizontal overflow: wrap text, allow tables/lists to stack or scroll inside the page, never clip inputs or buttons off-screen.
- Spacing and type should stay readable on small screens (comfortable padding, no dense multi-column grids).
- Always consider doing async calls for data fetching.
- Show only skeleton loaders on the UI while waiting for data to be fetched (avoid blank screens, spinners, or layout shifts).
- Verify UI changes on a mobile viewport (and desktop if layout also changes there) before considering the work done.

## Where to Find Requirements
- Global feature specifications live in the `/docs/specs/` folder.
- Follow active task instructions detailed in `REQUIREMENTS.md` at the project root.
- Unit testing guidelines and blueprints are documented in [TESTING.md](TESTING.md) at the project root.
