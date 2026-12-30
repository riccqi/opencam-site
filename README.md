# OpenCam Website

The marketing, comparison, press, privacy, and terms website for
[OpenCam](https://opencam.app), an Open Gate video camera app for iPhone.

## Technology

- [Astro](https://astro.build) 7
- [Tailwind CSS](https://tailwindcss.com) 4
- Cloudflare Workers static assets

## Requirements

- Node.js 22.12 or newer
- npm 10 or newer

## Local development

```sh
npm install
npm run dev
```

The development server prints its local URL when it starts.

## Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Generate the production site in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npx wrangler dev --host localhost` | Serve `dist/` locally as Cloudflare does, with redirects and the 404 page |
| `npm run astro -- --help` | Show Astro CLI help |

## Project structure

```text
src/
  components/   Reusable page sections and site-wide UI
  layouts/      Shared HTML layout and metadata
  pages/        Public routes; zh/ holds the Chinese addresses
  i18n.ts       Which pages are translated, and how text is chosen
  styles/       Tailwind theme and global styles
public/         Images, icons, videos, and Cloudflare response headers
cloudflare/     Small Workers for video, the Google check and www
```

Shared SEO and social metadata are defined in `src/components/BaseHead.astro`.
Each route supplies its own title and description through
`src/layouts/BaseLayout.astro`.

## Deployment

The Cloudflare Worker `opencam-site` (`wrangler.jsonc`) serves `dist/` at
[opencam.app](https://opencam.app). Workers Builds publishes each push to `main`
with `npm run build` and `npx wrangler deploy`. Its build variables are
`PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_UPDATES_API`, `PUBLIC_UPDATES_ENABLED` and
`PUBLIC_UPDATES_FORM_ENABLED`. None of them is secret.

`www.opencam.app` redirects through a second Worker, published by hand when it
changes: `npx wrangler deploy -c wrangler.www.jsonc`.

`.github/workflows/deploy.yml` still publishes the same site to GitHub Pages as a
fallback. Remove it with `public/CNAME` and `public/.nojekyll` once Cloudflare has
served the site without problems.

`updates-api.opencam.app` is separate and isn't deployed from here.

## Chinese version

Pages listed in `src/i18n.ts` also exist under `/zh/`. Short texts hold both
languages side by side, so change them together. Guides have a Chinese copy in
`src/pages/zh/guides`. Press, Privacy and Terms are only in English.

Before changing the Privacy Policy or Terms and Conditions, review the legal
text and update its displayed revision date only when the policy itself changes.

## License

This repository is licensed under the [GPL-3.0 license](LICENSE).

## Update signups

The public signup components submit to the independently deployed updates API. The email dashboard, templates and sending backends are maintained separately and are not part of this website build. Signup URLs, Turnstile integration, privacy copy and hosted email PNG assets remain unchanged.
