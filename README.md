# Microfrontend Architecture Demo

This repository is a runnable companion to [post/FINAL.md](post/FINAL.md). It demonstrates webpack 5 Module Federation with one shell and three independently runnable remotes.

This is **production-foundation ready**, not fully production-ready. The repo now has the fundamentals a production microfrontend setup needs: shared contracts, environment-driven remote URLs, CSS Modules for stronger isolation, and small shared UI primitives.

## Apps And Packages

| Workspace | Default URL | Responsibility |
| --- | --- | --- |
| `apps/shell` | `http://localhost:3000` | Host shell, remote composition, shared shell state, remote error boundaries |
| `apps/dashboard` | `http://localhost:3001` | Dashboard remote, URL-state pattern |
| `apps/profile` | `http://localhost:3002` | Profile remote, shared shell-store pattern |
| `apps/cart` | `http://localhost:3003` | Cart remote, custom DOM event pattern |
| `packages/contracts` | n/a | Cross-app event, store, URL, and remote-config contracts |
| `packages/ui` | n/a | Stateless shared UI primitives |

## Run

```bash
nvm use
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

If port `3000` is already occupied, run the shell on another port:

```bash
PORT=3004 npm run dev
```

Then open:

```text
http://localhost:3004
```

## Verify

```bash
npm test
npm run build
```

Runtime smoke checks:

```bash
curl -fsSI http://localhost:3001/remoteEntry.js
curl -fsSI http://localhost:3002/remoteEntry.js
curl -fsSI http://localhost:3003/remoteEntry.js
```

## Environment

Copy `.env.example` to `.env` to override local defaults:

```bash
cp .env.example .env
```

The shell reads remote URLs from:

- `DASHBOARD_REMOTE_URL`
- `PROFILE_REMOTE_URL`
- `CART_REMOTE_URL`

Example:

```env
DASHBOARD_REMOTE_URL=https://cdn.example.com/dashboard/remoteEntry.js
PROFILE_REMOTE_URL=https://cdn.example.com/profile/remoteEntry.js
CART_REMOTE_URL=https://cdn.example.com/cart/remoteEntry.js
```

## Architecture Notes

- The shell consumes `dashboard/App`, `profile/App`, and `cart/App` at runtime.
- Every app shares `react`, `react-dom`, `@final-mfe/contracts`, and `@final-mfe/ui` as Module Federation singletons.
- Remotes may import `@final-mfe/contracts` and `@final-mfe/ui`.
- Remotes should not import shell internals or each other.
- CSS is isolated with CSS Modules for component styles. Keep global CSS limited to body/reset-level rules.

## Troubleshooting

If the browser shows:

```text
Cannot read properties of undefined (reading 'app')
```

check `webpack.shared.cjs`. CSS Modules must disable named-only exports so `import styles from "./File.module.css"` returns a default class map:

```js
modules: {
  namedExport: false,
  localIdentName: "[name]__[local]__[hash:base64:5]"
}
```

After changing webpack config, restart the dev server. Hot reload will not reliably apply loader option changes.

## Production Gaps

Before using this in production, add:

- TypeScript or runtime schema validation for contracts
- Real deployment environments and CDN cache policies
- Remote health checks and observability
- Rollback or canary strategy per remote
- CSP, stricter CORS, and dependency audit cleanup
- E2E tests against the composed shell and remote entries

## Docs

- [Architecture](docs/architecture.md)
- [Communication Patterns](docs/communication-patterns.md)
- [CI/CD](docs/cicd.md)
