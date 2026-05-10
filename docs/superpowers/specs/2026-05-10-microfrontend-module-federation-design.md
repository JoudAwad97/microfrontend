# Microfrontend Module Federation Design

## Status

Superseded on 2026-05-10 by `docs/superpowers/specs/2026-05-10-api-composition-design.md`.

This file is kept for history only. Do not use it for current implementation work.

## Source Context

This design is based on `post/00-intake.md`, which defines the target article and demo as a practical guide to microfrontend architecture covering structure, communication patterns, Module Federation, and CI/CD.

The selected scope is a compact working concept repo: real enough to prove runtime composition, small enough to keep the focus on architectural understanding rather than a code deep dive.

## Goals

- Build a runnable Next.js microfrontend concept demo using runtime composition via Module Federation.
- Explain how the system works at the architecture level, aligned with the planned blog post.
- Demonstrate a shell app plus two independently runnable remote apps.
- Cover the three microfrontend communication patterns: custom DOM events, shared state, and URL-based routing.
- Include production-oriented notes for remote failures, shared contracts, versioning, and independent CI/CD.
- Include Mermaid diagrams in the docs for architecture, communication, and CI/CD flows.

## Non-Goals

- This is not a full product platform.
- This is not a line-by-line implementation tutorial.
- This will not attempt a large design system, authentication platform, or backend integration.
- This will not use an unsupported Next.js App Router Module Federation setup.

## Recommended Technical Shape

Use a pnpm workspace with three apps and one shared package:

- `apps/shell`: Next.js host application.
- `apps/catalog`: remote microfrontend exposing product/catalog UI.
- `apps/checkout`: remote microfrontend exposing cart/checkout UI.
- `packages/contracts`: shared typed contracts for events, cart state, and routing helpers.

The shell composes remote UI at runtime using Module Federation remote entries. Each remote remains independently runnable and independently buildable.

## Next.js And Module Federation Decision

Use Next.js 15 with the Pages Router and Webpack.

Rationale:

- `@module-federation/nextjs-mf` currently supports Next.js `^12 || ^13 || ^14 || ^15`, React `^17 || ^18 || ^19`, and Webpack `^5.40.0`.
- Next.js latest is newer than that support range, so the concept repo should pin a supported version instead of chasing latest framework defaults.
- The Module Federation Next.js documentation identifies Pages Router as supported and App Router as unsupported/not recommended.
- This integration requires Webpack and local Webpack internals. Because the repo pins Next.js 15, scripts should set `NEXT_PRIVATE_LOCAL_WEBPACK=true` and avoid `--turbopack`. Next.js 15 uses Webpack by default unless Turbopack is explicitly enabled.

References:

- Module Federation Next.js docs: https://module-federation.io/guide/framework/nextjs.html
- Next.js Webpack config docs: https://nextjs.org/docs/pages/api-reference/config/next-config-js/webpack
- Next.js 15 CLI docs: https://nextjs.org/docs/15/pages/api-reference/cli/next

## Repository Structure

```text
.
├── apps
│   ├── shell
│   ├── catalog
│   └── checkout
├── packages
│   └── contracts
├── docs
│   ├── architecture.md
│   ├── communication-patterns.md
│   ├── module-federation.md
│   └── cicd.md
├── post
│   └── 00-intake.md
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

The `docs` directory carries the main explanatory weight. The app code proves the concept and gives readers concrete files to inspect.

## Architecture

```mermaid
flowchart LR
  Browser[Browser] --> Shell[apps/shell<br/>Next.js host]

  Shell --> CatalogSlot[Remote slot:<br/>ProductExplorer]
  Shell --> CheckoutSlot[Remote slot:<br/>CartSummary]
  Shell --> Guide[Architecture guide]

  CatalogSlot --> CatalogRemote[apps/catalog<br/>remoteEntry.js]
  CheckoutSlot --> CheckoutRemote[apps/checkout<br/>remoteEntry.js]

  Shell -. typed imports .-> Contracts[packages/contracts]
  CatalogRemote -. typed imports .-> Contracts
  CheckoutRemote -. typed imports .-> Contracts

  CatalogRemote -. runtime exposed module .-> Shell
  CheckoutRemote -. runtime exposed module .-> Shell
```

The shell owns page composition, navigation, remote loading, and remote failure handling. The remotes own their feature UI and expose only the components needed by the host.

## Runtime Demo Flow

The demo will model a small commerce-style journey because it naturally shows independent frontend ownership:

1. The shell renders a page with federated remote slots.
2. The catalog remote exposes a product explorer.
3. The checkout remote exposes cart/checkout UI.
4. A user adds a product from the catalog.
5. The cart updates through the communication patterns shown below.
6. The shell route changes to demonstrate URL-based composition.

## Communication Pattern 1: Custom DOM Events

Use custom events for loose coupling between remotes. The catalog remote can announce intent without importing checkout internals.

```mermaid
sequenceDiagram
  participant User
  participant Catalog as apps/catalog
  participant Shell as apps/shell
  participant Checkout as apps/checkout

  User->>Catalog: Click "Add to cart"
  Catalog->>Shell: dispatch cart:add-item event
  Shell->>Shell: validate event payload
  Shell->>Checkout: update rendered cart slot
```

This pattern is useful for cross-app intents such as analytics, notifications, and cart actions. The docs should warn that payloads need stable contracts and versioning.

## Communication Pattern 2: Shared State Package

Use shared state only for deliberately shared runtime concerns. The demo will keep this tiny and explicit.

```mermaid
flowchart TD
  Contracts[packages/contracts<br/>cart state contract] --> Shell[apps/shell]
  Contracts --> Catalog[apps/catalog]
  Contracts --> Checkout[apps/checkout]

  Catalog -->|write add-item intent| Contracts
  Shell -->|coordinate state ownership| Contracts
  Checkout -->|read cart summary| Contracts
```

This pattern shows how teams can share state without hiding ownership. The shell remains the composition owner; the shared package defines contracts, not broad business logic.

## Communication Pattern 3: URL-Based Routing

Use the browser URL as the safest cross-microfrontend contract for navigation and deep links.

```mermaid
flowchart LR
  User[User] --> URL["/products?sku=sku-123"]
  URL --> ShellRouter[Shell route]
  ShellRouter --> Catalog[Catalog remote receives selected sku]
  URL --> CheckoutURL["/checkout"]
  CheckoutURL --> Checkout[Checkout remote rendered in checkout slot]
```

This pattern is preferred for durable navigation state, shareable links, and route-level ownership. It should not be used for high-frequency UI events.

## Module Federation Explanation Scope

The implementation should explain the moving pieces without becoming a Webpack deep dive:

- `name`: the runtime container name for the shell or remote.
- `filename`: where the remote entry bundle is emitted.
- `exposes`: which remote modules a host can import.
- `remotes`: which remote containers the host can load at runtime.
- `shared`: dependencies that should not be duplicated unnecessarily, especially React.
- server/client remote URL distinction in Next.js: `ssr` for server bundles and `chunks` for client bundles.

The docs should explain why each option exists and point to the exact file where it appears, but avoid line-by-line commentary.

## Error Handling

The shell must wrap federated remote slots with error boundaries and loading fallbacks.

Expected behavior:

- If a remote is slow, the shell shows a stable loading state in that slot.
- If a remote fails to load, the shell shows a concise unavailable state instead of crashing the whole page.
- The docs explain that remote failures are a normal distributed-system concern, not an edge case.

## CI/CD Design

Each app should have an independent CI workflow example:

- Shell workflow builds and typechecks the host.
- Catalog workflow builds and typechecks only the catalog remote plus shared package.
- Checkout workflow builds and typechecks only the checkout remote plus shared package.

```mermaid
flowchart TD
  Push[Git push] --> Changed{Changed path}

  Changed -->|apps/shell or packages/contracts| ShellCI[Shell CI]
  Changed -->|apps/catalog or packages/contracts| CatalogCI[Catalog CI]
  Changed -->|apps/checkout or packages/contracts| CheckoutCI[Checkout CI]

  ShellCI --> ShellDeploy[Deploy shell]
  CatalogCI --> CatalogDeploy[Deploy catalog remoteEntry.js]
  CheckoutCI --> CheckoutDeploy[Deploy checkout remoteEntry.js]

  CatalogDeploy --> Runtime[Shell loads remote at runtime]
  CheckoutDeploy --> Runtime
  ShellDeploy --> Runtime
```

The workflows should be realistic examples, but they do not need to deploy to a real provider in this concept repo. They should make the independent deploy model clear.

## Documentation Plan

The docs should align with the article intake:

- `docs/architecture.md`: microfrontends vs monoliths, shell/remotes, Module Federation, iframe and Web Component comparison.
- `docs/module-federation.md`: practical explanation of host, remote, remote entry, exposes, remotes, shared dependencies, and Next.js constraints.
- `docs/communication-patterns.md`: custom events, shared state, URL routing, trade-offs, and Mermaid diagrams.
- `docs/cicd.md`: independent pipeline model, path-based workflow examples, deployment notes, and versioning cautions.

The shell app may include a `/guide` page that summarizes these docs visually, but the Markdown docs are the source of truth.

## Testing And Verification

Implementation verification should include:

- Install dependencies successfully.
- Build/typecheck all apps and packages.
- Start all apps locally on separate ports.
- Confirm the shell renders remote slots from catalog and checkout.
- Confirm custom event flow updates cart behavior.
- Confirm URL-based routing works for product and checkout routes.
- Confirm remote error boundary fallback is visible when a remote is unavailable.

## Trade-Offs To Document

- Microfrontends add runtime, deployment, and observability complexity.
- Module Federation is powerful for runtime composition but depends on bundler/framework compatibility.
- Shared state can become a hidden distributed monolith if overused.
- URL routing is stable and debuggable, but too coarse for rapid UI interactions.
- Custom events are decoupled, but payload contracts require discipline.
- Do not use microfrontends for small teams, small apps, or products without independent frontend ownership boundaries.

## Open Decisions Resolved

- Scope: compact concept repo with one shell and two remotes.
- Demo focus: architecture and production concepts, not a code deep dive.
- Framework shape: Next.js 15 Pages Router with Webpack.
- Docs requirement: include Mermaid diagrams.
- Communication patterns: custom DOM events, shared state, URL routing.
