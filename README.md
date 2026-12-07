# ScopeGuard

ScopeGuard: One contract, both sides, no surprises.

A two-sided B2B contract auditor built for the AI Builders Challenge North America (BeMyApp / IBM SkillsBuild, AI for Business track). It holds the signed contract, validates invoices and transactions from both sides against it, lets teams add their own understanding of the contract so nothing is missed, flags out-of-scope line items for human review and action, tracks performance metrics and goals based on the contract, and models what the relationship costs next year.

Solo entry by Kinza Rehman. Target: demo-ready by Sunday Nov 22, 2026. Safe internal deadline Dec 2, 2026, 5pm ET (the challenge site says Dec 10, the official-rules PDF still says Dec 2).

## Demo story (fictional)

Northside Agency sells a 12-month marketing SOW to Bright Retail for $180,000 ($15,000/month retainer, Jan-Dec 2026). Five invoices, nine lines, Jan-May 2026.

- $108,200 billed vs $92,200 expected: a $16,000 gap
- FLAG-01: premium support $3,600, resolved instantly by a team note (Q1 included), $0 at risk
- FLAG-02: 40 extra hours at $180/hr vs the $150 contract rate, $1,200 overcharge to dispute
- FLAG-03: duplicate campaign setup $11,200 to adjust
- Total at risk: $12,400
- KPIs: SLA 94% (47/50, target 95%), milestones 9/10, spend 117% of expected
- Simulator: renewing as proposed costs $218,000 vs $180,000, $38,000 more; termination $30,000; leaving FLAG-02 unchallenged costs $14,400/year

Every flag shows the clause quote, the invoice line, and the exact math. AI reads the documents; plain code does the arithmetic.

## Structure

```
scopeguard-app/
  client/        Vite + React, React Router, pages + components, SEO, accessibility, sign-in + role-aware UI, Reports page and Forecasts section
  server/        Node + Express, layered: routes / controllers / services / models, auth + RBAC + audit log, reports + forecasts
  render.yaml    Render free-tier deploy (single web service, serves API + built client)
  README.md      this file
  ARCHITECTURE.md
  .gitignore
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full layout, data flow, and decisions. See [server/README.md](server/README.md) for the API reference.

## Run locally

Prerequisites: Node 20+, npm. MongoDB is optional.

```bash
# Server (terminal 1, demo mode if no MongoDB)
cd server
npm install
npm test
npm start          # http://localhost:5000, GET /api/health

# Client (terminal 2)
cd client
npm install
npm run dev        # http://localhost:5173, /api proxied to the server
```

Or serve the built client from the server alone:

```bash
cd client && npm install && npm run build
cd ../server && npm install && npm start   # http://localhost:5000 serves the app + API
```

## Sign in (demo accounts)

Every deal page requires sign-in. Open http://localhost:5000 (or :5173 in dev) and sign in with a demo account. All demo accounts use the password `Demo1234!`. They are fictional demo credentials only, hashed with bcrypt at seed time, and must never be used for a real account.

| Email | Role | Org |
|---|---|---|
| `admin@bright.demo` | Org Admin | Bright Retail |
| `finance@bright.demo` | Finance Lead | Bright Retail |
| `pm@bright.demo` | Project Manager | Bright Retail |
| `legal@bright.demo` | Legal Reviewer | Bright Retail |
| `viewer@bright.demo` | Viewer / Auditor (amounts hidden) | Bright Retail |
| `admin@northside.demo` | Org Admin | Northside Agency |
| `finance@northside.demo` | Finance Lead | Northside Agency |
| `pm@northside.demo` | Project Manager | Northside Agency |
| `counterparty@northside.demo` | External Counterparty (shared deal only) | Northside Agency |
| `viewer@other.demo` | Viewer / Auditor (no deals — proves tenant isolation) | Other Corp |

Try `viewer@other.demo` to see an org with no deals get nothing, and `viewer@bright.demo` to see dollar amounts shown as ranges. Only Finance Leads and Org Admins can approve, dispute, or adjust a flag; PMs and Legal Reviewers can comment instead.

## Environment variables

Copy `server/.env.example` to `server/.env` and fill in what you have. No secrets are committed; `.env` is gitignored.

| Variable | Required | Default / notes |
|---|---|---|
| `PORT` | No | `5000` locally; Render sets its own |
| `JWT_SECRET` | Yes in production | (demo-only dev secret) | Secret used to sign JWTs. If unset the server logs a warning and uses a demo-only dev secret. Set a long random value in Render before any real deployment |
| `MONGODB_URI` | No | MongoDB Atlas free tier. If unset or unreachable, the app runs in demo mode on the seeded in-memory data and logs that clearly |
| `CLIENT_URL` | No | `http://localhost:5173` |
| `WATSONX_API_KEY` | No | watsonx.ai API key. If unset, Granite explanations fall back to deterministic plain-English text built from the flag's clause, line, and math. The app never crashes without a key |
| `WATSONX_URL` | No | `https://us-south.ml.cloud.ibm.com` |
| `WATSONX_PROJECT_ID` | No | watsonx.ai project ID |

## API

Base: `/api`. Full reference in [server/README.md](server/README.md). Every endpoint except `GET /api/health` and `POST /api/auth/login` requires sign-in, and every deal endpoint requires the caller's org to be a party to the deal.

| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/health` | Status, mode (`demo` or `mongo`), database |
| POST | `/api/auth/login` | Sign in with email + password; sets an httpOnly JWT cookie |
| POST | `/api/auth/logout` | Clears the session cookie |
| GET | `/api/auth/me` | The signed-in user, org, role, teams, deals |
| GET | `/api/audit-log` | Org Admin only, scoped to their own org |
| GET | `/api/contract` | Contract, terms table, clauses |
| GET / POST | `/api/notes` | Team notes visible to the caller (internal notes only for their own org) |
| GET | `/api/invoices` | 5 invoices, 9 lines (amounts redacted for Viewer / External) |
| GET | `/api/flags` | All flags, with clause quote, line, and math |
| GET | `/api/flags/:id` | One flag |
| GET / POST | `/api/flags/:id/comments` | Flag comments, same internal/shared visibility as notes |
| POST | `/api/flags/:id/review` | Action a flag: `approve`, `dispute`, `adjust`, `agreed-exception`. Finance Lead / Org Admin only. Recomputes KPIs |
| GET | `/api/kpis` | SLA, milestones, spend, flags, at-risk totals |
| GET | `/api/reports` | The 6 canned reports (id, title, object, description) |
| GET | `/api/reports/:reportId` | Run a canned report: rows, group subtotals, header totals, plain-English summary |
| GET / POST / DELETE | `/api/reports/views` | List, save, run, and delete custom views (one object, up to 5 filters, private / org / deal scope) |
| GET | `/api/forecasts` | The 4 forecast outputs, with questions and baseline results |
| POST | `/api/forecasts/run` | Run the forecasts for 0–3 areas of concern; stores the run |
| GET | `/api/forecasts/runs` | Past forecast runs for the deal, newest first |
| GET | `/api/forecasts/:runId` | Re-read one past forecast run |
| POST | `/api/simulator` | Renew / renegotiate / switch, with volume, rate, and seat sliders |
| GET | `/api/explain/:flagId` | Plain-English flag explanation (Granite when configured, deterministic fallback otherwise) |

## Reports and forecasts

**Reports** (`/reports`): the 6 canned reports — at risk by flag type, spend vs contract by month, SLA and milestones, renewal exposure, vendor overbilling pattern, flag resolution time — plus a custom view builder (one object, one filter, save private / org-shared / deal-shared). Every report shows impact columns and header totals that are sums of the rows shown. **Forecasts** (on the Simulator page, also at `/forecasts`): 4 outputs — 12-month spend with cash impact, at-risk/leakage, SLA/delivery, renewal cost — built from invoice history, contract rules, team notes, and performance signals, reusing the simulator. Pick 0–3 areas of concern (none = all five); runs are stored so you can compare before/after disputing a flag. Rate creep is the only recurring leakage ($14,400/yr, Low confidence, one month of evidence); duplicate billing is $0 recurring with the $11,200 one-off shown separately. Scheduled email reports and PDF export are cut for Sunday and noted as next steps.

## Deploy to Render (free tier)

1. Push this folder to a GitHub repo.
2. In Render, create a Web Service from the repo. `render.yaml` already describes it: build installs the client (with dev dependencies, so Vite is available) and builds it, then installs the server; start runs `node server/src/server.js`.
3. Set env vars in Render (never in git): `JWT_SECRET` (a long random value), `MONGODB_URI` from a free MongoDB Atlas cluster, plus `WATSONX_API_KEY`, `WATSONX_URL`, `WATSONX_PROJECT_ID` if you have them. Without them the app still works in demo mode with Granite fallback.
4. Free Render instances sleep when idle, so the first load can take up to about 50 seconds.

## IBM technology

- **IBM Bob:** I completed the required 15-minute IBM SkillsBuild course on Bob on Nov 20, 2026. Bob was not used to build ScopeGuard, and there is no live Bob integration inside the app.
- **watsonx.ai Granite** (`ibm/granite-3-8b-instruct`) explains flags in plain English when credentials are set; see `server/src/services/graniteService.js`. Without credentials it falls back deterministically. The Granite call path is implemented but was never run live in this workspace (no credentials were available), so the live demo always uses the deterministic fallback. The flag math itself is always plain code, never generated text, so the same files always give the same answer.
- **RAG, in the demo's sense:** every flag cites the contract clause it came from, with the exact quote, so the reasoning is traceable to the source text.

## Sign-in, access control, and privacy

An Organization is the tenant. A Deal is shared between exactly two orgs (Bright Retail and Northside Agency in the demo). A user only sees deals their org is a party to. Roles are least privilege: Org Admin, Finance Lead (the only roles that can approve/dispute/adjust a flag), PM and Legal Reviewer (comment, never action money), Viewer/Auditor (read-only, dollar amounts as ranges), External Counterparty (shared deal only, shared notes only, amounts as ranges). Enforcement is in server middleware and query scoping, not just in the UI. Sign-in is email + password (bcrypt hashes, JWT in an httpOnly cookie, 1-hour expiry, 5 failed sign-ins lock an account for 15 minutes). Team notes and flag comments are `internal` (own org only) or `shared` (both parties); internal notes never leak across orgs, even via the API. The audit log records sign-ins, contract views, and flag actions for Org Admins to read. See the Privacy page in the app (`/privacy`), [ARCHITECTURE.md](ARCHITECTURE.md), and [server/README.md](server/README.md).

Deliberately not built yet: production SSO (Google / IBM App ID OIDC), multi-factor authentication, field-level encryption, SOC 2. Do not upload real contracts or real personal data to the demo.

## Accessibility and SEO

Skip-to-content link, semantic landmarks, one h1 per page, focus management on route change, focus-visible styles, keyboard-accessible review actions, aria-live announcements for flag updates, text labels (never colour alone) for flag status, reduced-motion support, responsive layout. Per-page titles and meta descriptions, Open Graph and Twitter cards, canonical URL, `robots.txt`, `sitemap.xml`.

## What is cut (per the locked spec)

Multi-contract portfolio, multi-vendor comparison, live QuickBooks or accounting sync, scanned PDFs, drafting new contracts. The seller-side flag types (unbilled work, rate below contract) are implemented and tested in the flag engine, but the demo dataset has no seller-side flag, so they are available for a second demo set.

## Quality gates run

- Server: `npm test`, 60 tests passed, 0 failed (20 original + 14 auth/RBAC/privacy tests + 26 reports/forecasts tests), including exact assertions for $108,200 / $92,200 / $16,000 / $12,400 and simulator renew $218,000, renegotiate $180,000, switch $210,000, plus tenant isolation, role checks, JWT tampering, lockout, internal-note privacy, all 6 canned reports, custom views, per-concern forecasts, and Viewer masking.
- Client: `npm run build` passed.
- Live smoke test (demo mode, no database, no keys): unauthenticated `/api/flags` 401, demo login sets an httpOnly cookie, Finance Lead sees exact amounts and can dispute FLAG-02, Viewer sees amounts as ranges and gets 403 on a review action, Other Corp gets 403 on the contract, Org Admin reads the audit log, built client serves `/`, `/signin`, and `/privacy` (200). Reports and forecasts smoke-tested live Nov 21: report totals ($16,000 flagged, $12,400 at risk; $108,200 / $92,200 / $16,000 by month), forecast run with rate-creep concern ($14,400/yr, Low), Viewer masking (ranges, no exact figures), unauthenticated `/api/reports` 401, built client at `/reports` (200).
- MongoDB persistence and the live Granite call path are implemented but were not exercised live (no credentials were available in this workspace); both fall back safely.
