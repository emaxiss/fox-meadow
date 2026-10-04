# Hosting options: parked

Where the game could be hosted publicly. Nothing here is a decision. Today it runs
on a home server (`fox-game` container, port 8080) and in the laptop dev loop.

The repo is private, so GitHub Pages is out (the free plan only serves public repos).
The game is a static build (`npm run build` → `dist/`), so any static host works.

| Host | Free address | Deploy | Notes |
| --- | --- | --- | --- |
| Cloudflare Pages | `fox-game.pages.dev` | `npx wrangler pages deploy dist` | No bandwidth cap. First pick for a public URL. |
| itch.io | `<user>.itch.io/fox-game` | Upload zipped `dist/` in the browser | Made for games. Can be private or password-protected. First pick if it is for family only. |
| Vercel | `fox-game.vercel.app` | `vercel deploy` | CLI already set up on the laptop. |
| Netlify | `fox-game.netlify.app` | Drag `dist/` onto app.netlify.com/drop | Quickest one-off. |
| Tailscale Funnel | `<host>.<tailnet>.ts.net` | `tailscale funnel` on the server | Reuses the existing container. Only up while the server is on. |

All of these give HTTPS, no ads and no card on the free plan. A custom domain costs
about $10/year and can point at any of them.

Noted 2026-09-28. Not being acted on.
