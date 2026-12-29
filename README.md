# Horalo Unified Workspace

One public gateway fronts two separate applications. Their business logic, schemas, databases, and authentication models remain independent.

## Architecture

```text
                        Browser / public traffic
                                  |
                           :8080 Gateway
                      /employee/*   /inventory/*
                           |               |
                     strip prefix     strip prefix
                           |               |
                  127.0.0.1:3456   127.0.0.1:3000
                 Employee app A    Inventory app B
                           |               |
                    /data/employee.db /data/inventory.db
```

- `/employee/*` is forwarded to Employee-management with the prefix removed.
- `/inventory/*` is forwarded to inventory2 with the prefix removed.
- `/` is the unified landing page.
- `/gateway/health` probes both `/api/health` endpoints and reports each result.
- Browser-facing asset/API paths and CSRF cookie paths are rewritten at the gateway; application source and business handlers remain unmodified.

## Authentication model

| Surface | Authentication | CSRF |
|---|---|---|
| Gateway / landing / `/gateway/health` | None added by gateway | Not applicable |
| Employee app A (`/employee/*`) | Original HTTP Basic behavior, configured by `ACCESS_USERNAME` / `ACCESS_PASSWORD` | Original double-submit CSRF behavior |
| Inventory app B (`/inventory/*`) | None (unchanged from source app) | Original double-submit CSRF behavior |

The gateway does not add authentication or unify identities. In production, configure a strong employee password and HTTPS. Inventory remains intentionally unauthenticated because that behavior was explicitly retained; do not expose inventory data beyond a network boundary you trust.

## Ports and data

| Component | Listener | Bind |
|---|---:|---|
| Gateway | `GATEWAY_PORT` (default 8080) | `GATEWAY_HOST` |
| Employee | `EMPLOYEE_PORT` (default 3456) | `127.0.0.1` only |
| Inventory | `INVENTORY_PORT` (default 3000) | `127.0.0.1` only |

The apps receive separate `DB_PATH` values from the service runner:
- Employee: `DATA_DIR/employee.db`
- Inventory: `DATA_DIR/inventory.db`

The gateway hard-fails startup if the resolved database paths are the same.

## Run locally

Requires Node.js 22.13+ and npm.

```bash
cp .env.example .env
npm install
npm run dev
```

Open:
- `http://localhost:8080/` — landing page
- `http://localhost:8080/employee/dashboard` — employee workspace (Basic auth when configured)
- `http://localhost:8080/inventory/dashboard` — inventory workspace
- `http://localhost:8080/gateway/health` — aggregate service health

Only the gateway is publicly exposed. Both app listeners are loopback-only.

## Verify

```bash
npm install
npm run lint
npm run build
npm test
npm run test:e2e
```

The root scripts fan out to each module with `concurrently`. The original app-specific test suites are preserved; the gateway suite additionally tests auth, CSRF, CRUD, persistence, database separation, routing, and health aggregation.

## Source commits

- Employee-management: `198869e5623bd87f83321dabefc4bb31013ccfa5`
- inventory2: `8ae0ae28e578d15b8af8b54c0bf386c473c4727b`
