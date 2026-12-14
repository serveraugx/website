# SUZA Website and CMS

The new website of **The State University of Zanzibar (SUZA)**, with its own content management system (CMS).

- **Public website** in English and Kiswahili, at `/en/…` and `/sw/…`. Its layout follows the TU Dortmund University website, with SUZA's own logo, colors and content.
- **CMS** for staff at `/admin`, with logins and roles: pages with a block editor, news and announcements, events, schools, people, programmes, media, menus, settings and users.
- **Content** was imported from the old WordPress website (https://suza.ac.tz), and old links redirect to the new pages.

| Part | Technology |
|---|---|
| Framework | Next.js 14 (App Router), React 18, TypeScript |
| Styling | Tailwind CSS, self-hosted Inter font |
| Database | MySQL 8 or MariaDB 10.6+, accessed through Prisma 5 |
| Rich text editor | TipTap |
| Images | Sharp (resizing uploads), `next/image` |
| Login | Signed session cookie (`jose`), bcrypt password hashes |

---

## Contents

1. [Requirements](#requirements)
2. [First-time setup (local computer)](#first-time-setup-local-computer)
3. [Database settings: local and production](#database-settings-local-and-production)
4. [Database migrations](#database-migrations)
5. [Admin, seed and import commands](#admin-seed-and-import-commands)
6. [Running in production](#running-in-production)
7. [Deploying on Render](#deploying-on-render)
8. [Project structure: what each folder is for](#project-structure-what-each-folder-is-for)
8. [Web addresses (routes)](#web-addresses-routes)
9. [How the content works](#how-the-content-works)
10. [Staff roles and permissions](#staff-roles-and-permissions)
11. [All npm scripts](#all-npm-scripts)
12. [Checks before deploying](#checks-before-deploying)
13. [Troubleshooting](#troubleshooting)

---

## Requirements

- **Node.js 20 or newer.** Check with `node -v`.
- **MySQL 8+ or MariaDB 10.6+.** Check with `mysql --version`.
- About 1 GB of free disk space. The imported photos and PDFs in `public/uploads/legacy` are about 350 MB.

---

## First-time setup (local computer)

Run every command from the project folder.

### 0. Install the packages

```bash
npm install
```

Some packages need to run an install step: Prisma downloads its database engine, and Sharp installs its image library. These are already approved in the `allowScripts` field of `package.json`. If npm warns that install scripts were blocked, approve them and rebuild:

```bash
npm install-scripts approve @prisma/client @prisma/engines prisma sharp esbuild
npm rebuild
```

### 1. Create the database

Start the database server, for example `sudo systemctl start mariadb`. Then open the MySQL console as an administrator (`sudo mysql`, or `mysql -u root -p`) and run:

```sql
CREATE DATABASE suza_cms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'suza'@'localhost' IDENTIFIED BY 'change-this-password';
GRANT ALL ON suza_cms.* TO 'suza'@'localhost';
-- Only on a development computer: lets "prisma migrate dev" create its temporary check database.
GRANT CREATE, DROP, ALTER, REFERENCES, INDEX ON *.* TO 'suza'@'localhost';
FLUSH PRIVILEGES;
```

`utf8mb4` is required so that Kiswahili text and other special characters are stored correctly.

### 2. Create your `.env` file

```bash
cp .env.example .env
```

Then open `.env` and set at least:

```bash
DATABASE_URL="mysql://suza:change-this-password@localhost:3306/suza_cms"
AUTH_SECRET="…output of: openssl rand -base64 48…"
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Every setting is described in [Database settings](#database-settings-local-and-production) below.

### 3. Create the tables (first migration)

```bash
npx prisma migrate deploy
```

This creates all tables from the migration files in `prisma/migrations/`. The Prisma client, which is the code the app uses to talk to the database, is generated during `npm install`. If the app later says the Prisma client is missing or out of date, run `npx prisma generate`.

### 4. Load the basic structure (seed)

```bash
npm run db:seed
```

This creates the site settings (name, logo, contact details), the menus, the schools, institutes, centres and directorates, the section pages and the homepage blocks.

### 5. Import the content of the old website (optional, takes a long time)

```bash
npm run import:legacy
```

This copies about 290 news posts and announcements, about 90 pages, people, events and the photos and PDFs from https://suza.ac.tz. Expect it to take a long time (roughly 10–30 minutes, depending on the connection) and to download several hundred MB. Very large photos are compressed. Skip this step if you'll copy an existing database instead (see [Moving the data to the production server](#moving-the-data-to-the-production-server)).

### 6. Create your admin account

```bash
npm run admin:create -- you@suza.ac.tz "Your Name" "YourStrongPassword1"
```

The password must be at least 10 characters.

### 7. Start the website

```bash
npm run dev
```

- Website: http://localhost:3000. It forwards to http://localhost:3000/en.
- CMS: http://localhost:3000/admin/login

---

## Database settings: local and production

All settings are **environment variables**. The application and the Prisma commands read them from a file called **`.env` in the project folder**. You can also set them as real environment variables on the server; those take priority over `.env`.

| Variable | Required | What it is | Local example | Production example |
|---|---|---|---|---|
| `DATABASE_URL` | yes | Database connection: `mysql://USER:PASSWORD@HOST:PORT/DATABASE` | `mysql://suza:devpass@localhost:3306/suza_cms` | `mysql://suza:LONG-RANDOM@db-host:3306/suza_cms` |
| `AUTH_SECRET` | yes | Signs staff login sessions. At least 32 characters. | any long random text | **new** value from `openssl rand -base64 48` |
| `NEXT_PUBLIC_APP_URL` | yes | Public address of the site, used in page metadata | `http://localhost:3000` | `https://www.suza.ac.tz` |
| `UPLOAD_DIR` | no | Folder for files uploaded in the CMS. Default: `./storage/uploads` | leave empty | e.g. `/var/lib/suza-website/uploads` |
| `NEXT_DIST_DIR` | no | Build output folder. Default: `.next`. Only for test builds. | — | — |

### Local or production: which file?

- **Local computer:** use `.env` in the project folder.
- **Production server:** use a **separate `.env` on the server**, with the production values. Or set the variables in the service that starts the site (systemd, PM2, Docker); see [Running in production](#running-in-production).
- **Never** commit `.env` to git; it is already in `.gitignore`. Only `.env.example`, which has no real secrets, goes into git.

Next.js also reads `.env.production` during `next build` and `next start`, but the **Prisma commands only read `.env`**. To avoid confusion, keep one `.env` per machine.

### Password rules for production

- Use a **separate database user** for the website, never `root`. Give it rights to the SUZA database only: `GRANT ALL ON suza_cms.* …`. It doesn't need the `CREATE, DROP ON *.*` rights from the development setup.
- Use **long random passwords** and a **new `AUTH_SECRET`**; don't reuse the development values.
- If the database password contains `@`, `#`, `/`, `:` or `%`, write it URL-encoded in `DATABASE_URL`. For example, `p@ss#1` becomes `p%40ss%231`.

---

## Database migrations

The database structure is defined in **`prisma/schema.prisma`**. Every change to it is saved as a migration (an SQL file) in **`prisma/migrations/`**, and those files belong in git.

### First time on a new database (local or production)

```bash
npx prisma migrate deploy     # or: npm run db:deploy
```

This runs all migrations that haven't run yet, in order. It **never deletes data**.

### After changing `prisma/schema.prisma` (developers only, on a local computer)

```bash
npm run db:migrate -- --name short_description_of_change
# e.g. npm run db:migrate -- --name add_person_office_room
```

This creates a new folder in `prisma/migrations/`, applies it to your local database and regenerates the Prisma client. Commit the new migration folder together with the schema change.

### On production after an update

```bash
git pull
npm ci
npx prisma migrate deploy      # applies the new migrations
npm run build
# then restart the website (see "Running in production")
```

### Rules

- **Never run `prisma migrate dev` or `prisma migrate reset` on production.** `migrate dev` can ask to reset the database, and `reset` **deletes all data**.
- Make a backup before migrating production: `mysqldump … > backup.sql` (see below).
- To look at or edit the data directly in your browser: `npm run db:studio`. Do this on local data only.

---

## Admin, seed and import commands

All of these are in `scripts/` and run with `tsx`. They use `DATABASE_URL` from `.env`.

### Create an admin account, or reset an admin password

```bash
npm run admin:create -- <email> "<full name>" <password>
npm run admin:create -- it@suza.ac.tz "ICT Admin" "S3cure-Passw0rd"
```

- If the email doesn't exist yet, a new **Administrator** is created.
- If the email exists, that user **becomes an Administrator and gets the new password**, and all their existing sessions are signed out. Use this if an admin forgets their password.
- Further staff (Editors and Authors) are created in the CMS under **Users**.

### Seed: the basic structure

```bash
npm run db:seed            # creates only what is missing; safe to run again
npm run db:seed -- --force # REPLACES the menus, site settings and homepage blocks
```

| Creates | Defined in |
|---|---|
| Site settings (name, logo, contact, header badge) | `scripts/seed.ts` → `SITE_SETTINGS` |
| Main menu, top bar and footer menus | `scripts/seed.ts` → `MAIN`, `META`, `FOOTER` |
| Schools, institutes, centres, directorates | `scripts/suza-sitemap.ts` → `UNITS` |
| Section pages (About, Admission, Academics, …) | `scripts/suza-sitemap.ts` → `SECTION_PAGES` |
| Homepage and its blocks | `scripts/seed.ts` → `HOME_BLOCKS` |

⚠️ `--force` **overwrites changes made in the CMS** to the menus, the settings and the homepage. Only use it on a new or test database.

### Import the old website

```bash
npm run import:legacy                    # everything; already-imported items are skipped
npm run import:legacy -- --only=posts    # a single step (see table)
npm run import:legacy -- --limit=20      # only the newest 20 posts (quick test)
npm run import:legacy -- --force         # re-import and OVERWRITE imported items
```

| Step (`--only=`) | What it does |
|---|---|
| `posts` | News and announcements, from the WordPress API |
| `pages` | Content pages listed in `scripts/suza-sitemap.ts` |
| `units` | Texts of the schools, institutes, centres and directorates |
| `people` | Leadership and staff profiles linked from the school pages |
| `events` | Academic calendar (times converted to Zanzibar time) |
| `redirects` | Old addresses (`?page_id=`, `?p=`, `?personnel=`) → new pages |
| `refill` | Pages that came out empty (different old page layout): fetches them again |
| `staff` | Staff directory (positions, phone, email, photos), dean positions, duplicate merging, school teasers |
| `pdfs` | PDFs that the old site only showed in a viewer |
| `links` | Last step: imports linked sub-pages, rewrites every link to the old site, removes dead or placeholder links |

- Photos and PDFs are downloaded to `public/uploads/legacy/`, and very large photos are compressed.
- ⚠️ `--force` **overwrites** imported pages, posts and schools, including any edits staff made in the CMS. Don't use it once staff have started editing.
- The importer sends many requests to suza.ac.tz, so don't run it repeatedly against the live old site.

---

## Running in production

### Build and start

```bash
npm ci                         # exact package versions from package-lock.json
npx prisma migrate deploy      # database up to date
npm run build                  # production build into .next/
npm start                      # starts on port 3000; use "npm start -- -p 8080" for another port
```

### Keep it running (example with systemd)

`/etc/systemd/system/suza-website.service`:

```ini
[Unit]
Description=SUZA website
After=network.target mariadb.service

[Service]
WorkingDirectory=/var/www/suza-website
EnvironmentFile=/var/www/suza-website/.env
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm start -- -p 3000
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now suza-website
```

### Behind Nginx with HTTPS (required)

Staff login cookies are marked **secure** in production, so the CMS only works over **HTTPS**.

```nginx
server {
    server_name www.suza.ac.tz;
    client_max_body_size 35m;          # CMS uploads: photos up to 15 MB, documents up to 30 MB
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    # listen 443 ssl; + certificate (e.g. certbot --nginx)
}
```

`X-Forwarded-For` is needed so the login rate limit sees the visitor's real IP address.

### Files that must be backed up

| What | Where |
|---|---|
| Database (all text, users, menus, settings) | MySQL database `suza_cms` |
| Files uploaded in the CMS | `UPLOAD_DIR` (default `storage/uploads/`) |
| Imported photos and PDFs from the old site | `public/uploads/legacy/` |

```bash
mysqldump -u suza -p --single-transaction suza_cms > suza_cms_$(date +%F).sql
tar czf uploads_$(date +%F).tgz storage/uploads public/uploads/legacy
```

### Moving the data to the production server

To use the database you already prepared and checked locally (including CMS edits) instead of importing again:

```bash
# on your computer
mysqldump -u suza -p --single-transaction suza_cms > suza_cms.sql
tar czf uploads.tgz storage/uploads public/uploads/legacy

# on the server (database and user created as in step 1, .env set up)
mysql -u suza -p suza_cms < suza_cms.sql
tar xzf uploads.tgz -C /var/www/suza-website
npx prisma migrate deploy        # nothing to do if the schema is current
npm run admin:create -- you@suza.ac.tz "Your Name" "NewProductionPassword1"
```

Then change the passwords of any test accounts in the CMS, or remove those accounts.

---

## Deploying on Render

You can deploy this Next.js app (both the public website and `/admin` CMS) as a **Render Web Service**.

### 1. Database choice (important)

This project is configured for **MySQL / MariaDB** (`provider = "mysql"` in `prisma/schema.prisma`), whereas Render's built-in managed database is **PostgreSQL**. Choose one of two approaches:

- **Option A — Keep MySQL (fastest, no schema changes):**
  Create a managed MySQL database on a provider such as Aiven, TiDB Cloud, Railway, or DigitalOcean, and copy its `mysql://...` connection string into Render as `DATABASE_URL`.
- **Option B — Use Render PostgreSQL:**
  1. In `prisma/schema.prisma`, change `provider = "mysql"` to `provider = "postgresql"` (and update any MySQL-only `@db.*` column types if needed).
  2. Delete the MySQL migrations in `prisma/migrations/` and generate a fresh PostgreSQL migration locally with `npx prisma migrate dev --name init_postgres`.
  3. Create a **Render PostgreSQL** database and connect its **Internal Database URL** to your Web Service as `DATABASE_URL`.

### 2. Create the Render Web Service

1. Push your repository to GitHub/GitLab and create a **New Web Service** on Render connected to the repo.
2. Configure the service:
   - **Runtime:** Node
   - **Build Command:**
     ```bash
     npm ci && npx prisma generate && npx prisma migrate deploy && npm run build
     ```
   - **Start Command:**
     ```bash
     npm start
     ```
3. Add a **Persistent Disk** (recommended if staff will upload files in the CMS):
   - Mount path: `/var/data/uploads`
   - Without a persistent disk, files uploaded to `storage/uploads` are lost on every redeploy.

### 3. Environment Variables on Render

Set these in the Render dashboard under **Environment**:

| Key | Value |
|---|---|
| `DATABASE_URL` | Your production MySQL (or PostgreSQL) connection string |
| `AUTH_SECRET` | Output of `openssl rand -base64 48` |
| `NEXT_PUBLIC_APP_URL` | Your Render URL, e.g. `https://your-app.onrender.com` (or custom domain) |
| `UPLOAD_DIR` | `/var/data/uploads` (matches the Persistent Disk mount path) |
| `NODE_ENV` | `production` |

Render provides HTTPS automatically, which is required for the CMS's secure login cookies.

### 4. First-time seed and admin account

After the first successful deploy, open the **Render Shell** for your Web Service (or run locally with `DATABASE_URL` set to the production database) and run:

```bash
npm run db:seed
npm run admin:create -- admin@yourdomain.com "Site Admin" "YourStrongPassword1!"
```

Then visit `https://your-app.onrender.com/en` for the public site and `https://your-app.onrender.com/admin/login` for the CMS.

---

## Project structure: what each folder is for

```
.
├── prisma/
│   ├── schema.prisma          Database structure (tables, fields, relations)
│   └── migrations/            One folder per database change (SQL); keep in git
├── scripts/                   Command-line tools (run with npm run …)
│   ├── create-admin.ts        npm run admin:create: create an admin or reset a password
│   ├── seed.ts                npm run db:seed: settings, menus, schools, homepage
│   ├── import-legacy.ts       npm run import:legacy: import from the old WordPress site
│   └── suza-sitemap.ts        Map of the old site: old page IDs → new addresses, schools, old page names
├── public/                    Static files served as they are
│   └── uploads/legacy/        Photos and PDFs imported from the old site (~350 MB)
├── storage/uploads/           Files uploaded in the CMS (not in git; back this up)
├── src/
│   ├── app/                   Pages and API routes (Next.js App Router), see "Web addresses"
│   │   ├── layout.tsx         Root HTML layout: font, contrast mode, default metadata
│   │   ├── page.tsx           "/" → forwards to /en
│   │   ├── not-found.tsx      404 page
│   │   ├── [locale]/          PUBLIC WEBSITE (/en/…, /sw/…)
│   │   │   ├── layout.tsx     Header, main menu, footer
│   │   │   ├── page.tsx       Homepage (blocks of the page "home")
│   │   │   ├── [...slug]/     Any CMS page, e.g. /en/about/vision
│   │   │   ├── news/          News and announcements list and articles
│   │   │   ├── events/        Events calendar
│   │   │   ├── academics/     Schools, institutes, centres (falls back to CMS pages under /academics/…)
│   │   │   ├── people/        Person profiles
│   │   │   └── search/        Site search
│   │   ├── admin/             CMS
│   │   │   ├── (auth)/login/  Staff login page
│   │   │   └── (cms)/         Everything behind the login: dashboard, pages, posts, events,
│   │   │                      units, people, programs, media, menus, settings, users, profile.
│   │   │                      Each section has page.tsx (list), new/, [id]/, a *Form.tsx and actions.ts
│   │   ├── api/
│   │   │   ├── admin/media/   Media library: list and upload (signed-in staff only)
│   │   │   └── legacy-redirect/ Redirects old WordPress links (/?page_id=…) to new pages
│   │   └── uploads/[...path]/ Serves files uploaded in the CMS from UPLOAD_DIR
│   ├── components/
│   │   ├── site/              Public website parts: header, mega-menu, mobile menu, footer,
│   │   │   │                  inner page layout, photo slideshow (Gallery), PDF viewer, RichContent
│   │   │   └── blocks/        Homepage and landing page blocks (hero, news tiles, topic tiles, …)
│   │   └── admin/             CMS parts: form shell, rich text editor, block editor,
│   │                          media library and picker, language tabs, tables and fields
│   ├── lib/                   Shared logic (server and client)
│   │   ├── db.ts              Prisma database client
│   │   ├── auth/              Login sessions, password hashing, role checks
│   │   ├── actions/auth.ts    Login and logout
│   │   ├── admin/             CMS server logic: permissions (guard.ts), form parsing,
│   │   │                      media upload/storage (media.ts), formatting
│   │   ├── blocks/schema.ts   Definition of all content blocks (validated on every save)
│   │   ├── content.ts         Site settings, menus, page tree, HTML cleaning for display
│   │   ├── i18n.ts            Languages (en/sw), translated interface texts, link helpers
│   │   ├── gallery.ts         Finds photo runs in text (slideshows)
│   │   ├── pdf.ts             Finds PDF file blocks in text (PDF viewer)
│   │   └── rateLimit.ts       Limits login attempts
│   ├── middleware.ts          Protects /admin; sends old WordPress links to the redirect route
│   ├── styles/globals.css     Colors (design tokens), contrast mode, text styles
│   ├── fonts/                 Inter font file (self-hosted)
│   └── utils/helpers.ts       Small helpers, e.g. cn() for CSS classes
├── next.config.js             Next.js settings: security headers, image domains, old upload paths
├── tailwind.config.js         Tailwind theme: SUZA colors, widths, breakpoints
├── .env.example               Template for .env (copy it; contains no secrets)
└── package.json               Dependencies and npm scripts
```

### Leftovers from the original template (not used by the website)

The project started from a generic Next.js template. These parts are **not used** by the SUZA website or CMS and can be removed later: `src/app/(auth)/` (`/login`, `/register`), `src/app/(dashboard)/` (`/dashboard`), `src/app/api/users/`, `src/app/api/health/`, `src/components/ui/`, `src/components/layout/`, `src/store/`, `src/hooks/`, `src/config/`, `src/types/`, `src/lib/api.ts`, `src/lib/apiHelpers.ts` and `src/utils/validators.ts`. The staff login is **`/admin/login`**, not `/login`.

---

## Web addresses (routes)

| Address | Shows |
|---|---|
| `/` | Forwards to `/en` |
| `/en`, `/sw` | Homepage in English or Kiswahili |
| `/en/<page path>` | Any CMS page, e.g. `/en/about/vision`, `/en/projects/heet` |
| `/en/news`, `/en/news?type=announcements` | News or announcements list |
| `/en/news/<slug>` | One news post or announcement |
| `/en/events` | Events calendar (upcoming / past) |
| `/en/academics/<slug>` | A school, institute, centre or directorate |
| `/en/people/<slug>` | A person's profile |
| `/en/search?q=…` | Search |
| `/admin/login`, `/admin` | CMS login and dashboard |
| `/uploads/legacy/…` | Imported files; `/wp-content/uploads/…` also works for old links |
| `/uploads/cms/…` | Files uploaded in the CMS |
| `/?page_id=…`, `/?p=…`, `/?personnel=…` | Old WordPress links → permanent redirect (308) to the new page |

---

## How the content works

- **Two languages:** every text has an English and a Kiswahili field (`titleEn` / `titleSw` and so on). If the Kiswahili field is empty, the English text is shown on the Kiswahili site.
- **Pages** form a tree by their address: `about/governance/council` is a sub-page of `about/governance`. The left menu on inner pages is built from this tree. If a page's address changes, its sub-pages and the menu links to it are updated automatically.
- **Blocks:** the homepage, and optionally any page, is built from blocks: hero, news tiles, topic tiles, text, big numbers, video, figures, people list, button and others. They are defined in `src/lib/blocks/schema.ts`, edited in the CMS block editor and shown by `src/components/site/blocks/BlockRenderer.tsx`.
- **Menus** (main menu, top bar, footer) are edited under **CMS → Navigation**.
- **Photos in text:**
  - In news posts, all photos are shown together in one slideshow at the top.
  - On pages, two or more photos in a row become a slideshow, and a row of logos becomes a logo grid.
- **PDFs:** a paragraph that only links to one PDF is shown as a PDF viewer with Open and Download buttons.
- **Updates appear immediately:** every save in the CMS refreshes the public pages.

---

## Staff roles and permissions

| Role | Can do |
|---|---|
| **Administrator** | Everything, including Navigation, Settings and Users |
| **Editor** | Create, edit, publish and delete all content; manage schools, people, programmes and media |
| **Author** | Write pages, news and events **as drafts only**; an Editor publishes them. Can only edit their own drafts. |

A user can also be **limited to one school or unit**. They then only see and edit that unit's content. Their new content is always saved under their unit, even if someone changes the form in the browser.

Safety rules:
- An administrator can't remove their own admin rights.
- At least one active administrator must always remain.
- Changing a user's role, unit or password signs that user out everywhere.

---

## All npm scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server with automatic reload (http://localhost:3000) |
| `npm run build` | Production build |
| `npm start` | Start the production build |
| `npm run lint` | Check the code style (ESLint) |
| `npm run type-check` | Check TypeScript types |
| `npm run db:deploy` | Apply database migrations (first time and on production) |
| `npm run db:migrate -- --name x` | Create a new migration after a schema change (developers, local only) |
| `npm run db:studio` | Browse the database in your browser (Prisma Studio) |
| `npm run db:seed` | Create the basic structure (`-- --force` replaces menus, settings and homepage) |
| `npm run admin:create -- email "Name" password` | Create an admin, or reset an admin's password |
| `npm run import:legacy` | Import content from the old website (see options above) |
| `npm run format` | Format all files with Prettier |

---

## Checks before deploying

```bash
npm run type-check
npm run lint
NEXT_DIST_DIR=.next-check npm run build    # test build into its own folder
rm -rf .next-check
```

Building into `.next-check` doesn't disturb a running `npm run dev`. Building into the normal `.next` folder while the dev server runs breaks the dev server (see Troubleshooting).

---

## Troubleshooting

| Problem | Solution |
|---|---|
| `Cannot find module './vendor-chunks/…'`, `ChunkLoadError`, or `/admin/login` shows 404 in development | The `.next` build cache is broken, usually after building while `npm run dev` was running. Stop the dev server, run `rm -rf .next`, then `npm run dev`. |
| `Can't reach database server` / `ECONNREFUSED 3306` | The database isn't running (`sudo systemctl start mariadb`), or the host or port in `DATABASE_URL` is wrong. |
| `Access denied for user` | Wrong user or password in `DATABASE_URL`, or the user lacks `GRANT ALL ON suza_cms.*`. Remember to URL-encode special characters. |
| `prisma migrate dev` fails with "shadow database" | The database user needs `CREATE, DROP` rights (development only), as in step 1. |
| `AUTH_SECRET must be set and at least 32 characters long` | Set `AUTH_SECRET` in `.env`: `openssl rand -base64 48` |
| Staff login works locally but not on the server | Production needs **HTTPS** (secure cookies). Check the Nginx and certificate setup. |
| Uploads fail on the server with "413 Request Entity Too Large" | Raise `client_max_body_size` in Nginx (35m). |
| Uploaded files disappear after a deployment | Set `UPLOAD_DIR` to a folder outside the deployed code, and back it up. |
| `EADDRINUSE: address already in use :::3000` | Another server already runs on that port: find it with `ss -ltnp | grep :3000`, stop it, or use another port (`npm run dev -- -p 3001`). |
| Sharp or Prisma errors after `npm install` | Install scripts were blocked: see step 0 (`npm install-scripts approve … && npm rebuild`). |
