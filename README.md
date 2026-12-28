# VERTIGO Website

Production-ready Next.js website for VERTIGO (rope access and industrial services), built with TypeScript and regular CSS (no Tailwind).

## Stack

- Next.js (App Router)
- TypeScript
- Plain CSS (`styles/globals.css`)

## Run

1. Install dependencies:

```bash
npm install
```

2. Start development server:

```bash
npm run dev
```

3. Build production bundle:

```bash
npm run build
```

## Structure

```
app/                    Public page, admin panel, content API and uploaded-image route
components/
  layout/               Header, Footer, BrandMark (logo)
  providers/            LanguageProvider (ka/en switch)
  sections/             HeroSlideshow, ServicesList, ApproachSteps, ProjectCard
  ui/                   SectionHeading, ContactIcon, SocialLinks, DetailModal
content/                Initial site text and data
  site.ts               Brand, page title, email, phone, socials, navigation labels
  hero.ts               Hero text and slideshow photos
  about.ts              About text, process steps, safety
  services.ts           Service cards and their lists
  projects.ts           Initial project cards and details
  contact.ts            Contact section text
  types.ts              Shared types and the t() helper
styles/                 CSS files, imported in order by styles/globals.css
lib/                    Content validation, persistent storage and admin authentication
public/images/
  brand/                Logo (vertigo-mark.png)
  hero/                 Hero slideshow photos
  services/             Service card graphics (SVG)
  projects/<slug>/      Project photos: 1.jpg is the card cover, the rest fill the gallery
```

## Deploying from GitHub

```bash
git pull
npm ci
npm run build
npm run start -- -p 3000
```

Requires Node 18.17 or newer.

## Content Notes

- Visit `/admin` to edit projects, services and website copy in Georgian and English. Project covers, galleries and hero images accept JPEG, PNG and WebP files up to 10 MB each.
- Under **Website copy → Hero → Hero images**, upload or remove slideshow photos and edit their descriptions. Save the Website copy tab to publish changes. At least one hero image is required.
- New hero and project uploads are stored separately. Saving the removal of an uploaded hero image deletes its file if nothing else references it; original hero images bundled with the site remain in `public/images/hero/`. Existing project uploads continue to work.
- The files in `content/` supply the initial content. After the first admin save, the saved data is authoritative; edits to those files will not update the saved content.
- Each tab is saved separately. A dot beside a tab indicates unsaved changes. Conflicting edits to the same tab are rejected; reload before trying again.

Project texts, phone, email, social links and photos are placeholders. Replace them with verified information before publishing, and update the site URL in `app/layout.tsx`.

## Admin setup

The admin is intended for **one persistent Node.js server process**, not serverless, multiple replicas, or cluster mode. Configure the following environment variables on the server (or in an untracked `.env.local` for local development):

```dotenv
ADMIN_ORIGIN=http://localhost:3000
ADMIN_PASSWORD=replace-with-a-long-unique-password
ADMIN_SESSION_SECRET=replace-with-a-separate-long-random-secret
VERTIGO_DATA_DIR=/absolute/path/to/persistent/vertigo-data
```

- Set `ADMIN_ORIGIN` to the exact public HTTPS origin, without a trailing slash or path. HTTP is accepted only for `localhost` and `127.0.0.1`. Access the admin using that same origin.
- Use a unique password of at least 16 characters and an independent random session secret of at least 32 characters. Generate a secret with `openssl rand -hex 32`. Never commit these values. Changing the session secret invalidates existing sessions; sessions otherwise expire after eight hours.
- Set `VERTIGO_DATA_DIR` to a writable persistent directory outside the release/deployment directory. If omitted, it defaults to `data/` in the application directory, which must not be deleted on deployment. The process must have permission to read and write it.
- Back up the entire data directory, including `content.json` and `uploads/`, together. Project uploads and uploads never saved into the content are retained when removed; clean up unreferenced files separately after checking backups. Admin edits are not committed to Git.
- Serve the site over HTTPS behind a reverse proxy. Restrict admin access and apply proxy-level rate limiting; the built-in five-attempt login limit is process-local and resets on restart. The proxy must allow uploads of at least 10 MB plus multipart overhead.
- `npm run build && npm run test:admin` runs the production-server integration test using an isolated temporary data directory.

The existing Next.js dependency has critical security advisories reported by `npm audit`. Review and remediate those before exposing the admin or site to the internet.
