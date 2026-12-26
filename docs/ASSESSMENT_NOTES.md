# Assessment walkthrough notes

## Suggested demo flow
1. Register a fresh demo account.
2. Add two or three sample applications with different statuses.
3. Search by company and role.
4. Filter to Interview and Applied.
5. Edit a record and show that the owner remains server-controlled.
6. Attempt to change an Offer or Rejected record to another status; the API should reject it.
7. Sign out, create a second account and verify that the first account's records are not visible.

## Explain these implementation points
- `requireAuth` verifies the JWT and loads the user.
- The application router applies `requireAuth` to every route.
- Mongo queries include `user: req.user._id` for record-level authorization.
- Passwords are hashed with bcrypt and compared during login.
- The frontend Axios interceptor attaches the JWT to API requests.
- The edit route validates status changes on the server, not only in the UI.

## Code0 activity log
Recorded in `README.md` under **Code0 / AI coding agent usage log**:
1. `review server/src/services/applicationService.js for edge cases` — caught `null`/non-object request body bug; fixed with an explicit object guard returning `400` and verified `11/11` tests pass.
2. `generate an extra test case in server/tests/api.integration.test.js` — Code0 detected the null-body regression tests were already present in the working tree (edit not applied); confirmed existing coverage passes.
3. `inspect client/src/pages/Dashboard.jsx for UX/error handling` — surfaced three UX items (search/filter race condition, stale results on load error, profile chip chevron logging out immediately). Fixed all three: `AbortController` cancels stale search/filter requests, failed loads clear stale rows/counts and show a `Retry` button, and the profile chip uses a clear sign-out icon (`title`/`aria-label`).
