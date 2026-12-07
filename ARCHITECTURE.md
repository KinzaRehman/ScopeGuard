# ScopeGuard architecture

## Principles

- Separation of concerns: routes only map HTTP to controllers, controllers only validate and shape responses, services hold the logic, models hold the data shape.
- Deterministic where money is involved: the flag engine and simulator are plain code with tests. The language model only writes explanations, never arithmetic.
- Demo-first: the app must work with no database and no API keys, so a judge can open it live. MongoDB and Granite are upgrades, not requirements.
- One contract, one deal in the demo. Anything that would need a second contract was cut on purpose.

## System diagram

```mermaid
flowchart TB
    User["User in the browser<br/>Finance Lead, PM, Legal, Viewer, External"]
    subgraph Client["Client - React + Vite SPA"]
        Pages["Pages<br/>Dashboard, Contract, Invoices, Review, Reports, Simulator"]
        Comp["Components<br/>FlagCard, KpiCard, Header, Layout"]
        Lib["lib<br/>api.js, auth.jsx, demoFallback.js, format.js"]
    end
    subgraph Server["Server - Node + Express, one Render service"]
        App["app.js<br/>CORS, JSON, /api mounts, serves built client"]
        Routes["Routes<br/>one file per resource"]
        Ctrl["Controllers<br/>thin handlers, validate and shape"]
        Mw["Middleware<br/>requireAuth, requireDealAccess, requireMoneyAction"]
        subgraph Svc["Services - pure logic, no HTTP"]
            Flag["flagEngine.js<br/>deterministic flag math"]
            Rep["reportsService.js<br/>forecastService.js"]
            Sim["simulatorService.js<br/>renew, renegotiate, switch"]
            Acc["contractService.js + access.js<br/>tenancy, roles, redaction"]
            Gran["graniteService.js<br/>watsonx Granite, deterministic fallback"]
            Auth["authService.js<br/>bcrypt, JWT, lockout"]
        end
        Store["store.js<br/>in-memory state, KPIs, audit log"]
        Demo["demoData.js<br/>contract, notes, invoices, milestones"]
    end
    Mongo[("MongoDB Atlas<br/>free tier, optional")]
    Wx["watsonx.ai Granite<br/>flag explanations only"]
    User --> Pages
    Pages --> Comp
    Pages --> Lib
    Lib -->|"HTTPS + JWT cookie"| App
    App --> Routes
    Routes --> Mw
    Mw --> Ctrl
    Ctrl --> Flag
    Ctrl --> Rep
    Ctrl --> Sim
    Ctrl --> Acc
    Ctrl --> Gran
    Ctrl --> Auth
    Flag --> Store
    Rep --> Store
    Sim --> Store
    Acc --> Store
    Auth --> Store
    Demo --> Store
    Store -.->|"persisted when connected"| Mongo
    Gran -.->|"only when API key set"| Wx
```

## Folder layout

```
scopeguard-app/
  README.md            project overview, run steps, deploy steps
  ARCHITECTURE.md      this file
  render.yaml          Render free-tier service definition
  .gitignore           node_modules, dist, .env
  client/
    index.html         title, meta, Open Graph, Twitter cards, canonical
    vite.config.js     dev server on 5173, /api proxied to localhost:5000
    public/            robots.txt, sitemap.xml
    src/
      main.jsx         entry point
      App.jsx          router, layout, focus management on route change, AuthProvider, protected routes
      lib/
        api.js         fetch wrapper with credentials, response unwrapping, loadWithFallback, user-aware demo fallback
        auth.jsx       AuthContext: user, login, logout, role helpers
        format.js      USD formatting, redaction-aware amount formatting
        demoFallback.js  exact demo data, used only after sign-in if the API is unreachable
      components/      Layout, Header (role-aware, user bar, sign out), Footer, Seo, KpiCard, FlagCard,
                       FlagComments, ProtectedRoute, Loading, ErrorState, EmptyState
      pages/           Home (/), Dashboard, Contract, Invoices, Review, Reports,
                       Simulator (with Forecasts section, also at /forecasts),
                       SignIn, Privacy, AuditLog
      styles/index.css CSS variables, focus-visible, reduced motion, responsive
  server/
    package.json       start / dev / seed / test
    .env.example       env var names, placeholder values only
    src/
      server.js        listen only
      app.js           Express app: CORS with credentials, JSON, /api mounts, auth + audit mounts, built-client serving
      store.js         in-memory state, KPI computation, review application, orgs/users/deals, audit log, flag comments, lockout
      seed.js          seeds Mongo only when collections are empty
      config/          env.js (defaults: PORT 5000), db.js (demo mode fallback), auth.js (JWT, lockout, password rules)
      routes/          health, auth, audit, contracts, notes, invoices, flags, kpis,
                       simulator, reports, forecasts, explain (one file per resource)
      controllers/     thin handlers, one per resource
      services/
        demoData.js    contract + terms + clause quotes, 6 team notes,
                       5 invoices / 9 lines, milestones, KPI base
        flagEngine.js  pure rule-based flag detection, returns flags + totals
        simulatorService.js  pure renew / renegotiate / switch model
        reportsService.js    pure canned reports (6) + custom views: object rows,
                       filters/sort/group-by, header totals, Viewer/External masking
        forecastService.js   pure multimodal forecasts (4 outputs) from invoice
                       history, contract rules, team notes, performance signals;
                       reuses the simulator, never invents a figure
        graniteService.js    watsonx.ai Granite call with deterministic fallback
        contractService.js   contract + notes access, user-aware (visibility, redaction)
        access.js      tenancy, roles, visibility, redaction, demo orgs/users/deals
        authService.js login, JWT issue/verify, lockout
      models/          Mongoose: Contract, TeamNote, Invoice, Flag,
                       ReviewAction, Milestone, Organization, User, Deal,
                       AuditLog, FlagComment, ReportView, ForecastRun
                       (validation + indexes)
      middleware/      errorHandler ({error:{message}}, no stack in prod),
                       validate, auth (requireAuth, requireRole,
                       requireDealAccess, requireMoneyAction)
      utils/           money.js (round2), csv.js
    tests/             flagEngine.test.js, simulator.test.js, granite.test.js,
                       auth.test.js, reports.test.js, forecasts.test.js
```

## Data flow

1. On startup the server seeds its store from `demoData.js`: the contract, 6 team notes, 5 invoices (9 lines), milestones, KPI base — plus the demo orgs, the shared deal, and the demo users (bcrypt hashes, seeded once).
2. Sign-in (`POST /api/auth/login`) checks the email and password against the seeded users, applies the lockout rule, and issues a JWT (1 hour) in an httpOnly `sg_token` cookie. Every deal endpoint after that runs `requireAuth` (401 without a valid session) and `requireDealAccess` (403 when the caller's org is not a party to the deal).
3. `flagEngine.runFlagEngine` reads the invoice lines, terms, and notes and produces the 3 flags, each with clause quote, invoice line, amounts, and a math string. It also totals billed ($108,200), expected ($92,200), gap ($16,000), and at-risk ($12,400).
4. The client fetches `/api/contract`, `/api/invoices`, `/api/flags`, and `/api/kpis` for the pages, sending the auth cookie with every call. If the API is unreachable after sign-in, pages fall back to the bundled demo data in `lib/demoFallback.js`, filtered for the signed-in user (internal notes hidden, amounts as ranges for Viewer / External), and label it as demo data. A 401 is never masked by fallback data: the user is sent to sign in.
5. A reviewer actions a flag (`POST /api/flags/:id/review`). The route requires a money role (Finance Lead or Org Admin); anyone else gets 403. The store updates the flag status, records a ReviewAction (persisted to MongoDB when connected), writes an audit entry, and recomputes KPIs: still at risk drops, recovered rises. Example: adjusting FLAG-03 moves $11,200 from still at risk to recovered, leaving $1,200 still at risk.
6. The simulator (`POST /api/simulator`) is a pure function of volume, rate, seats, and scenario. It never reads the language model. Results are redacted to ranges for Viewer / External roles.

## Authentication, tenancy, and roles

- **Tenant = Organization.** Every Contract, Invoice, Flag, TeamNote, Milestone, ReviewAction, and AuditLog entry carries an org and a deal. A Deal is shared between exactly two orgs (buyer + seller). A user belongs to one org and one or more teams (Finance, Legal, PM, Operations).
- **Roles, least privilege:** Org Admin (users/teams, all org deals, audit log), Finance Lead (invoices/flags, money actions, exact amounts), PM (scope, milestones, notes, simulator, comments, no money actions), Legal Reviewer (contract/notes/flags, comments, no money actions), Viewer/Auditor (read-only, amounts as ranges), External Counterparty (shared deal only, shared notes/flags only, amounts as ranges, no internal notes even from their own org).
- **Enforcement:** `src/middleware/auth.js` (`requireAuth`, `requireRole`, `requireDealAccess`, `requireMoneyAction`) plus user-aware getters in `contractService.js` and visibility/redaction in `access.js`. The UI hides or disables actions too, but the server is the enforcement point.
- **Auth:** email + password, bcrypt hashes (cost 10, hashed at seed), JWT HS256, 1-hour expiry, httpOnly cookie (`SameSite=Lax`, `Secure` in production), also accepted as a Bearer token. Password rule: 8+ characters, at least one letter and one digit. Five failed sign-ins in 15 minutes lock an account for 15 minutes (429). No passwords or tokens are ever logged. `JWT_SECRET` must be set in production; without it the server logs a warning and uses a demo-only dev secret.

## Privacy

- **Data minimisation:** only contract/invoice fields needed to check a line against a contract. No bank details, no personal data beyond a work email and name.
- **Private vs shared:** TeamNote and FlagComment carry `visibility` (`internal` = own org only, `shared` = both deal parties). Shared notes are the only ones a counterparty sees. The demo notes are assigned: note-3 (Q1 included, resolves FLAG-01) is shared; note-4 is internal to Northside, note-5 internal to Bright.
- **Redaction:** Viewer and External roles get dollar amounts as range buckets (Under $1,000 / $1,000–$5,000 / $5,000–$15,000 / $15,000 or more) on flags (including the math string), invoices, KPIs, simulator results, and Granite explanations. SLA, milestones, and flag counts stay exact.
- **AI data handling:** when Granite is configured, only the single flag's clause quote, invoice line, and math are sent to watsonx.ai, and only to explain that flag. In fallback mode nothing is sent. Client data is never used to train a model.
- **Audit log:** sign-ins (including failures, without saying whether the email exists), contract views, flag reviews, note creation, and comments are logged with actor, org, deal, and time. Org Admins read only their own org's entries (`GET /api/audit-log`).
- **Retention / deletion / export:** on request, per the Privacy page (`/privacy` in the client). Demo data is fictional, with no real PII.
- **Transport and storage:** TLS in production, MongoDB Atlas encryption at rest. Demo mode keeps data in memory only.

## Flag engine rules

Rules run on lines, terms, and notes, not on hard-coded flag IDs, so the same engine works on a second dataset:

- Duplicate one-time fee: a fee marked one-time in the terms, billed more than once.
- Rate above contract: an extra-hours line billed above the contract rate, with the rate-cap clause cited.
- Rate below contract (seller side): extra hours billed below the contract rate, flagged as underbilling.
- Unbilled work (seller side): a work-log item with no matching invoice line.
- Banned fee: a line whose description matches a banned fee in the terms.
- Out-of-scope line: a line for a service not in the SOW scope.
- Price rise above cap: a rate increase above the 3% annual cap.
- Included service billed: a line covered by a team note (for example, Q1 included), resolved as an agreed exception with $0 at risk.

## Reports and forecasts

- **Reports** (`GET /api/reports`, `GET /api/reports/:reportId`, saved views at
  `/api/reports/views`): 6 canned reports from the spec — at risk by flag type
  (3 flags, $16,000 flagged, $12,400 at risk, $3,600 agreed), spend vs contract
  by month ($108,200 vs $92,200), SLA and milestones (94%, 9/10, summary only),
  renewal exposure ($38,000 gap, $30,000 termination, switch $210,000, notice by
  Nov 2, 2026), vendor overbilling pattern (11.5% at risk, 14.8% flagged of
  billed), flag resolution time (counts only — no invented average; the demo
  has no flag creation dates). "Flagged" is the gap (billed minus expected),
  not the raw billed sum. Custom views: one object, up to 5 filters, columns,
  sort, group-by, saved private / org-shared / deal-shared, never across orgs.
  Every report run is audit-logged. Viewer / External see ranges, never exact
  dollars; internal notes never appear in a note report for the other org.
- **Forecasts** (`GET /api/forecasts`, `POST /api/forecasts/run`,
  `GET /api/forecasts/runs`, `GET /api/forecasts/:runId`): 4 outputs — 12-month
  spend with cash impact, at-risk/leakage, SLA/delivery, renewal cost — built
  from the four modes (numeric history, contract rules, team notes, performance
  signals) and the existing simulator, so a forecast and a report on the same
  data can never disagree. A user picks 0–3 areas of concern (none = all five);
  rate creep is the only recurring leakage ($14,400/yr, Low confidence, one
  month of evidence), duplicate billing is $0 recurring with the $11,200
  one-off shown separately, and the $14,400 is never added on top of the
  $218,000 renewal figure. Every output shows its inputs, assumptions, drivers,
  confidence with reason, and what would change it. Runs are stored, so past
  runs can be re-read and compared. Past runs list at `/runs` because
  `GET /api/forecasts` is the 4-output catalogue.
- **Client:** `/reports` page (canned reports + custom view builder) and the
  Forecasts section on the Simulator page (also at `/forecasts`, which scrolls
  to it). Both respect role redaction via the server's ranges.

## Simulator model

- Base annual cost: $180,000. Renewal proposal: $218,000 (gap $38,000). Termination: $30,000 (2 months retainer).
- Variable extra-hours base: $14,400/year, annualised from $6,000 in 5 months. Volume and rate sliders scale only this variable portion.
- Seats: each extra seat is a labelled planning assumption of $1,800/year (12 hrs x $150/hr), not a contract figure. The UI and API both label it as such.
- Renew: $218,000 at baseline. Renegotiate: $180,000, and removes the $14,400/year unchallenged overcharge pattern. Switch: $180,000 + $30,000 termination in year 1 = $210,000.
- Unchallenged FLAG-02 pattern: $1,200/month, $14,400/year.

## Database

- MongoDB Atlas free tier via `MONGODB_URI`. Mongoose models with validation and indexes on `invoiceId`, `flagId`, and `contractId`.
- If `MONGODB_URI` is unset or the connection fails, `config/db.js` logs demo mode and the app serves the seeded in-memory data. Review actions are still applied in memory for the session.
- If MongoDB connects, `seed.js` seeds only when collections are empty, and review actions are persisted as ReviewAction documents and re-applied on startup.

## Granite integration

`graniteService.js` exposes `isGraniteConfigured()` and `explainFlag(flag)`. When `WATSONX_API_KEY`, `WATSONX_URL`, and `WATSONX_PROJECT_ID` are all set, it exchanges the API key for an IAM token and calls `/ml/v1/text/generation` with `ibm/granite-3-8b-instruct`, asking for a short plain-English explanation of the flag. Any failure, and any missing env var, falls back to a deterministic explanation built from the flag's clause, line, and math. The service never throws and never logs a key.

## Deployment

One Render web service (free tier) serves both layers: the build step builds the client into `client/dist`, and the server serves that directory as static files with an SPA fallback for non-API routes, plus the `/api` endpoints. `render.yaml` pins this. The build installs client dev dependencies explicitly (`npm install --include=dev`) because Render's production install would otherwise skip Vite. Free instances sleep when idle, so first load can take up to about 50 seconds.

## Testing

- `server`: `npm test` runs `node --test` over `tests/`, 60 tests, including exact demo totals and the seller-side rules on synthetic inputs, plus `tests/auth.test.js`: unauthenticated 401s, bad password 401, httpOnly cookie + `/me`, JWT tampering 401, tenant isolation (Other Corp 403), role checks (Viewer/PM/Legal/External cannot review, Finance Lead can), exact demo numbers for a privileged role, internal-note privacy across orgs, Viewer redaction, 5-failed-login lockout (429), audit-log access (Admin yes, Finance Lead no), flag-comment visibility, note creation roles, and logout; plus `tests/reports.test.js` (all 6 canned reports on exact demo numbers, custom-view filter/sort/grouping, totals moving after a flag adjustment, Viewer masking, External note isolation, org-view isolation) and `tests/forecasts.test.js` (baseline figures, per-concern leakage, SLA forecast, cash impact, run storage and re-read, concern validation, Viewer masking).
- `client`: `npm run build` must pass; preview serving was smoke-tested with curl.
- Live smoke test: server in demo mode, every API endpoint curled, review action and error cases checked, built client served by the server at `/`, `/signin`, and `/privacy` (200), demo logins exercised for Finance Lead, Viewer, Other Corp, and Org Admin. Reports and forecasts smoke-tested live Nov 21: report 1 totals ($16,000 flagged, $12,400 at risk), report 2 totals ($108,200 / $92,200 / $16,000), forecast run with rate-creep concern ($14,400/yr, Low), Viewer masking (ranges, no exact figures), unauthenticated 401, and the built client at `/reports` (200).

## What was deliberately not built

Multi-contract portfolio, multi-vendor comparison, live QuickBooks or accounting sync, scanned PDFs, contract drafting, production SSO (Google / IBM App ID OIDC), multi-factor authentication, field-level encryption, SOC 2. The seller-side flag types exist in the engine and tests, but the demo dataset contains no seller-side flag, by design, so the $12,400 total stays exact.
