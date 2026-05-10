# Microfrontend Architecture

**Status:** Accepted for this demo foundation  
**Date:** 2026-05-10  
**Scope:** Webpack 5 Module Federation shell with independently runnable remotes

This repository is a runnable companion to `post/FINAL.md`. It keeps the post's core shape: one host shell, three remotes, runtime loading through Module Federation, and independent delivery paths for each remote.

The setup is production-foundation ready. It demonstrates the fundamentals a real production setup needs, but it still needs deployment hardening, security policy, observability, and stronger contract enforcement before it should be treated as production-ready.

## Runtime Shape

```mermaid
flowchart LR
  Browser[Browser] --> Shell[apps/shell host]
  Shell --> Dashboard[apps/dashboard remoteEntry.js]
  Shell --> Profile[apps/profile remoteEntry.js]
  Shell --> Cart[apps/cart remoteEntry.js]
  Shell -. shared singleton .-> Contracts[packages/contracts]
  Dashboard -. shared singleton .-> Contracts
  Profile -. shared singleton .-> Contracts
  Cart -. shared singleton .-> Contracts
  Shell -. shared singleton .-> UI[packages/ui]
  Dashboard -. shared singleton .-> UI
  Profile -. shared singleton .-> UI
  Cart -. shared singleton .-> UI
```

## Runtime Roles

`apps/shell` owns composition. It decides which remotes are mounted, reads remote URLs from environment-driven config, wraps remotes in loading/error boundaries, and publishes session-shaped shell state.

`apps/dashboard`, `apps/profile`, and `apps/cart` own their feature UI. Each remote exposes only its public federated entry, `./App`, and can also run independently for local development.

`packages/contracts` owns cross-app contracts: cart events, dashboard URL state, shell store creation, default shell state, and remote URL normalization.

`packages/ui` owns small stateless presentational primitives shared by apps. It should stay free of business logic, data fetching, auth decisions, and remote-specific behavior.

## Dependency Rules

- Apps may import `@final-mfe/contracts`.
- Apps may import `@final-mfe/ui`.
- The shell may consume remotes through Module Federation.
- Remotes must not import shell internals.
- Remotes must not import each other.
- Shared packages should remain small, stable, and intentionally versioned because they form the runtime contract between independently deployed apps.

These rules keep the system from sliding back into a distributed monolith where every app knows too much about every other app.

## Module Federation

Each remote builds a `remoteEntry.js` file and exposes:

```js
exposes: {
  "./App": "./src/App.jsx"
}
```

The shell consumes:

```js
dashboard/App
profile/App
cart/App
```

The shell reads remote entry URLs from:

- `DASHBOARD_REMOTE_URL`
- `PROFILE_REMOTE_URL`
- `CART_REMOTE_URL`

Local defaults point to ports `3001`, `3002`, and `3003`. Production should point these values at CDN-hosted remote entries or another deployment target.

`react`, `react-dom`, `@final-mfe/contracts`, and `@final-mfe/ui` are shared as singletons so the composed runtime does not load conflicting copies of the core libraries or contract package.

## State Ownership

There is no automatic memory sharing between independent shells. If two shells are loaded as separate browser apps, their in-memory state is separate unless they coordinate through a shared mechanism such as the backend, an identity provider, browser storage, URL state, or a browser messaging API.

For this demo, one parent shell composes all remotes and publishes a small shell store. That store is intentionally limited to session-shaped facts:

- current user display data
- theme
- feature flags

Feature and business state should stay in the owning remote or backend domain. For example, the cart remote can notify the shell that the cart count changed, but the shell should not become the cart database.

## Auth Pattern

In a production microfrontend system, authentication is usually owned by the outer shell or platform layer, not reimplemented independently in every remote.

The preferred shape is:

- The shell completes login through the identity provider.
- The browser session is held in secure cookies or another approved session mechanism.
- The shell exposes a narrow authenticated session view through a contract.
- Remotes use that session view for UI decisions.
- API calls rely on backend-enforced authorization, not only client-side state.

Avoid passing raw long-lived tokens through props to arbitrary remotes. If remotes need API access, prefer same-site secure cookies, backend-for-frontend endpoints, or short-lived scoped tokens issued through a controlled contract.

If the product has multiple independent shells, do not expect one shell's JavaScript store to be the source of truth for another shell. Use the identity provider and backend session as the shared source of truth, then let each shell derive its local UI state.

## Communication Patterns

The repo demonstrates three coordination patterns:

- Custom DOM events for one-way notifications, such as cart count updates.
- Shared shell store for stable session-shaped facts.
- URL state for durable, bookmarkable state like dashboard filters.

Use the smallest pattern that fits the data. A global store for every cross-app interaction is usually not production maturity; it is often hidden coupling.

## CSS Isolation

Component styles use CSS Modules. This keeps class names local to a component and prevents one remote from accidentally styling another remote's DOM.

Global CSS should stay minimal:

- body-level defaults
- font smoothing
- reset-level rules

Avoid remote-specific global selectors. In production, stronger isolation can also include Shadow DOM for high-risk embeds, stricter naming for global design tokens, and visual regression tests across the composed shell.

## Shareability

Shared code belongs in packages only when it is stable enough to be reused safely:

- `packages/contracts` for cross-app behavior and validation.
- `packages/ui` for stateless visual primitives.

Do not move feature-specific logic into shared packages just because two remotes currently look similar. Shared packages create coordination cost, so they should hold contracts and primitives, not product ownership.

## Production Readiness Boundary

This repo has the right architectural foundation, but a production platform would still need:

- TypeScript or runtime schema validation for all public contracts.
- Versioning and compatibility rules for remote contracts.
- Real deployment environments and CDN cache policies.
- Health checks for remote entries.
- Observability across shell and remotes.
- Rollback or canary strategy per remote.
- CSP, CORS, dependency audit, and supply-chain controls.
- End-to-end tests against the composed shell.
- Auth provider integration and backend authorization.

Until those are in place, treat this as a strong production-oriented demo rather than a production system.
