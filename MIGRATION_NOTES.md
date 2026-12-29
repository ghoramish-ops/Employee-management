# Migration notes

## Source snapshots
- Employee-management was imported from `ghoramish-ops/Employee-management` commit `198869e5623bd87f83321dabefc4bb31013ccfa5`.
- Inventory was imported from `ghoramish-ops/inventory2` commit `8ae0ae28e578d15b8af8b54c0bf386c473c4727b`.

The two original directory trees are retained under `apps/employee-management` and `apps/inventory2`. The exact source commit identifiers are also recorded in the integration commit message and this file. GitHub's repository-level Git object API does not provide a cross-repository history graft operation; therefore, the imported inventory snapshot is identified by its original source SHA and not represented as a fabricated ancestor commit.

## App edits
No employee or inventory business-logic, route-handler, database-schema, authentication, or frontend source files were edited. The application entrypoints receive their `PORT` and `DB_PATH` from `scripts/run-service.js`; both are forced to loopback interfaces.

## Integration layer
- Added an Express gateway at `gateway/server.js`.
- Gateway strips `/employee` and `/inventory` before proxying to the respective app, and rewrites browser-facing root URLs and CSRF cookie paths in responses.
- Both CSRF tokens keep their original names and validation. Cookie paths are scoped by the gateway to prevent same-name cookies crossing app boundaries.
- Added root orchestration, build/lint/test fan-out, and independent service processes.
- Employee and inventory databases are separate files under `DATA_DIR`; gateway startup rejects identical resolved file paths.
