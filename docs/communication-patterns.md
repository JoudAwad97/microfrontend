# Microfrontend Communication Patterns

Module Federation loads the remotes. These patterns let them coordinate without turning the system back into a monolith.

## Custom DOM Events

`packages/contracts` owns the event name, payload normalization, validation, dispatch, and subscription helpers. `apps/cart` dispatches through that contract:

```js
dispatchCartUpdated({ itemCount, total });
```

`apps/shell` listens for the event and updates the header badge. The cart does not import shell code, and the shell does not import cart internals.

## Shared Shell Store

`packages/contracts` owns the shell-store factory and default state. `apps/shell` publishes:

```js
ensureWindowShellStore(DEFAULT_SHELL_STATE);
```

`apps/profile` subscribes to that store. This is intentionally limited to session-shaped facts: user identity, theme, and feature flags. Product data should stay inside the owning remote.

## URL State

`packages/contracts` owns the allowed dashboard URL values. `apps/dashboard` reads query params through `readDashboardState()` and updates the browser URL with `buildDashboardUrl()`.

This is the right pattern for state that should survive refresh or be shared as a link, such as active segment and current dashboard view.

## Decision Rule

- Events: one-way notifications.
- Shared store: stable session facts.
- URL: durable, bookmarkable state.
