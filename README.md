# AI blog platform

*Automatically synced with your [v0.app](https://v0.app) deployments*

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/siamaks-projects-199ac0ba/v0-ai-blog-platform)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.app-black?style=for-the-badge)](https://v0.app/chat/fmQcT32Cilj)

## Overview

This repository will stay in sync with your deployed chats on [v0.app](https://v0.app).
Any changes you make to your deployed app will be automatically pushed to this repository from [v0.app](https://v0.app).

## Deployment

Your project is live at:

**[https://vercel.com/siamaks-projects-199ac0ba/v0-ai-blog-platform](https://vercel.com/siamaks-projects-199ac0ba/v0-ai-blog-platform)**

## Build your app

Continue building your app on:

**[https://v0.app/chat/fmQcT32Cilj](https://v0.app/chat/fmQcT32Cilj)**

## How It Works

1. Create and modify your project using [v0.app](https://v0.app)
2. Deploy your chats from the v0 interface
3. Changes are automatically pushed to this repository
4. Vercel deploys the latest version from this repository

## MCP server

Agents can publish posts (and translations) through a remote MCP endpoint at `/api/mcp`.

1. Run the migration once: `pnpm migrate:api-keys` (needs `DATABASE_URL`).
2. In **Admin → Settings → API Keys**, create a key. It is shown once.
3. Connect an agent, e.g. Claude Code:

   ```bash
   claude mcp add --transport http blog https://<your-site>/api/mcp \
     --header "Authorization: Bearer <your-key>"
   ```

Tools: `create_post` (drafts by default), `add_translation` (you supply the translated text; `es` and `es-ES` both work), `update_post` (title, content, excerpt, published, slug), `get_post` (full post plus all translations, use before editing), `list_posts`, `list_languages`.

Panel keys also work on the REST content routes. `BLOG_WRITE_API_KEY` still works as a legacy key.

### OAuth (for clients that only support OAuth, e.g. Grok)

`/api/mcp` also accepts OAuth access tokens (authorization code + PKCE). Requires a real `JWT_SECRET`. In the client's custom connector dialog:

| Field | Value |
|-------|-------|
| Server URL | `https://<your-site>/api/mcp` |
| Client ID | `blog-mcp` |
| Client Secret | leave empty |
| Authorization Endpoint | `https://<your-site>/oauth/authorize` |
| Token Endpoint | `https://<your-site>/api/oauth/token` |
| Scopes | `mcp` |
| Token Auth Method | `none (PKCE only)` |

Run the migration once: `pnpm migrate:oauth-connections` (needs `DATABASE_URL`).

Connecting opens a consent page; log in as admin, name the connection (e.g. "Grok", "pi") and approve. Every client you connect is listed separately in **Admin → Settings → Connected apps**, with last-used time and a Revoke button that cuts it off right away. Access tokens last 1 hour and refresh automatically for 30 days. Rotating `JWT_SECRET` still invalidates everything (and admin sessions). Optionally restrict callbacks with `OAUTH_REDIRECT_URIS` (comma-separated, exact match).
