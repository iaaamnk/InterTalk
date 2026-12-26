# Trackly — Frigga Cloud MERN Assessment

A full-stack internship application tracker built with MongoDB, Express, React and Node.js. It supports account registration/login, private application records, CRUD operations, status filtering and search.

## Features

- Register and sign in with email and password.
- Passwords are hashed with bcrypt before storage.
- JWT-protected API routes.
- Create, read, update and delete internship applications.
- Statuses: `Applied`, `Interview`, `Offer`, `Rejected`.
- `Offer` and `Rejected` are final statuses and cannot be changed to another status.
- Search by company or role and filter by status.
- Every application query is scoped to the authenticated user's ID.
- Responsive dashboard, status summary cards, validation messages and delete confirmation.
- Helmet security headers, auth rate limiting, request-size limit and centralized API errors.
- Optional **Gemini Follow-up Assistant** to draft follow-up emails, thank-you emails, interview prep questions and next-step checklists for any owned application.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, Axios, Lucide React |
| Backend | Node.js, Express 4 |
| Database | MongoDB, Mongoose |
| Authentication | bcryptjs, JSON Web Tokens |
| Quality | Node test runner, Supertest HTTP/MongoDB integration tests |

## Architecture

```text
Browser (React + Vite :5173)
        |
        | Axios + Bearer JWT
        v
Express API (:5000)
  /api/auth          register, login, current user
  /api/applications  thin routes -> applicationService (CRUD, search, filter, status rule)
  /api/assistant     thin routes -> assistantService (Gemini follow-up drafts)
        |
        | Mongoose
        v
MongoDB
  users
  applications (each document has an owning user ObjectId)
```

### Important security decisions

1. The server hashes passwords using bcrypt with 12 salt rounds. Plain-text passwords are never stored.
2. The server signs JWTs. The frontend sends the token in the `Authorization: Bearer ...` header.
3. All application endpoints use authentication middleware.
4. Reads, edits and deletes include both the application ID and `user: req.user._id` in the database query. A user cannot access another user's record by changing an ID in the URL.
5. The API accepts only the documented application fields; the owner ID is always assigned from the authenticated session, never from the request body.
6. Secrets and database URLs belong in `server/.env`, which is ignored by Git.

## Requirements

- Node.js 18.18+ (Node 20 LTS recommended)
- npm
- MongoDB Community Server running locally, or a MongoDB Atlas connection string

## Setup and run

### 1. Configure MongoDB and the server

```bash
cd server
cp .env.example .env
```

Edit `server/.env` and set:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/frigga_cloud_tracker
JWT_SECRET=use_a_random_secret_at_least_32_characters_long
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
# Optional: enables the Gemini Follow-up Assistant button in the dashboard
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

For MongoDB Atlas, replace `MONGODB_URI` with your Atlas connection string. Keep the URI private.

### 2. Install dependencies

From the project root:

```bash
npm install
npm run install:all
```

### 3. Start the app

Make sure MongoDB is running. From the project root:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API health check: http://localhost:5000/api/health

You can also run the processes separately:

```bash
npm run dev --prefix server
npm run dev --prefix client
```

### 4. Create an account

Open http://localhost:5173/register, create an account, then add a test application. Use made-up company and contact information for assessment demos.

## API reference

All protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/applications` | List own applications; optional `?status=Interview&search=cloud` |
| POST | `/api/applications` | Create application |
| GET | `/api/applications/:id` | Get one owned application |
| PATCH | `/api/applications/:id` | Update an owned application |
| DELETE | `/api/applications/:id` | Delete an owned application |
| GET | `/api/assistant/status` | Check whether `GEMINI_API_KEY` is configured |
| POST | `/api/assistant/follow-up` | Generate a follow-up email, thank-you email, interview prep or next-steps checklist for an owned application |

Example create body:

```json
{
  "company": "Northstar Labs",
  "role": "Software Engineering Intern",
  "status": "Applied",
  "appliedDate": "2026-12-23",
  "jobUrl": "https://example.com/jobs/123",
  "notes": "Applied through the careers page"
}
```

## Tests and build

From the root directory:

```bash
npm test
npm run build
```

The test suite includes:
- Unit tests (`server/tests/status-rules.test.js`, `server/tests/assistant.test.js`) covering status constants, final-status rules, input validation, and Gemini prompt grounding.
- Real HTTP + MongoDB integration tests (`server/tests/api.integration.test.js`) using Supertest against an isolated `frigga_cloud_tracker_test` database (dropped on teardown), covering auth, validation, non-string inputs, owner spoofing, filtering/search, regex escaping, malformed IDs, final-status enforcement, cross-account isolation, and assistant error paths with mocked Gemini responses.

Requires MongoDB running locally (or set `TEST_MONGODB_URI` to a dedicated test database). Before a live submission with Gemini enabled, also run one real request with your own `GEMINI_API_KEY` in `server/.env`.

## Screenshots

### Dashboard (search, filter & sign-out controls)
![Trackly dashboard](docs/screenshots/dashboard.png)

### Gemini Follow-up Assistant (`gemini-3.5-flash-lite`)
![Gemini Follow-up Assistant modal](docs/screenshots/assistant-modal.png)

### Generated follow-up draft
![Generated follow-up email draft](docs/screenshots/assistant-output.png)

## Code0 / AI coding agent usage log

The table below documents 3 actual tasks run with the **Code0** VS Code extension (`frigga.code0`):

| Task | Prompt / request | What I checked | Outcome / changes |
|---|---|---|---|
| Code review (edge cases) | `review server/src/services/applicationService.js for edge cases` | Code0's PR Reviewer flagged that `validateApplicationFields(body = {})` only defaults `undefined`, not `null`, risking a `500` in `createApplication` and `updateApplication`. Verified directly against `applicationService.js`. | Added a `!body \|\| typeof body !== 'object' \|\| Array.isArray(body)` guard returning `400 "Request body must be a JSON object."`, plus unit and integration tests (`npm test`: `11/11` passing). |
| Test generation | `generate an extra test case in server/tests/api.integration.test.js` | Code0 inspected the working tree, `applicationService.js`, and `api.integration.test.js` and ran targeted `node --test` commands. Its edit was `not applied` because the null-body regression tests had already been added. | Confirmed `api.integration.test.js` and `status-rules.test.js` already cover `null` and `[]` on both create and update (HTTP and service calls); kept the existing tests and verified `11/11` pass. |
| Frontend UX & error review | `inspect client/src/pages/Dashboard.jsx for UX/error handling` | Reviewed Code0's findings against `Dashboard.jsx`: (1) search/filter requests can race without cancelling/ignoring stale responses, (2) failed refreshes leave previous rows and counts visible under the error banner, and (3) the top-right profile chip showed a chevron like a dropdown but logged out immediately on click. | Fixed all three: added `AbortController` cancellation for stale search/filter requests, cleared stale rows/counts with a clear error state and `Retry` button on failed loads, and replaced the profile-chip chevron with a clear sign-out icon (`title`/`aria-label`). |

<details>
<summary>Code0 screenshots (3 tasks)</summary>

**1. Edge-case review (`applicationService.js`)**
![Code0 edge-case review](docs/screenshots/code0-review-edge-cases.png)

**2. Integration test check (`api.integration.test.js`)**
![Code0 integration test check](docs/screenshots/code0-generate-test.png)

**3. Dashboard UX & error review (`Dashboard.jsx`)**
![Code0 Dashboard UX review](docs/screenshots/code0-dashboard-ux-review.png)

</details>

## Known limitations

- The Gemini Follow-up Assistant requires a valid `GEMINI_API_KEY` in `server/.env` (and a server restart). Without it, the core tracker works normally and the assistant modal displays a setup notice.
- JWT is stored in browser localStorage for this assessment demo. For a production deployment, consider secure, HTTP-only cookies and a CSRF strategy.
- There is no password reset, email verification, pagination or automated browser end-to-end suite yet.
- The summary counts reflect the currently loaded result set when a search or filter is active.
- Deployment configuration is not included; configure environment variables and CORS origins for your chosen hosting providers.

## Submission checklist

- [ ] Configure a private `.env` locally; never commit it.
- [ ] Test two separate accounts and confirm they cannot see each other's applications.
- [ ] Test all four statuses and confirm Offer/Rejected cannot transition to another status.
- [ ] Test empty company/role, invalid email, short password and invalid job URL.
- [x] Add real screenshots using dummy data.
- [x] Complete the Code0 usage table with your real prompts and checks.
- [ ] Be ready to explain the auth middleware, owner-scoped database queries, status transition rule, API routes and React state flow.
