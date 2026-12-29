# URL audit

## Public routes

| Browser URL | Upstream path | Destination |
|---|---|---|
| `/` | `/` | Gateway landing page |
| `/gateway/health` | `/api/health` on both upstreams | Gateway aggregate |
| `/employee/*` | `/*` (prefix stripped) | Employee app on loopback |
| `/inventory/*` | `/*` (prefix stripped) | Inventory app on loopback |

## Gateway response rewrites
The gateway applies prefix rewriting to text/html, JavaScript, and CSS responses so the existing root-relative asset and API URLs continue to resolve under the public app prefix. It rewrites the SPA history push/pop paths, script API/asset literals, HTML href/src/action attributes, and CSS url()/@import references. Redirect Location headers and Set-Cookie Path attributes are also scoped to the app prefix.

## Collision isolation
The applications' overlapping `/api/health`, `/api/dashboard`, `/api/settings`, `/api/notifications`, and `/api/bookmarks` routes are not merged. They remain accessible only through their owning prefix (`/employee/api/*` or `/inventory/api/*`) and are independently proxied after stripping the prefix.

## CSRF
Both apps retain their source cookie names and double-submit validation. Gateway rewrites A's cookie path to `/employee` and B's cookie path to `/inventory`, avoiding duplicate same-name cookies while preserving their CSRF token values and request headers.
