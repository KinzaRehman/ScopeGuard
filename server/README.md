# ScopeGuard server

Server layer for ScopeGuard, a MERN demo app. Fictional deal: Northside Agency (seller) x Bright Retail (buyer), 12-month marketing SOW, $180,000 total, $15,000/month retainer, Jan-Dec 2026. The flag engine checks 5 invoices (9 lines, Jan-May 2026) against the contract terms and 6 team notes and finds 3 flags, $16,000 billed above expected, $12,400 at risk.

## Environment variables

Copy `.env.example` to `.env`. No real secrets are committed.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `PORT` | No | `5000` | Port the server listens on |
| `CLIENT_URL` | No | `http://localhost:5173` | Allowed CORS origin for the client |
| `JWT_SECRET` | Yes in production | (demo-only dev secret) | Secret used to sign JWTs. If unset the server logs a warning and uses a demo-only dev secret. Set a long random value in Render before any real deployment |
| `MONGODB_URI` | No | (unset) | MongoDB Atlas free tier connection string. Leave unset to run in demo mode |
| `WATSONX_API_KEY` | No | (unset) | IBM watsonx.ai API key for Granite explanations |
| `WATSONX_URL` | No | `https://us-south.ml.cloud.ibm.com` | watsonx.ai endpoint |
| `WATSONX_PROJECT_ID` | No | (unset) | watsonx.ai project ID |
| `NODE_ENV` | No | `development` | Set to `production` to hide error details |

## How to run

```bash
npm install
npm run seed   # optional: seeds MongoDB if MONGODB_URI is set, else prints demo totals
npm start      # production start
npm run dev    # watch mode: node --watch src/server.js
npm test       # node --test tests/
```

## Demo mode

If `MONGODB_URI` is unset or the connection fails, the server logs clearly that it is in demo mode and serves the API from in-memory seeded data. The API still works fully in demo mode, including flag reviews and notes. If MongoDB connects, collections are seeded only when empty, review actions are persisted to MongoDB as well as updating in-memory state, and saved review actions are re-applied on startup.

## Authentication and access control

All `/api` endpoints except `GET /api/health` and `POST /api/auth/login` require sign-in. Sessions are JWTs (1 hour) in an httpOnly `sg_token` cookie (`SameSite=Lax`, `Secure` in production), also accepted as a `Bearer` token for API clients.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Body: `{ "email", "password" }`. Sets the `sg_token` cookie, returns the signed-in user (never a password hash). 5 failed sign-ins lock an account for 15 minutes (429) |
| POST | `/api/auth/logout` | Clears the session cookie |
| GET | `/api/auth/me` | The signed-in user, org, role, teams, and deal IDs |
| GET | `/api/audit-log` | Org Admin only, scoped to the admin's own org |

### Tenancy and roles

An Organization is the tenant. A Deal (workspace) is shared between exactly two orgs: Bright Retail (buyer) and Northside Agency (seller) in the demo. A user only sees deals their org is a party to; an org with no deals gets 403, never an empty list. Roles, least privilege:

| Role | Can do |
|---|---|
| Org Admin | Manage users/teams, all org deals, read the org audit log |
| Finance Lead | View invoices/flags, approve/dispute/adjust flags, see exact amounts |
| PM | Scope validation, milestones, notes, simulator, comment on flags; cannot action money |
| Legal Reviewer | View contract/notes/flags, comment; cannot action money |
| Viewer / Auditor | Read-only, dollar amounts shown as ranges |
| External Counterparty | Shared deal workspace only, shared notes/flags only, amounts as ranges, no internal notes |

Enforcement is in middleware (`src/middleware/auth.js`) and in query scoping (`src/services/contractService.js` + `src/services/access.js`), not just in the UI. A direct API call with the wrong role still fails.

### Demo accounts (demo-only)

Every demo account uses the password `Demo1234!`. These are fictional demo credentials, hashed with bcrypt at seed time, listed here and on the sign-in page so a judge can try every role. Never use them for a real account.

| Email | Role | Org |
|---|---|---|
| `admin@bright.demo` | Org Admin | Bright Retail |
| `finance@bright.demo` | Finance Lead | Bright Retail |
| `pm@bright.demo` | Project Manager | Bright Retail |
| `legal@bright.demo` | Legal Reviewer | Bright Retail |
| `viewer@bright.demo` | Viewer / Auditor | Bright Retail |
| `admin@northside.demo` | Org Admin | Northside Agency |
| `finance@northside.demo` | Finance Lead | Northside Agency |
| `pm@northside.demo` | Project Manager | Northside Agency |
| `counterparty@northside.demo` | External Counterparty | Northside Agency |
| `viewer@other.demo` | Viewer / Auditor | Other Corp (no deals — proves tenant isolation) |

### Privacy

Team notes and flag comments carry a visibility: `internal` (own org only) or `shared` (both deal parties). External counterparties see shared items only, never internal ones, even from their own org. Dollar amounts are redacted to ranges for Viewer and External roles on flags, invoices, KPIs, simulator results, and Granite explanations (the flag math string is masked too). The audit log records sign-ins, contract views, flag reviews, note creation, and comments, with actor and time, and never records passwords or tokens. Client data is never used to train a model; when Granite is configured, only the single flag's clause quote, invoice line, and math are sent to watsonx.ai, and in fallback mode nothing is sent. See the Privacy page in the client (`/privacy`) and ARCHITECTURE.md.

### Deliberately not built yet

Production SSO (Google / IBM App ID OIDC), multi-factor authentication, field-level encryption, SOC 2. These are documented next steps, not claims.

## API endpoints

All endpoints are JSON under the `/api` prefix. Errors use the shape `{ "error": { "message": "..." } }` with no stack trace in production. All endpoints below except `/api/health` require sign-in, and all deal endpoints require the caller's org to be a party to the deal.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Status and mode (`demo` or `mongo`) |
| GET | `/api/contract` | Contract, terms table and clause quotes |
| GET | `/api/notes` | Team notes visible to the caller (internal notes only for their own org) |
| POST | `/api/notes` | Add a note. Body: `{ "clause", "text", "visibility": "internal" \| "shared" }`. Author is the signed-in user. Viewers and External get 403 |
| GET | `/api/invoices` | 5 invoices, 9 lines (amounts redacted to ranges for Viewer / External) |
| GET | `/api/flags` | 3 flags from the flag engine |
| GET | `/api/flags/:id` | One flag, e.g. `FLAG-02` |
| GET | `/api/flags/:id/comments` | Comments visible to the caller |
| POST | `/api/flags/:id/comments` | Add a comment. Body: `{ "text", "visibility" }`. External can only post `shared` |
| POST | `/api/flags/:id/review` | Review a flag. Finance Lead / Org Admin only (403 otherwise). Body: `{ "action": "approve" \| "dispute" \| "adjust" \| "agreed-exception", "note"? }`. Returns the updated flag and recomputed KPIs |
| GET | `/api/kpis` | SLA, milestones, spend vs expected, flags found/resolved, total at risk, recovered via adjustment, still at risk |
| POST | `/api/simulator` | Body: `{ "volumePct", "ratePct", "seats", "scenario": "renew" \| "renegotiate" \| "switch" }`. Returns the 12-month cost per scenario, renewal gap $38,000, termination $30,000, unchallenged cost $14,400/yr, and a plain-English explanation |
| GET | `/api/reports` | The 6 canned reports (id, title, object, description) |
| GET | `/api/reports/:reportId` | Run a canned report: rows, group subtotals, header totals, plain-English summary. Amounts masked to ranges for Viewer / External |
| GET | `/api/reports/objects/:object/views` | Saved views for one object, visible to this user and org only |
| POST | `/api/reports/views` | Save a custom view. Body: `{ "name", "object", "scope": "private" \| "org" \| "deal", "filters" (max 5), "columns", "sort", "groupBy" }`. Viewers cannot save org-shared views (403) |
| GET | `/api/reports/views/:viewId` | Run a saved view |
| DELETE | `/api/reports/views/:viewId` | Delete a saved view (owner or Org Admin only) |
| GET | `/api/forecasts` | The 4 forecast outputs, with questions and baseline results |
| POST | `/api/forecasts/run` | Run the forecasts. Body: `{ "concerns" (0–3 of rate-creep, duplicate-billing, sla-miss, renewal-risk, scope-creep), "volumePct", "ratePct", "seats", "scenario" }`. Stores the run and returns it |
| GET | `/api/forecasts/runs` | Past forecast runs for the deal, newest first |
| GET | `/api/forecasts/:runId` | Re-read one past forecast run |
| GET | `/api/explain/:flagId` | Plain-English explanation for a flag. Uses Granite via watsonx.ai when configured, otherwise the deterministic fallback. Returns `source: "granite"` or `"fallback"` |

## Flag engine

`src/services/flagEngine.js` is pure and deterministic. Rules operate on invoice lines, contract terms and team notes, not on hard-coded flag IDs: duplicate one-time fee, rate above contract, rate below contract (seller underbilling), unbilled work, banned fee, out-of-scope line, and price rise above the 3% cap. On the demo data it produces FLAG-01 (premium support, Q1 included, agreed exception, $0 at risk), FLAG-02 (40 extra hours at $180 vs $150, $1,200 overcharge) and FLAG-03 (duplicate campaign setup, $11,200 at risk), for $12,400 total at risk and a $16,000 gap. See `tests/flagEngine.test.js` for the exact assertions, including seller-side rules with synthetic inputs.

## Simulator

`src/services/simulatorService.js` is a pure function. Base $180,000. Renew $218,000. Renegotiate $180,000 (holds rates, removes the $14,400/yr unchallenged overcharge pattern). Switch $180,000 plus the $30,000 termination penalty in year 1, so $210,000. Volume and rate sliders scale the variable extra-hours base of $14,400/yr (annualised from $6,000 in 5 months) multiplicatively, adding only the change above baseline. Each extra seat is a labelled planning assumption of $1,800/yr (12 hrs x $150/hr), not a contract figure.

## Reports and forecasts

`src/services/reportsService.js` is pure: the 6 canned reports and custom views are computed from the same contract, invoices, flags, notes, milestones, and KPIs as the dashboard, so totals always match the rows shown. "Flagged" is the gap (billed minus expected): $16,000, not the raw billed sum. `src/services/forecastService.js` is pure: the 4 forecast outputs reuse `computeSimulator` and the flag/KPI data, with 0–3 areas of concern as inputs. Rate creep is the only recurring leakage ($14,400/yr, Low confidence, one month of evidence); duplicate billing is $0 recurring with the $11,200 one-off shown separately; the $14,400 is never added on top of the $218,000 renewal figure. Every output carries inputs, assumptions, drivers, confidence with reason, and what would change it. See `tests/reports.test.js` and `tests/forecasts.test.js`.

## Structure

```
src/
  server.js        entry point, listen only
  app.js           Express app, CORS with credentials, JSON, static, auth + audit mounts
  store.js         in-memory state (source of truth in demo mode): deal, orgs, users, audit log, flag comments
  seed.js          MongoDB seeding, only when collections are empty (orgs, users, deal, scoped deal data)
  config/          env.js, db.js, auth.js (JWT, lockout, password rules, demo password)
  routes/          contracts, notes, invoices, flags, kpis, simulator, reports, forecasts, health, explain, auth, audit
  controllers/     thin handlers, no business logic
  services/        flagEngine.js, contractService.js (user-aware), simulatorService.js, reportsService.js, forecastService.js, graniteService.js, demoData.js, access.js (tenancy, roles, visibility, redaction), authService.js (login, JWT, lockout)
  models/          Mongoose: Contract, TeamNote, Invoice, Flag, ReviewAction, Milestone, Organization, User, Deal, AuditLog, FlagComment, ReportView, ForecastRun
  middleware/      errorHandler, validate, auth (requireAuth, requireRole, requireDealAccess, requireMoneyAction)
  utils/           money.js, csv.js
tests/             flagEngine, simulator, granite, auth, reports, forecasts (node:test, 60 tests)
```
