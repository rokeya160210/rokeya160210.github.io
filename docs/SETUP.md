# Set up and deploy

Do these steps once, in this order. You need a GitHub account that owns `rokeya160210/rokeya160210.github.io` and an email address. Supabase and GitHub sometimes rename menu items, so look for the closest match if a name differs.

## 1. Create the Supabase project

1. Go to https://supabase.com, sign in, and choose **New project**.
2. Name it, for example `portfolio`. Let it generate a database password and keep that somewhere safe. Pick a region near Bangladesh, such as Singapore or Mumbai.
3. Wait until the project is ready.

## 2. Create the tables, security rules and storage

1. Open **SQL Editor** and start a new query.
2. Copy everything from `supabase/setup-all.sql`, paste it, and press **Run**. It should finish without an error. If Supabase warns about a destructive operation, that is expected in a new, empty project.
3. Start another new query, paste everything from `supabase/seed.sql`, and press **Run**. This loads the CV content. Run it **once only**.

This also creates the six storage buckets with their size and type limits. There is nothing to set up under Storage.

## 3. Create your administrator account

1. Open **Authentication > Users > Add user > Create new user**. Enter your email and a strong password of at least 12 characters, and tick **Auto Confirm User**.
2. In the SQL Editor, open `supabase/make-admin.sql`, replace `YOUR-EMAIL-HERE` with the same email, and run it. The result must show one row with your email.

## 4. Lock the login

1. Open **Authentication > Sign In / Providers** and switch **Allow new users to sign up** off. Even with it on, a new account could not change anything, but nobody needs to register.
2. In the Email provider settings, set the minimum password length to 12.
3. Open **Authentication > URL Configuration**.
   - Site URL: `https://rokeya160210.github.io/`
   - Redirect URLs, add both: `https://rokeya160210.github.io/**` and `http://localhost:5173/**`

   Without this, the password reset email leads to the wrong place.

## 5. Copy the two public values

From **Settings > API Keys** (or the **Connect** button), copy:

- the **Project URL**, like `https://abcdefgh.supabase.co`
- the **Publishable key**, which starts with `sb_publishable_` (the older `anon` key also works)

These two are safe to be public. **Never use the secret key or `service_role` key** in GitHub or in this project. The build stops if you do.

## 6. Prepare GitHub

In the repository `rokeya160210/rokeya160210.github.io` on GitHub:

1. **Settings > Secrets and variables > Actions > Variables tab > New repository variable.** Add:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = the Publishable key
2. **Settings > Pages > Build and deployment > Source:** choose **GitHub Actions**. The current website stays online until the first new deployment.

## 7. Back up the old website and upload the new one

Unzip the project you received into a folder named `new-portfolio`. Then, in a terminal in the folder that contains it:

```bash
git clone https://github.com/rokeya160210/rokeya160210.github.io.git old
cd old

# keep the old website safe in its own branch
git checkout -b old-site
git push origin old-site
git checkout main

# replace the files with the new project
git rm -rq .
cp -R ../new-portfolio/. .
git add -A
git status
git commit -m "New portfolio with admin dashboard"
git push origin main
```

On Windows, use the **Git Bash** program that comes with [Git](https://git-scm.com/downloads). If the main branch has another name, such as `master`, rename it to `main` in **Settings > General** first. `git status` must not list `.env.local` or `node_modules`.

## 8. Watch the deployment

Open the **Actions** tab. **Deploy website** turns green after a minute or two. Then open https://rokeya160210.github.io/ and refresh.

## 9. Finish in the dashboard

1. Open https://rokeya160210.github.io/#/admin and log in.
2. Open **CV** and upload the CV. The Download CV button then appears on the website.
3. The overview lists what is still missing.
4. Do the short live check in [TESTING.md](TESTING.md).

## If something goes wrong

| What you see | What to do |
|---|---|
| Actions: "VITE_SUPABASE_URL ... are not set" | Step 6.1. They must be under **Variables**, not Secrets. |
| Actions: "the database answered 404" | Step 2 has not been run, or the URL belongs to another project. |
| Actions: "could not be reached", or the dashboard says the project may be paused | Open the project in Supabase and choose **Resume project**. |
| "No access" after logging in | Step 3.2. Check that the email matches. |
| The website still looks old | Check that Pages > Source is **GitHub Actions**, that the last run is green, and refresh with Ctrl+F5. |
| The reset email does not arrive | Check spam. Supabase's built-in mail is limited to a few messages an hour and to members of your Supabase project. To send from your own address, set up SMTP under Authentication > Emails. |

**Going back to the old website:** in Settings > Pages, set Source to **Deploy from a branch** and choose the branch `old-site`.

## Good to know about the free plan

Supabase pauses free projects after about a week with very little activity, and emails you first. The website keeps showing its saved copy, but the dashboard and the contact form stop until you choose **Resume project**. The workflow reads the database every eight hours, which helps to keep it active but is not a guarantee. GitHub switches scheduled workflows off after 60 days without a change to a public repository. If that happens, GitHub shows a button in the Actions tab to switch it on again.
