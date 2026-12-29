# Final integration report

## Result

Both source applications are present in one repository and run behind a single public Express gateway. The target branch is `merge/unified-app` in `ghoramish-ops/Employee-management`.

- Repository: https://github.com/ghoramish-ops/Employee-management/tree/main
- Pull request: https://github.com/ghoramish-ops/Employee-management/pull/2
- Integration foundation commit (based on App A source): `e559040a09ddbdeca5362ab75760b7098b6897df`
- Latest application/test commit: `253eae112848a5886c97d834dda6fafbf03511dc`
- Final reviewed PR head before merge: `61c7e9cc07f1e66aa29b7b5935ce13e7eea63fa6` (documentation/report correction; application code unchanged)
- Merge commit now on `main`: `41cf7172f1ced347fd1f9ea7a53e0e6bc2335cf7`
- Employee source snapshot: `198869e5623bd87f83321dabefc4bb31013ccfa5`
- Inventory source snapshot: `8ae0ae28e578d15b8af8b54c0bf386c473c4727b`

PR #2 was merged into `main` on 2026-12-29T20:34:52Z using a normal merge commit (no force-push or history rewrite). The PR merge commit is `41cf7172f1ced347fd1f9ea7a53e0e6bc2335cf7`. A documentation-only follow-up commit, `c3c36eae262fbf66d49c0c1d445538230d2ef852`, refreshed this report after the merge; it did not modify application code. The merge commit parents are the previous App A `main` commit `198869e5623bd87f83321dabefc4bb31013ccfa5` and the reviewed feature branch head `61c7e9cc07f1e66aa29b7b5935ce13e7eea63fa6`.

## Layout

```text
repository/
├── apps/
│   ├── employee-management/   # original App A snapshot
│   └── inventory2/            # original App B snapshot
├── gateway/
│   ├── public/index.html      # unified landing page
│   └── server.js              # public reverse proxy
├── data/
│   └── .gitkeep               # database files are runtime data, not committed
├── scripts/                   # service, lint/build/test orchestration
├── tests/                     # gateway integration tests
├── .env.example
├── MIGRATION_NOTES.md
├── URL_AUDIT.md
└── FINAL_REPORT.md
```

Both original source trees were copied byte-for-byte at their requested source commits. No source route handlers, database schemas, business logic, authentication middleware, or frontend code was modified.

## Routing

| Public URL | Destination | Gateway behavior |
|---|---|---|
| `/` | Gateway landing page | Serves unified application selector |
| `/gateway/health` | Both applications' `/api/health` | Aggregates health; forwards Basic credentials only to App A |
| `/employee/*` | Employee-management on loopback | Strips `/employee` and proxies the request |
| `/inventory/*` | inventory2 on loopback | Strips `/inventory` and proxies the request |

The gateway preserves upstream response status and headers, request method, body, and cookies. It rewrites root-relative HTML asset/form links, JavaScript API/static URLs and SPA history paths, CSS asset URLs, redirect locations, and cookie Path attributes. The application route namespaces remain independent; identical route names are never mounted together.

## Authentication model

| Component | Authentication | CSRF |
|---|---|---|
| Gateway | No authentication added | Not applicable |
| App A — employee | Original HTTP Basic authentication, controlled by `ACCESS_USERNAME` and `ACCESS_PASSWORD` | Original double-submit token validation |
| App B — inventory | No authentication, unchanged from source | Original double-submit token validation |

The gateway does not unify identities or add authentication to App B. It scopes App A's original CSRF cookie to `/employee` and App B's original CSRF cookie to `/inventory` without changing cookie names or token validation. This prevents same-origin cookie collisions. App B is intentionally unauthenticated and must be kept behind an appropriate trusted network boundary.

## Ports and databases

| Service | Environment | Default port | Bind |
|---|---|---:|---|
| Gateway | `GATEWAY_PORT` | 8080 | `GATEWAY_HOST` |
| Employee | `EMPLOYEE_PORT` | 3456 | `127.0.0.1` only |
| Inventory | `INVENTORY_PORT` | 3000 | `127.0.0.1` only |

The service runner supplies each original application its own `DB_PATH`:
- App A: `DATA_DIR/employee.db`
- App B: `DATA_DIR/inventory.db`

The gateway checks the canonical resolved database paths at startup and exits if they refer to the same file. The integration tests also launch the gateway with deliberately identical database paths and assert that it fails.

Database isolation/persistence test evidence:
- Created and updated an employee through `/employee/api/employees`; verified the row directly in `employee.db`.
- Created and updated a product through `/inventory/api/products`; verified the row directly in `inventory.db`.
- Asserted that the employee database has no `products` table and the inventory database has no `employees` table.
- Stopped and restarted the inventory process; verified the updated product still existed.
- The test suite uses temporary test databases and removes them after completion; production/local databases remain at the configured `DATA_DIR`.

## Edited and added files

### App source files
- `apps/employee-management/**`: 67 source files copied byte-for-byte from App A's exact commit.
- `apps/inventory2/**`: 48 source files copied byte-for-byte from App B's exact commit.

There are no app source edits. Ports and DB paths are passed by environment from the root service runner; prefixes are handled by the gateway response/request rewrite layer.

### New integration and root files
- `gateway/server.js`
- `gateway/public/index.html`
- `scripts/run-service.js`
- `scripts/check-js.js`
- `scripts/build.js`
- `scripts/run-tests.js`
- `scripts/run-playwright.js`
- `scripts/verify-dev.js`
- `tests/gateway.test.js`
- Root `package.json`
- Root `.env.example`
- Root `.gitignore`
- Root `README.md`
- `MIGRATION_NOTES.md`
- `URL_AUDIT.md`
- `data/.gitkeep`
- Root `.github/workflows/ci.yml`

## Verification evidence

GitHub Actions completed successfully for the final reviewed PR head `61c7e9cc07f1e66aa29b7b5935ce13e7eea63fa6` and again after merge on `main` at `41cf7172f1ced347fd1f9ea7a53e0e6bc2335cf7`.

- Pre-merge push CI: https://github.com/ghoramish-ops/Employee-management/actions/runs/52608040946
- Pre-merge PR CI: https://github.com/ghoramish-ops/Employee-management/actions/runs/52608054610
- **Post-merge `main` CI (Node 22 and Node 24):** https://github.com/ghoramish-ops/Employee-management/actions/runs/52608363742

All three runs completed with `success`. The post-merge run checked out the merge commit on `main` and passed install, lint, build, API/gateway tests, both Playwright suites, and `npm run dev` startup on both runtimes.

| Gate | Node 22 | Node 24 |
|---|---:|---:|
| Dependency install | Pass | Pass |
| Lint / JS syntax | Pass | Pass |
| Build checks | Pass | Pass |
| Employee API smoke suite | 10 passed, 0 failed | 10 passed, 0 failed |
| Inventory API integration suite | 22 passed, 0 failed | 22 passed, 0 failed |
| Gateway integration suite | 5 passed, 0 failed | 5 passed, 0 failed |
| Employee Playwright suite | 4 passed | 4 passed |
| Inventory Playwright suite | 12 passed | 12 passed |
| `npm run dev` service startup | Pass | Pass |

The lint and build steps each checked 36 employee JavaScript files, 18 inventory JavaScript files, and 8 gateway/root JavaScript files on both runtimes.

The gateway suite verifies aggregate health, App A's 401/200 Basic-auth behavior, CSRF rejection without valid tokens, App B's unauthenticated behavior with CSRF retained, employee/product CRUD, distinct dashboard payloads, separate SQLite schemas, data persistence across an app restart, and gateway rejection of identical DB paths.

The latest gateway test additionally asserts frontend HTML asset-prefix rewriting, rewritten SPA navigation paths, and app-prefixed API/CSRF URLs. These checks passed on Node 22 and Node 24 in the final reviewed PR runs linked above.

## Run locally

Requires Node.js 22.13+ and npm.

```bash
cp .env.example .env
# Set ACCESS_PASSWORD to a strong value for App A.
npm install
npm run dev
```

Open:
- `http://localhost:8080/` — landing page
- `http://localhost:8080/employee/dashboard` — employee application
- `http://localhost:8080/inventory/dashboard` — inventory application
- `http://localhost:8080/gateway/health` — aggregated health

Verification commands:

```bash
npm run lint
npm run build
npm test
npm run test:e2e
npm run verify:dev
```

## Git history/provenance note

The App A source commit is the first parent of integration foundation commit `e559040a09ddbdeca5362ab75760b7098b6897df`. The requested App B source snapshot is retained in `apps/inventory2/`, and its exact source SHA is recorded in `MIGRATION_NOTES.md` and the integration commit message. A true cross-repository Git parent link could not be created with the connected GitHub Git API: the create-commit request was rejected with HTTP 422 because the inventory SHA was not an available commit object in App A's repository. The report does not represent that snapshot as a Git-DAG ancestor.

## Operational caution

App B remains intentionally unauthenticated as required. Do not expose the inventory route to an untrusted public audience without an external network boundary or a separately approved authentication change. Only the gateway should be externally reachable; both app listeners are loopback-only.
