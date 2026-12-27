# Academic portfolio with admin dashboard

The website of Rokeya Akter: a public academic portfolio and a private dashboard for editing it.

| | |
|---|---|
| Website | https://rokeya160210.github.io/ |
| Dashboard | https://rokeya160210.github.io/#/admin |
| Built with | React, TypeScript, Vite, Tailwind CSS, React Router (HashRouter), Lucide icons |
| Database, login, files | Supabase |
| Hosting | GitHub Pages, deployed by GitHub Actions |

## Guides

1. [Set up and deploy](docs/SETUP.md): do this once, in order.
2. [Using the dashboard](docs/ADMIN-GUIDE.md): everyday editing. No programming needed.
3. [Testing report](docs/TESTING.md): what was tested, and what still has to be checked on the live site.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22 or newer, and a Supabase project (steps 1 to 4 of the setup guide).

```bash
npm install
cp .env.example .env.local     # then fill in the two Supabase values
npm run dev                    # opens on http://localhost:5173
```

The dashboard is at http://localhost:5173/#/admin. It edits the same database as the live website.

`npm run build` makes the finished website in `dist/`.

## How it works

- **Content lives in Supabase.** Nothing about the person is written in the React code. An edit in the dashboard is on the website at the next page load, without a new deployment.
- **A copy is saved in the page.** Each deployment also writes the published content into `index.html`. Search engines and shared links read it, and visitors see text at once, even if Supabase is down. The page then loads the newest content. GitHub renews the copy every eight hours, so a record you hide can stay in the page's source code until then. To renew it at once, run the workflow by hand.
- **The database enforces the rules.** Row Level Security lets visitors read published records only. Only accounts in the `admin_users` table can change anything. The login screen is a convenience, not the protection.
- **Drafts** of published records wait in `content_drafts`, which visitors cannot read.
- **PDFs and certificates are private files.** A visitor can open one only while a published record uses it, through a link that expires after ten minutes. Photos are public files.

## Folders

```
src/public/      the website
src/admin/       the dashboard (entities.ts describes every form and list)
src/lib/         Supabase connection, types, files
supabase/        setup-all.sql, seed.sql, make-admin.sql, and the same SQL in four parts
scripts/         the build
tests/           the automatic tests
.github/         the deployment
```

To add a field: add a column with a new SQL file in `supabase/migrations`, add it to `src/lib/types.ts` and to the entity in `src/admin/entities.ts`, and show it in `src/public/sections.tsx`.

After changing a file in `supabase/migrations`, run `sh supabase/make-setup.sh`.
