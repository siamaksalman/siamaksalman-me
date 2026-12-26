# siamaksalman.me

This is a static Next.js site. The build reads the public SQLite file in this repository and generates HTML, social images, the sitemap, RSS and plain-text article listings. Only the contents of `out/` go to GitHub Pages. No database or Node.js process runs on the host.

## Development

Use Node.js 24 and pnpm 11.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
```

The build defaults to https://siamaksalman.me. Set `NEXT_PUBLIC_BASE_URL` to override the canonical origin. The production build renders localized HTML with the appropriate language and text direction.

## Publishing

Edit `content.sqlite` with a SQLite editor. It contains only published posts, post translations and projects. Use UTC ISO timestamps, JSON arrays for SEO keywords and FAQs, and the parent post ID for translations. Keep slugs unique. The article in `lib/git-posts.ts` has its own route and is maintained separately.

Everything in the file and its Git history is public. Never use this file for drafts, credentials or contact lists. SQLite can retain deleted records in unused pages. Keep private data in a separate file.

Run the tests and build before committing content changes. A push to main triggers the Pages workflow. You can also serve the generated files directly on your own static host.
