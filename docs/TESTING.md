# Testing report

27 December 2026. Tested with Google Chrome against a complete Supabase running locally (database, login, storage and email), using the same SQL files as in the setup guide.

| Test | Result |
|---|---|
| `npm run test:security`: security rules, storage rules, contact form limits | 246 of 246 passed |
| `npm run test:e2e`: the dashboard and website used like a person would | 88 of 88 passed |
| `npm run test:screens`: 8 screen widths, accessibility, script errors | 58 of 58 passed |
| TypeScript check, `npm audit` | No errors, no known vulnerabilities |

## What was covered

- **Login:** wrong password, account without rights, session after refresh, sign out, password reset by email opened in another browser, used reset link refused.
- **Create, read, edit, delete:** every list in the dashboard. After each change a separate signed-out visitor loaded the website, which was **not** rebuilt or deployed again. Drafts, preview, hide, publish and discard were tested the same way.
- **Security:** visitors and a second signed-in account tried to read hidden records and to create, edit and delete in every table. All attempts failed. That account also had `role: admin` in its user_metadata, which gave it nothing.
- **Files:** upload, replace, open, download, delete, fake PDF refused, too large file refused, files of hidden records not reachable.
- **Routing:** refresh on a section and on a dashboard page, at the root address and inside a repository folder.
- **Screens:** 360, 390, 430, 768, 1024, 1366, 1440 and 1920 pixels. No sideways scrolling on the website or on 23 dashboard pages.
- **Accessibility:** automatic WCAG 2.1 AA checks (axe) on the website and every dashboard page.

## What was not tested

- **The live website.** The Supabase project, the GitHub Actions run and the public address need your accounts.
- **Real phones, Safari and Firefox.** Phone sizes were tested in Chrome only.
- **Email from the hosted Supabase.** Password reset was tested with local mail.

## Live check, about five minutes

1. Open the website on your phone and in a private window on a computer.
2. Log in at `#/admin`. Refresh. You stay logged in.
3. Upload the CV, then download it from the website in the private window.
4. Add a test publication, see it in the private window, then delete it.
5. Send yourself a message through the contact form and find it under Messages.
6. Sign out, choose **Forgot password?**, and follow the email.

## Running the tests again

They create and delete data, so they refuse to run against anything but a local Supabase. You need Docker, `psql` and Google Chrome.

```bash
npx supabase start        # shows the keys. Load supabase/seed.sql if it did not
# in supabase/config: turn sign-ups off, site_url http://localhost:4173/, redirect http://localhost:4173/**, and raise the email limit
export TEST_PUBLISHABLE_KEY=...  TEST_SECRET_KEY=...
npm run build             # with .env.local pointing to the local Supabase
npm run test:security && npm run test:e2e && npm run test:screens
```
