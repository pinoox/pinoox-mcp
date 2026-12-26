---
name: pinoox-testing
description: Automated testing, diagnostics, and quality assurance in Pinoox 3.x: Pest feature/unit/HTTP/console/database tests, DevDB zero-config databases, event_fake(), pinx doctor, Pinx Inspector, and pinoox-mcp compliance auditing.
---

# Pinoox Testing, DevDB & Diagnostics Skill

Use this skill whenever writing tests, verifying new features, diagnosing broken apps, or preparing a Pinoox release.

## 1. Running Tests (Pest)

- **Single-App**: `pinx test` (or `pinx test --unit`, `pinx test --feature`)
- **Platform**: `php pinoox test {package}` (or `php pinoox test platform`, `php pinoox test all`)
- **Workspace**: `pinx ws:run test` (executes tests across all apps in topological `depends` order)

Scaffold tests via CLI:
- `pinx make test Feature/OrderApiTest` / `php pinoox test:create Feature/OrderApiTest {package}`

## 2. Writing Idiomatic Pinoox Tests

- **HTTP / API tests**: verify HTTP status, Pinoox `ApiResponse` envelope (`success`, `data`, `error.code`), validation errors (422), unauthenticated (401) vs forbidden (403) flows, and real database state mutations.
- **Events**: always isolate side effects with `event_fake(EventClass::class)`, assert with `Event::assertDispatched(...)` / `Event::assertDispatchedOnce(...)`, and **ALWAYS call `Event::dontFake()`** at the end of the test.
- **No Fake/Mock Production Data**: never hardcode mock arrays or static entity lookup maps in controllers or themes — use real Eloquent models, migrations, seeders, and DevDB.

## 3. DevDB (Zero-Config Local & Test Database)

- Set `DB_CONNECTION=devdb` in `.env` (uses SQLite when `pdo_sqlite` is available, or zero-dependency JSON fallback via `pinoox/devdb`).
- Inspect with `pinx devdb:status --json`, `pinx devdb:inspect <table> --json`, `pinx migrate --devdb`.

## 4. Diagnostics & Pre-Release Verification Gate

Before finishing any significant change or releasing a `.pinx` package, run this checklist:

1. **Static Pinoox-First Audit**: `audit_pinoox_code` (or `npx -y @pinooxhq/mcp audit --fail-on error`) -> 0 errors.
2. **Project Health Check**: `pinx doctor --json` / `php pinoox doctor {pkg} --json` (validates PHP, layout, `.env`, DB, frontend, dependencies, circular cycles, `auth.client.endpoints`).
3. **Route Integrity**: `pinx routes --validate --json`.
4. **Automated Test Suite**: `pinx test` / `php pinoox test {pkg}` -> 100% green.
5. **Local Visual Inspection**: `http://127.0.0.1:8000/~inspector` (when `pinoox/pinx-inspector` is installed in `require-dev`).
