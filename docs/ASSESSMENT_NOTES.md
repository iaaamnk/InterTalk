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
Write down your actual prompt, the files changed, what you inspected and how you verified the result. This project README intentionally does not fabricate a Code0 usage history.
