# Microfrontend Module Federation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Status:** Superseded on 2026-05-10 by `docs/superpowers/specs/2026-05-10-api-composition-design.md`. This plan is kept for history only. Do not execute it for the current project direction.

**Goal:** Build a compact runnable Next.js microfrontend teaching demo with one shell, two remotes, Module Federation runtime composition, architecture docs, and independent CI examples.

**Architecture:** A pnpm monorepo contains `apps/shell` as the Module Federation host, `apps/catalog` and `apps/checkout` as remotes, and `packages/contracts` as the typed communication contract package. The shell owns page composition and remote error boundaries; the remotes own feature UI; docs explain the architecture with Mermaid diagrams.

**Tech Stack:** Next.js 15.5.18 Pages Router, React 19.2.6, TypeScript 5.9.3, Webpack 5.106.2, `@module-federation/nextjs-mf` 8.8.66, pnpm 11.0.9, Turbo 2.9.12, Vitest 4.1.5, Playwright 1.59.1.

---

## File Structure

Create this structure:

```text
.
├── .github/workflows
│   ├── catalog.yml
│   ├── checkout.yml
│   └── shell.yml
├── apps
│   ├── catalog
│   │   ├── components/ProductExplorer.tsx
│   │   ├── data/products.ts
│   │   ├── .eslintrc.json
│   │   ├── next-env.d.ts
│   │   ├── next.config.js
│   │   ├── package.json
│   │   ├── pages/_app.tsx
│   │   ├── pages/index.tsx
│   │   ├── styles/globals.css
│   │   └── tsconfig.json
│   ├── checkout
│   │   ├── components/CartSummary.tsx
│   │   ├── .eslintrc.json
│   │   ├── next-env.d.ts
│   │   ├── next.config.js
│   │   ├── package.json
│   │   ├── pages/_app.tsx
│   │   ├── pages/index.tsx
│   │   ├── styles/globals.css
│   │   └── tsconfig.json
│   └── shell
│       ├── components/ClientOnly.tsx
│       ├── components/Layout.tsx
│       ├── components/PatternTabs.tsx
│       ├── components/RemoteBoundary.tsx
│       ├── next-env.d.ts
│       ├── next.config.js
│       ├── package.json
│       ├── pages/_app.tsx
│       ├── pages/checkout.tsx
│       ├── pages/guide.tsx
│       ├── pages/index.tsx
│       ├── pages/products.tsx
│       ├── playwright.config.ts
│       ├── remotes.d.ts
│       ├── styles/globals.css
│       ├── tests/microfrontend-smoke.spec.ts
│       ├── .eslintrc.json
│       └── tsconfig.json
├── docs
│   ├── architecture.md
│   ├── cicd.md
│   ├── communication-patterns.md
│   └── module-federation.md
├── packages/contracts
│   ├── package.json
│   ├── src/cart.test.ts
│   ├── src/cart.ts
│   ├── src/events.ts
│   ├── src/index.ts
│   ├── src/remote-props.ts
│   ├── src/routes.ts
│   ├── src/store.ts
│   └── tsconfig.json
├── .nvmrc
├── package.json
├── pnpm-workspace.yaml
├── README.md
├── tsconfig.base.json
└── turbo.json
```

Responsibility boundaries:

- `packages/contracts`: pure TypeScript contracts and tiny browser-safe cart store; no React dependency.
- `apps/catalog`: remote that exposes `ProductExplorer` and can run standalone.
- `apps/checkout`: remote that exposes `CartSummary` and can run standalone.
- `apps/shell`: host that loads remotes, owns navigation, listens for custom events, and wraps remotes in error boundaries.
- `docs`: architecture-first explanation with Mermaid diagrams.

## Task 1: Workspace Baseline

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `tsconfig.base.json`
- Create: `.nvmrc`
- Create: `README.md`

- [ ] **Step 1: Create root package manifest**

Create `package.json`:

```json
{
  "name": "microfrontend-module-federation-demo",
  "private": true,
  "packageManager": "pnpm@11.0.9",
  "engines": {
    "node": ">=20.11.0"
  },
  "scripts": {
    "dev": "turbo run dev --parallel",
    "dev:shell": "pnpm --filter @mfdemo/shell dev",
    "dev:catalog": "pnpm --filter @mfdemo/catalog dev",
    "dev:checkout": "pnpm --filter @mfdemo/checkout dev",
    "build": "turbo run build",
    "typecheck": "turbo run typecheck",
    "lint": "turbo run lint",
    "test": "turbo run test",
    "smoke": "pnpm --filter @mfdemo/shell smoke"
  },
  "devDependencies": {
    "@playwright/test": "1.59.1",
    "@types/node": "20.19.40",
    "@types/react": "19.2.14",
    "@types/react-dom": "19.2.3",
    "eslint": "8.57.1",
    "prettier": "3.8.3",
    "turbo": "2.9.12",
    "typescript": "5.9.3",
    "vitest": "4.1.5"
  }
}
```

- [ ] **Step 2: Create workspace config**

Create `pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 3: Create Turbo pipeline**

Create `turbo.json`:

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "dev": {
      "cache": false,
      "persistent": true
    },
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "dist/**"]
    },
    "typecheck": {
      "dependsOn": ["^typecheck"],
      "outputs": []
    },
    "lint": {
      "outputs": []
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    },
    "smoke": {
      "cache": false
    }
  }
}
```

- [ ] **Step 4: Create shared TypeScript config**

Create `tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["DOM", "DOM.Iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "forceConsistentCasingInFileNames": true,
    "baseUrl": "."
  }
}
```

- [ ] **Step 5: Pin Node version**

Create `.nvmrc`:

```text
20
```

- [ ] **Step 6: Create README**

Create `README.md`:

```markdown
# Microfrontend Module Federation Demo

This repository is a compact teaching demo for runtime-composed microfrontends with Next.js and Module Federation.

It is intentionally not a full product. The code proves the architecture, while the docs explain the system boundaries and production trade-offs.

## Apps

- `apps/shell` runs on `http://localhost:3000` and composes remote UI.
- `apps/catalog` runs on `http://localhost:3001` and exposes `ProductExplorer`.
- `apps/checkout` runs on `http://localhost:3002` and exposes `CartSummary`.
- `packages/contracts` contains typed event, state, and routing contracts.

## Local Run

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000/products`.

## Why Next.js 15 Pages Router

The demo pins Next.js 15 and uses the Pages Router because `@module-federation/nextjs-mf` supports Pages Router and does not support App Router cleanly. Scripts set `NEXT_PRIVATE_LOCAL_WEBPACK=true` and avoid Turbopack because Module Federation needs Webpack internals.

## Docs

- `docs/architecture.md`
- `docs/module-federation.md`
- `docs/communication-patterns.md`
- `docs/cicd.md`
```

- [ ] **Step 7: Install dependencies**

Run:

```bash
pnpm install
```

Expected: `pnpm-lock.yaml` is created and install completes with no peer dependency errors that block installation.

- [ ] **Step 8: Commit workspace baseline**

Run:

```bash
git add package.json pnpm-workspace.yaml turbo.json tsconfig.base.json .nvmrc README.md pnpm-lock.yaml
git commit -m "chore: scaffold workspace baseline"
```

## Task 2: Shared Contracts Package

**Files:**
- Create: `packages/contracts/package.json`
- Create: `packages/contracts/tsconfig.json`
- Create: `packages/contracts/src/cart.ts`
- Create: `packages/contracts/src/events.ts`
- Create: `packages/contracts/src/routes.ts`
- Create: `packages/contracts/src/store.ts`
- Create: `packages/contracts/src/remote-props.ts`
- Create: `packages/contracts/src/index.ts`
- Create: `packages/contracts/src/cart.test.ts`

- [ ] **Step 1: Create contracts package manifest**

Create `packages/contracts/package.json`:

```json
{
  "name": "@mfdemo/contracts",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "pnpm run typecheck",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run"
  },
  "devDependencies": {
    "typescript": "5.9.3",
    "vitest": "4.1.5"
  }
}
```

- [ ] **Step 2: Create contracts tsconfig**

Create `packages/contracts/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src"
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 3: Write failing cart contract tests**

Create `packages/contracts/src/cart.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  addCartItem,
  createInitialCartState,
  getCartTotals,
  parseSkuFromQuery,
  productToCartItem
} from "./cart";

const lamp = {
  sku: "desk-lamp",
  name: "Desk Lamp",
  price: 48,
  team: "catalog"
};

describe("cart contracts", () => {
  it("adds the first product as a cart item", () => {
    const state = addCartItem(createInitialCartState(), lamp, "catalog");

    expect(state.items).toHaveLength(1);
    expect(state.items[0]).toEqual(productToCartItem(lamp, 1));
    expect(getCartTotals(state)).toEqual({ itemCount: 1, subtotal: 48 });
  });

  it("increments an existing item by sku", () => {
    const state = addCartItem(
      addCartItem(createInitialCartState(), lamp, "catalog"),
      lamp,
      "catalog"
    );

    expect(state.items).toEqual([{ sku: "desk-lamp", name: "Desk Lamp", price: 48, quantity: 2 }]);
    expect(getCartTotals(state)).toEqual({ itemCount: 2, subtotal: 96 });
  });

  it("reads selected sku from URL query values", () => {
    expect(parseSkuFromQuery("desk-lamp")).toBe("desk-lamp");
    expect(parseSkuFromQuery(["desk-lamp"])).toBe("desk-lamp");
    expect(parseSkuFromQuery(undefined)).toBeUndefined();
  });
});
```

- [ ] **Step 4: Run tests to verify they fail**

Run:

```bash
pnpm --filter @mfdemo/contracts test
```

Expected: FAIL with missing exports from `./cart`.

- [ ] **Step 5: Implement cart contracts**

Create `packages/contracts/src/cart.ts`:

```ts
export type Product = {
  sku: string;
  name: string;
  price: number;
  team: "catalog";
};

export type CartItem = {
  sku: string;
  name: string;
  price: number;
  quantity: number;
};

export type CartState = {
  items: CartItem[];
  lastUpdatedBy?: string;
};

export type CartTotals = {
  itemCount: number;
  subtotal: number;
};

export function createInitialCartState(): CartState {
  return { items: [] };
}

export function productToCartItem(product: Product, quantity: number): CartItem {
  return {
    sku: product.sku,
    name: product.name,
    price: product.price,
    quantity
  };
}

export function addCartItem(state: CartState, product: Product, source: string): CartState {
  const existing = state.items.find((item) => item.sku === product.sku);

  if (!existing) {
    return {
      items: [...state.items, productToCartItem(product, 1)],
      lastUpdatedBy: source
    };
  }

  return {
    items: state.items.map((item) =>
      item.sku === product.sku ? { ...item, quantity: item.quantity + 1 } : item
    ),
    lastUpdatedBy: source
  };
}

export function clearCart(source: string): CartState {
  return {
    items: [],
    lastUpdatedBy: source
  };
}

export function getCartTotals(state: CartState): CartTotals {
  return state.items.reduce<CartTotals>(
    (totals, item) => ({
      itemCount: totals.itemCount + item.quantity,
      subtotal: totals.subtotal + item.price * item.quantity
    }),
    { itemCount: 0, subtotal: 0 }
  );
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

export function parseSkuFromQuery(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}
```

- [ ] **Step 6: Implement custom event contracts**

Create `packages/contracts/src/events.ts`:

```ts
import type { Product } from "./cart";

export const CART_ADD_ITEM_EVENT = "mfe:cart:add-item";

export type CartAddItemEventDetail = {
  product: Product;
  source: "catalog";
};

export type CartAddItemListener = (detail: CartAddItemEventDetail) => void;

export function dispatchCartAddItem(product: Product): void {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(
    new CustomEvent<CartAddItemEventDetail>(CART_ADD_ITEM_EVENT, {
      detail: {
        product,
        source: "catalog"
      }
    })
  );
}

export function isCartAddItemEvent(event: Event): event is CustomEvent<CartAddItemEventDetail> {
  if (event.type !== CART_ADD_ITEM_EVENT || !("detail" in event)) {
    return false;
  }

  const detail = (event as CustomEvent<CartAddItemEventDetail>).detail;
  return Boolean(detail?.product?.sku && detail.source === "catalog");
}

export function subscribeToCartAddItem(listener: CartAddItemListener): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handler = (event: Event) => {
    if (isCartAddItemEvent(event)) {
      listener(event.detail);
    }
  };

  window.addEventListener(CART_ADD_ITEM_EVENT, handler);
  return () => window.removeEventListener(CART_ADD_ITEM_EVENT, handler);
}
```

- [ ] **Step 7: Implement URL route contracts**

Create `packages/contracts/src/routes.ts`:

```ts
export const routes = {
  products: "/products",
  checkout: "/checkout",
  guide: "/guide"
} as const;

export type RouteTarget = {
  pathname: string;
  query?: Record<string, string>;
};

export function productRoute(sku?: string): RouteTarget {
  if (!sku) {
    return { pathname: routes.products };
  }

  return {
    pathname: routes.products,
    query: { sku }
  };
}

export function checkoutRoute(): RouteTarget {
  return { pathname: routes.checkout };
}
```

- [ ] **Step 8: Implement shared cart store**

Create `packages/contracts/src/store.ts`:

```ts
import {
  addCartItem,
  clearCart,
  createInitialCartState,
  type CartState,
  type Product
} from "./cart";

type CartStoreListener = (state: CartState) => void;

let state = createInitialCartState();
const listeners = new Set<CartStoreListener>();

function emit(): void {
  for (const listener of listeners) {
    listener(state);
  }
}

export const cartStore = {
  getSnapshot(): CartState {
    return state;
  },

  subscribe(listener: CartStoreListener): () => void {
    listeners.add(listener);
    listener(state);

    return () => {
      listeners.delete(listener);
    };
  },

  addItem(product: Product, source: string): void {
    state = addCartItem(state, product, source);
    emit();
  },

  clear(source: string): void {
    state = clearCart(source);
    emit();
  }
};
```

- [ ] **Step 9: Define remote prop contracts**

Create `packages/contracts/src/remote-props.ts`:

```ts
export type CommunicationMode = "custom-event" | "shared-state" | "url-routing";

export type ProductExplorerProps = {
  communicationMode: CommunicationMode;
  selectedSku?: string;
  onNavigateToProduct?: (sku: string) => void;
};

export type CartSummaryProps = {
  title?: string;
  showSource?: boolean;
};
```

- [ ] **Step 10: Export contracts**

Create `packages/contracts/src/index.ts`:

```ts
export * from "./cart";
export * from "./events";
export * from "./remote-props";
export * from "./routes";
export * from "./store";
```

- [ ] **Step 11: Run contracts tests and typecheck**

Run:

```bash
pnpm --filter @mfdemo/contracts test
pnpm --filter @mfdemo/contracts typecheck
```

Expected: both commands PASS.

- [ ] **Step 12: Commit contracts package**

Run:

```bash
git add packages/contracts
git commit -m "feat: add shared microfrontend contracts"
```

## Task 3: Catalog Remote

**Files:**
- Create: `apps/catalog/package.json`
- Create: `apps/catalog/tsconfig.json`
- Create: `apps/catalog/.eslintrc.json`
- Create: `apps/catalog/next-env.d.ts`
- Create: `apps/catalog/next.config.js`
- Create: `apps/catalog/data/products.ts`
- Create: `apps/catalog/components/ProductExplorer.tsx`
- Create: `apps/catalog/pages/_app.tsx`
- Create: `apps/catalog/pages/index.tsx`
- Create: `apps/catalog/styles/globals.css`

- [ ] **Step 1: Create catalog package manifest**

Create `apps/catalog/package.json`:

```json
{
  "name": "@mfdemo/catalog",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "cross-env NEXT_PRIVATE_LOCAL_WEBPACK=true next dev -p 3001",
    "build": "cross-env NEXT_PRIVATE_LOCAL_WEBPACK=true next build",
    "start": "next start -p 3001",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "lint": "next lint"
  },
  "dependencies": {
    "@mfdemo/contracts": "workspace:*",
    "next": "15.5.18",
    "react": "19.2.6",
    "react-dom": "19.2.6"
  },
  "devDependencies": {
    "@module-federation/nextjs-mf": "8.8.66",
    "cross-env": "10.1.0",
    "eslint-config-next": "15.5.18",
    "typescript": "5.9.3",
    "webpack": "5.106.2"
  }
}
```

- [ ] **Step 2: Create catalog tsconfig**

Create `apps/catalog/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "allowJs": true,
    "incremental": true,
    "jsx": "preserve",
    "plugins": [{ "name": "next" }],
    "baseUrl": "."
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create catalog Next types**

Create `apps/catalog/.eslintrc.json`:

```json
{
  "extends": "next/core-web-vitals"
}
```

Create `apps/catalog/next-env.d.ts`:

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

- [ ] **Step 4: Configure catalog Module Federation remote**

Create `apps/catalog/next.config.js`:

```js
const NextFederationPlugin = require("@module-federation/nextjs-mf");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@mfdemo/contracts"],
  webpack(config) {
    config.plugins.push(
      new NextFederationPlugin({
        name: "catalog",
        filename: "static/chunks/remoteEntry.js",
        exposes: {
          "./ProductExplorer": "./components/ProductExplorer.tsx"
        },
        shared: {
          "@mfdemo/contracts": {
            singleton: true,
            requiredVersion: false
          }
        },
        extraOptions: {
          enableImageLoaderFix: true,
          enableUrlLoaderFix: true
        }
      })
    );

    return config;
  }
};

module.exports = nextConfig;
```

- [ ] **Step 5: Add product fixture data**

Create `apps/catalog/data/products.ts`:

```ts
import type { Product } from "@mfdemo/contracts";

export const products: Product[] = [
  {
    sku: "desk-lamp",
    name: "Desk Lamp",
    price: 48,
    team: "catalog"
  },
  {
    sku: "standing-desk",
    name: "Standing Desk",
    price: 420,
    team: "catalog"
  },
  {
    sku: "task-chair",
    name: "Task Chair",
    price: 210,
    team: "catalog"
  }
];
```

- [ ] **Step 6: Implement exposed ProductExplorer**

Create `apps/catalog/components/ProductExplorer.tsx`:

```tsx
import {
  cartStore,
  dispatchCartAddItem,
  formatCurrency,
  type Product,
  type ProductExplorerProps
} from "@mfdemo/contracts";
import { products } from "../data/products";

function modeLabel(mode: ProductExplorerProps["communicationMode"]): string {
  if (mode === "custom-event") {
    return "custom DOM event";
  }

  if (mode === "shared-state") {
    return "shared state package";
  }

  return "URL routing";
}

export default function ProductExplorer({
  communicationMode,
  selectedSku,
  onNavigateToProduct
}: ProductExplorerProps) {
  const selectedProduct = products.find((product) => product.sku === selectedSku);

  function handlePrimaryAction(product: Product): void {
    if (communicationMode === "custom-event") {
      dispatchCartAddItem(product);
      return;
    }

    if (communicationMode === "shared-state") {
      cartStore.addItem(product, "catalog shared-state");
      return;
    }

    onNavigateToProduct?.(product.sku);
  }

  return (
    <section className="remote-card" aria-labelledby="catalog-heading">
      <div className="remote-eyebrow">Remote: catalog</div>
      <h2 id="catalog-heading">Product Explorer</h2>
      <p className="remote-copy">
        This component is exposed by the catalog microfrontend and loaded by the shell at runtime.
      </p>
      <p className="mode-note">Current communication pattern: {modeLabel(communicationMode)}</p>

      {selectedProduct ? (
        <div className="selected-product">
          URL selected product: <strong>{selectedProduct.name}</strong>
        </div>
      ) : null}

      <div className="product-grid">
        {products.map((product) => (
          <article className="product-card" key={product.sku}>
            <div>
              <h3>{product.name}</h3>
              <p>{formatCurrency(product.price)}</p>
            </div>
            <button type="button" onClick={() => handlePrimaryAction(product)}>
              {communicationMode === "url-routing" ? "Select in URL" : "Add to cart"}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 7: Add catalog standalone app files**

Create `apps/catalog/pages/_app.tsx`:

```tsx
import type { AppProps } from "next/app";
import "../styles/globals.css";

export default function CatalogApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
```

Create `apps/catalog/pages/index.tsx`:

```tsx
import ProductExplorer from "../components/ProductExplorer";

export default function CatalogPreviewPage() {
  return (
    <main className="page-shell">
      <ProductExplorer communicationMode="shared-state" />
    </main>
  );
}
```

- [ ] **Step 8: Add catalog styles**

Create `apps/catalog/styles/globals.css`:

```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f8fb;
  color: #172033;
}

button {
  border: 0;
  border-radius: 6px;
  background: #1f6feb;
  color: white;
  cursor: pointer;
  font-weight: 700;
  padding: 0.65rem 0.85rem;
}

.page-shell {
  max-width: 960px;
  margin: 0 auto;
  padding: 2rem;
}

.remote-card {
  border: 1px solid #d9e2ef;
  border-radius: 8px;
  background: white;
  padding: 1.25rem;
}

.remote-eyebrow,
.mode-note {
  color: #57657a;
  font-size: 0.86rem;
  font-weight: 700;
}

.remote-copy {
  color: #44546a;
}

.selected-product {
  border-left: 4px solid #1f6feb;
  background: #eef5ff;
  margin: 1rem 0;
  padding: 0.75rem;
}

.product-grid {
  display: grid;
  gap: 0.85rem;
}

.product-card {
  align-items: center;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem;
}

.product-card h3,
.product-card p {
  margin: 0;
}
```

- [ ] **Step 9: Verify catalog remote**

Run:

```bash
pnpm install
pnpm --filter @mfdemo/catalog typecheck
pnpm --filter @mfdemo/catalog build
```

Expected: both catalog commands PASS and emit `apps/catalog/.next/static/chunks/remoteEntry.js`.

- [ ] **Step 10: Commit catalog remote**

Run:

```bash
git add apps/catalog package.json pnpm-lock.yaml
git commit -m "feat: add catalog remote"
```

## Task 4: Checkout Remote

**Files:**
- Create: `apps/checkout/package.json`
- Create: `apps/checkout/tsconfig.json`
- Create: `apps/checkout/.eslintrc.json`
- Create: `apps/checkout/next-env.d.ts`
- Create: `apps/checkout/next.config.js`
- Create: `apps/checkout/components/CartSummary.tsx`
- Create: `apps/checkout/pages/_app.tsx`
- Create: `apps/checkout/pages/index.tsx`
- Create: `apps/checkout/styles/globals.css`

- [ ] **Step 1: Create checkout package manifest**

Create `apps/checkout/package.json`:

```json
{
  "name": "@mfdemo/checkout",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "cross-env NEXT_PRIVATE_LOCAL_WEBPACK=true next dev -p 3002",
    "build": "cross-env NEXT_PRIVATE_LOCAL_WEBPACK=true next build",
    "start": "next start -p 3002",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "lint": "next lint"
  },
  "dependencies": {
    "@mfdemo/contracts": "workspace:*",
    "next": "15.5.18",
    "react": "19.2.6",
    "react-dom": "19.2.6"
  },
  "devDependencies": {
    "@module-federation/nextjs-mf": "8.8.66",
    "cross-env": "10.1.0",
    "eslint-config-next": "15.5.18",
    "typescript": "5.9.3",
    "webpack": "5.106.2"
  }
}
```

- [ ] **Step 2: Create checkout tsconfig and Next types**

Create `apps/checkout/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "allowJs": true,
    "incremental": true,
    "jsx": "preserve",
    "plugins": [{ "name": "next" }],
    "baseUrl": "."
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

Create `apps/checkout/next-env.d.ts`:

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

Create `apps/checkout/.eslintrc.json`:

```json
{
  "extends": "next/core-web-vitals"
}
```

- [ ] **Step 3: Configure checkout Module Federation remote**

Create `apps/checkout/next.config.js`:

```js
const NextFederationPlugin = require("@module-federation/nextjs-mf");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@mfdemo/contracts"],
  webpack(config) {
    config.plugins.push(
      new NextFederationPlugin({
        name: "checkout",
        filename: "static/chunks/remoteEntry.js",
        exposes: {
          "./CartSummary": "./components/CartSummary.tsx"
        },
        shared: {
          "@mfdemo/contracts": {
            singleton: true,
            requiredVersion: false
          }
        },
        extraOptions: {
          enableImageLoaderFix: true,
          enableUrlLoaderFix: true
        }
      })
    );

    return config;
  }
};

module.exports = nextConfig;
```

- [ ] **Step 4: Implement exposed CartSummary**

Create `apps/checkout/components/CartSummary.tsx`:

```tsx
import {
  cartStore,
  formatCurrency,
  getCartTotals,
  type CartState,
  type CartSummaryProps
} from "@mfdemo/contracts";
import { useEffect, useState } from "react";

export default function CartSummary({ title = "Cart Summary", showSource = true }: CartSummaryProps) {
  const [cart, setCart] = useState<CartState>(() => cartStore.getSnapshot());
  const totals = getCartTotals(cart);

  useEffect(() => cartStore.subscribe(setCart), []);

  return (
    <section className="remote-card" aria-labelledby="checkout-heading">
      <div className="remote-eyebrow">Remote: checkout</div>
      <h2 id="checkout-heading">{title}</h2>
      <p className="remote-copy">
        This component is exposed by the checkout microfrontend and reads cart state through the shared contract package.
      </p>

      <div className="cart-stat-row">
        <span>Items</span>
        <strong>{totals.itemCount}</strong>
      </div>
      <div className="cart-stat-row">
        <span>Subtotal</span>
        <strong>{formatCurrency(totals.subtotal)}</strong>
      </div>

      {cart.items.length > 0 ? (
        <ul className="cart-list">
          {cart.items.map((item) => (
            <li key={item.sku}>
              <span>{item.name}</span>
              <span>
                {item.quantity} x {formatCurrency(item.price)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state">The cart is empty.</p>
      )}

      {showSource && cart.lastUpdatedBy ? (
        <p className="source-note">Last update source: {cart.lastUpdatedBy}</p>
      ) : null}

      <button type="button" className="secondary-button" onClick={() => cartStore.clear("checkout remote")}>
        Clear cart
      </button>
    </section>
  );
}
```

- [ ] **Step 5: Add checkout standalone app files**

Create `apps/checkout/pages/_app.tsx`:

```tsx
import type { AppProps } from "next/app";
import "../styles/globals.css";

export default function CheckoutApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
```

Create `apps/checkout/pages/index.tsx`:

```tsx
import CartSummary from "../components/CartSummary";

export default function CheckoutPreviewPage() {
  return (
    <main className="page-shell">
      <CartSummary title="Standalone Checkout Remote" />
    </main>
  );
}
```

- [ ] **Step 6: Add checkout styles**

Create `apps/checkout/styles/globals.css`:

```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f8fb;
  color: #172033;
}

button {
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 700;
  padding: 0.65rem 0.85rem;
}

.page-shell {
  max-width: 720px;
  margin: 0 auto;
  padding: 2rem;
}

.remote-card {
  border: 1px solid #d9e2ef;
  border-radius: 8px;
  background: white;
  padding: 1.25rem;
}

.remote-eyebrow,
.source-note {
  color: #57657a;
  font-size: 0.86rem;
  font-weight: 700;
}

.remote-copy {
  color: #44546a;
}

.cart-stat-row,
.cart-list li {
  align-items: center;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 0;
}

.cart-list {
  list-style: none;
  margin: 0.75rem 0;
  padding: 0;
}

.empty-state {
  border: 1px dashed #b8c4d6;
  border-radius: 8px;
  color: #57657a;
  padding: 0.85rem;
}

.secondary-button {
  background: #172033;
  color: white;
}
```

- [ ] **Step 7: Verify checkout remote**

Run:

```bash
pnpm install
pnpm --filter @mfdemo/checkout typecheck
pnpm --filter @mfdemo/checkout build
```

Expected: both checkout commands PASS and emit `apps/checkout/.next/static/chunks/remoteEntry.js`.

- [ ] **Step 8: Commit checkout remote**

Run:

```bash
git add apps/checkout package.json pnpm-lock.yaml
git commit -m "feat: add checkout remote"
```

## Task 5: Shell Host Runtime Composition

**Files:**
- Create: `apps/shell/package.json`
- Create: `apps/shell/tsconfig.json`
- Create: `apps/shell/.eslintrc.json`
- Create: `apps/shell/next-env.d.ts`
- Create: `apps/shell/remotes.d.ts`
- Create: `apps/shell/next.config.js`
- Create: `apps/shell/components/ClientOnly.tsx`
- Create: `apps/shell/components/Layout.tsx`
- Create: `apps/shell/components/PatternTabs.tsx`
- Create: `apps/shell/components/RemoteBoundary.tsx`
- Create: `apps/shell/pages/_app.tsx`
- Create: `apps/shell/pages/index.tsx`
- Create: `apps/shell/pages/products.tsx`
- Create: `apps/shell/pages/checkout.tsx`
- Create: `apps/shell/pages/guide.tsx`
- Create: `apps/shell/styles/globals.css`

- [ ] **Step 1: Create shell package manifest**

Create `apps/shell/package.json`:

```json
{
  "name": "@mfdemo/shell",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "cross-env NEXT_PRIVATE_LOCAL_WEBPACK=true next dev -p 3000",
    "build": "cross-env NEXT_PRIVATE_LOCAL_WEBPACK=true next build",
    "start": "next start -p 3000",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "lint": "next lint",
    "smoke": "playwright test -c playwright.config.ts"
  },
  "dependencies": {
    "@mfdemo/contracts": "workspace:*",
    "next": "15.5.18",
    "react": "19.2.6",
    "react-dom": "19.2.6"
  },
  "devDependencies": {
    "@module-federation/nextjs-mf": "8.8.66",
    "@playwright/test": "1.59.1",
    "cross-env": "10.1.0",
    "eslint-config-next": "15.5.18",
    "typescript": "5.9.3",
    "webpack": "5.106.2"
  }
}
```

- [ ] **Step 2: Create shell tsconfig and Next types**

Create `apps/shell/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "allowJs": true,
    "incremental": true,
    "jsx": "preserve",
    "plugins": [{ "name": "next" }],
    "baseUrl": "."
  },
  "include": ["next-env.d.ts", "remotes.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

Create `apps/shell/next-env.d.ts`:

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

Create `apps/shell/.eslintrc.json`:

```json
{
  "extends": "next/core-web-vitals"
}
```

- [ ] **Step 3: Add federated module declarations**

Create `apps/shell/remotes.d.ts`:

```ts
declare module "catalog/ProductExplorer" {
  import type { ProductExplorerProps } from "@mfdemo/contracts";
  import type { ComponentType } from "react";

  const ProductExplorer: ComponentType<ProductExplorerProps>;
  export default ProductExplorer;
}

declare module "checkout/CartSummary" {
  import type { CartSummaryProps } from "@mfdemo/contracts";
  import type { ComponentType } from "react";

  const CartSummary: ComponentType<CartSummaryProps>;
  export default CartSummary;
}
```

- [ ] **Step 4: Configure shell Module Federation host**

Create `apps/shell/next.config.js`:

```js
const NextFederationPlugin = require("@module-federation/nextjs-mf");

function remoteEntry(name, port, isServer) {
  const location = isServer ? "ssr" : "chunks";
  const envName = `${name.toUpperCase()}_REMOTE_URL`;
  const fallbackUrl = `http://localhost:${port}/_next/static/${location}/remoteEntry.js`;

  return `${name}@${process.env[envName] || fallbackUrl}`;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@mfdemo/contracts"],
  webpack(config, options) {
    config.plugins.push(
      new NextFederationPlugin({
        name: "shell",
        filename: "static/chunks/remoteEntry.js",
        remotes: {
          catalog: remoteEntry("catalog", 3001, options.isServer),
          checkout: remoteEntry("checkout", 3002, options.isServer)
        },
        shared: {
          "@mfdemo/contracts": {
            singleton: true,
            requiredVersion: false
          }
        },
        extraOptions: {
          enableImageLoaderFix: true,
          enableUrlLoaderFix: true
        }
      })
    );

    return config;
  }
};

module.exports = nextConfig;
```

- [ ] **Step 5: Add client-only rendering helper**

Create `apps/shell/components/ClientOnly.tsx`:

```tsx
import { useEffect, useState, type ReactNode } from "react";

type ClientOnlyProps = {
  children: ReactNode;
  fallback: ReactNode;
};

export function ClientOnly({ children, fallback }: ClientOnlyProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted ? <>{children}</> : <>{fallback}</>;
}
```

- [ ] **Step 6: Add remote boundary**

Create `apps/shell/components/RemoteBoundary.tsx`:

```tsx
import { Component, Suspense, type ErrorInfo, type ReactNode } from "react";

type RemoteBoundaryProps = {
  children: ReactNode;
  fallbackLabel: string;
};

type RemoteBoundaryState = {
  hasError: boolean;
};

export class RemoteBoundary extends Component<RemoteBoundaryProps, RemoteBoundaryState> {
  state: RemoteBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RemoteBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("Federated remote failed", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="remote-fallback" role="status">
          <strong>{this.props.fallbackLabel} unavailable</strong>
          <p>The shell stayed online while a remote failed to load.</p>
        </section>
      );
    }

    return (
      <Suspense
        fallback={
          <section className="remote-fallback" role="status">
            Loading {this.props.fallbackLabel}...
          </section>
        }
      >
        {this.props.children}
      </Suspense>
    );
  }
}
```

- [ ] **Step 7: Add layout and pattern controls**

Create `apps/shell/components/Layout.tsx`:

```tsx
import Link from "next/link";
import type { ReactNode } from "react";
import { routes } from "@mfdemo/contracts";

type LayoutProps = {
  children: ReactNode;
};

export function Layout({ children }: LayoutProps) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link href={routes.products} className="brand">
          Runtime MFE Demo
        </Link>
        <nav aria-label="Primary navigation">
          <Link href={routes.products}>Products</Link>
          <Link href={routes.checkout}>Checkout</Link>
          <Link href={routes.guide}>Guide</Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
```

Create `apps/shell/components/PatternTabs.tsx`:

```tsx
import type { CommunicationMode } from "@mfdemo/contracts";

const modes: Array<{ value: CommunicationMode; label: string; description: string }> = [
  {
    value: "custom-event",
    label: "Custom event",
    description: "Catalog emits intent; shell translates it into cart state."
  },
  {
    value: "shared-state",
    label: "Shared state",
    description: "Catalog writes through a shared contract package."
  },
  {
    value: "url-routing",
    label: "URL routing",
    description: "The URL carries durable product selection state."
  }
];

type PatternTabsProps = {
  value: CommunicationMode;
  onChange: (mode: CommunicationMode) => void;
};

export function PatternTabs({ value, onChange }: PatternTabsProps) {
  const active = modes.find((mode) => mode.value === value) ?? modes[0];

  return (
    <section className="pattern-panel" aria-labelledby="pattern-heading">
      <h2 id="pattern-heading">Communication pattern</h2>
      <div className="segmented-control" role="tablist" aria-label="Communication pattern">
        {modes.map((mode) => (
          <button
            type="button"
            key={mode.value}
            className={mode.value === value ? "active" : ""}
            onClick={() => onChange(mode.value)}
          >
            {mode.label}
          </button>
        ))}
      </div>
      <p>{active.description}</p>
    </section>
  );
}
```

- [ ] **Step 8: Add shell app wrapper and index route**

Create `apps/shell/pages/_app.tsx`:

```tsx
import type { AppProps } from "next/app";
import "../styles/globals.css";

export default function ShellApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
```

Create `apps/shell/pages/index.tsx`:

```tsx
import { routes } from "@mfdemo/contracts";
import type { GetServerSideProps } from "next";

export const getServerSideProps: GetServerSideProps = async () => ({
  redirect: {
    destination: routes.products,
    permanent: false
  }
});

export default function HomePage() {
  return null;
}
```

- [ ] **Step 9: Implement products composition page**

Create `apps/shell/pages/products.tsx`:

```tsx
import {
  cartStore,
  parseSkuFromQuery,
  productRoute,
  subscribeToCartAddItem,
  type CommunicationMode
} from "@mfdemo/contracts";
import { useRouter } from "next/router";
import { lazy, useEffect, useState } from "react";
import { ClientOnly } from "../components/ClientOnly";
import { Layout } from "../components/Layout";
import { PatternTabs } from "../components/PatternTabs";
import { RemoteBoundary } from "../components/RemoteBoundary";

const ProductExplorer = lazy(() => import("catalog/ProductExplorer"));
const CartSummary = lazy(() => import("checkout/CartSummary"));

export default function ProductsPage() {
  const router = useRouter();
  const [communicationMode, setCommunicationMode] = useState<CommunicationMode>("custom-event");
  const selectedSku = parseSkuFromQuery(router.query.sku);

  useEffect(
    () =>
      subscribeToCartAddItem(({ product }) => {
        cartStore.addItem(product, "shell custom-event listener");
      }),
    []
  );

  return (
    <Layout>
      <main className="page-grid">
        <section className="intro-panel">
          <p className="eyebrow">Runtime composition via Module Federation</p>
          <h1>Shell app composing catalog and checkout remotes</h1>
          <p>
            The shell owns navigation and remote slots. Catalog and checkout ship independently and are loaded at runtime.
          </p>
        </section>

        <PatternTabs value={communicationMode} onChange={setCommunicationMode} />

        <div className="remote-grid">
          <ClientOnly fallback={<section className="remote-fallback">Preparing catalog remote...</section>}>
            <RemoteBoundary fallbackLabel="Catalog remote">
              <ProductExplorer
                communicationMode={communicationMode}
                selectedSku={selectedSku}
                onNavigateToProduct={(sku) => router.push(productRoute(sku))}
              />
            </RemoteBoundary>
          </ClientOnly>

          <ClientOnly fallback={<section className="remote-fallback">Preparing checkout remote...</section>}>
            <RemoteBoundary fallbackLabel="Checkout remote">
              <CartSummary title="Cart in shell" />
            </RemoteBoundary>
          </ClientOnly>
        </div>
      </main>
    </Layout>
  );
}
```

- [ ] **Step 10: Implement checkout and guide pages**

Create `apps/shell/pages/checkout.tsx`:

```tsx
import { lazy } from "react";
import { ClientOnly } from "../components/ClientOnly";
import { Layout } from "../components/Layout";
import { RemoteBoundary } from "../components/RemoteBoundary";

const CartSummary = lazy(() => import("checkout/CartSummary"));

export default function CheckoutPage() {
  return (
    <Layout>
      <main className="narrow-page">
        <section className="intro-panel">
          <p className="eyebrow">URL-based composition</p>
          <h1>Checkout route owned by the shell</h1>
          <p>The shell route renders checkout-owned UI without bundling checkout source code into the host at build time.</p>
        </section>

        <ClientOnly fallback={<section className="remote-fallback">Preparing checkout remote...</section>}>
          <RemoteBoundary fallbackLabel="Checkout remote">
            <CartSummary title="Checkout route cart" />
          </RemoteBoundary>
        </ClientOnly>
      </main>
    </Layout>
  );
}
```

Create `apps/shell/pages/guide.tsx`:

```tsx
import { Layout } from "../components/Layout";

const docs = [
  {
    path: "docs/architecture.md",
    title: "Architecture",
    description: "Shell, remotes, Module Federation, iframe comparison, and Web Component comparison."
  },
  {
    path: "docs/module-federation.md",
    title: "Module Federation",
    description: "Host, remote, remoteEntry, exposes, remotes, shared dependencies, and Next.js constraints."
  },
  {
    path: "docs/communication-patterns.md",
    title: "Communication patterns",
    description: "Custom DOM events, shared state, and URL routing."
  },
  {
    path: "docs/cicd.md",
    title: "CI/CD",
    description: "Independent validation and deploy flow for each microfrontend."
  }
];

export default function GuidePage() {
  return (
    <Layout>
      <main className="narrow-page">
        <section className="intro-panel">
          <p className="eyebrow">Architecture guide</p>
          <h1>How this microfrontend demo is meant to be read</h1>
          <p>
            The application shows the running system. The Markdown docs are the durable explanation and include Mermaid diagrams.
          </p>
        </section>

        <div className="doc-list">
          {docs.map((doc) => (
            <article className="doc-card" key={doc.title}>
              <h2>{doc.title}</h2>
              <p>{doc.description}</p>
              <code>{doc.path}</code>
            </article>
          ))}
        </div>
      </main>
    </Layout>
  );
}
```

- [ ] **Step 11: Add shell styles**

Create `apps/shell/styles/globals.css`:

```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f8fb;
  color: #172033;
}

a {
  color: inherit;
  text-decoration: none;
}

button {
  font: inherit;
}

.app-shell {
  min-height: 100vh;
}

.topbar {
  align-items: center;
  background: white;
  border-bottom: 1px solid #d9e2ef;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1.25rem;
  position: sticky;
  top: 0;
  z-index: 10;
}

.brand {
  font-weight: 800;
}

.topbar nav {
  display: flex;
  gap: 1rem;
}

.page-grid,
.narrow-page {
  margin: 0 auto;
  padding: 2rem;
}

.page-grid {
  max-width: 1180px;
}

.narrow-page {
  max-width: 820px;
}

.intro-panel,
.pattern-panel,
.doc-card {
  background: white;
  border: 1px solid #d9e2ef;
  border-radius: 8px;
  padding: 1.25rem;
}

.intro-panel h1 {
  font-size: clamp(2rem, 5vw, 3.8rem);
  line-height: 1;
  margin: 0.35rem 0 0.8rem;
  max-width: 860px;
}

.intro-panel p {
  color: #44546a;
  max-width: 760px;
}

.eyebrow {
  color: #1f6feb;
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0;
  text-transform: uppercase;
}

.pattern-panel {
  margin: 1rem 0;
}

.segmented-control {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.segmented-control button {
  border: 1px solid #b8c4d6;
  border-radius: 6px;
  background: white;
  cursor: pointer;
  font-weight: 700;
  padding: 0.65rem 0.85rem;
}

.segmented-control button.active {
  background: #172033;
  color: white;
}

.remote-grid {
  align-items: start;
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.65fr);
}

.remote-fallback {
  background: white;
  border: 1px dashed #9fb0c7;
  border-radius: 8px;
  color: #44546a;
  padding: 1.25rem;
}

.doc-list {
  display: grid;
  gap: 1rem;
  margin-top: 1rem;
}

.doc-card code {
  background: #eef3f8;
  border-radius: 6px;
  color: #1f6feb;
  display: inline-block;
  font-weight: 800;
  padding: 0.3rem 0.45rem;
}

@media (max-width: 820px) {
  .topbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .remote-grid {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 12: Verify shell typecheck and build**

Run:

```bash
pnpm install
pnpm --filter @mfdemo/shell typecheck
pnpm --filter @mfdemo/shell build
```

Expected: typecheck and build PASS. If build requires remotes to be running because the host validates remote entries, start catalog and checkout in separate terminals and rerun shell build:

```bash
pnpm --filter @mfdemo/catalog dev
pnpm --filter @mfdemo/checkout dev
pnpm --filter @mfdemo/shell build
```

- [ ] **Step 13: Commit shell host**

Run:

```bash
git add apps/shell package.json pnpm-lock.yaml
git commit -m "feat: add shell runtime composition"
```

## Task 6: Architecture Docs With Mermaid Diagrams

**Files:**
- Create: `docs/architecture.md`
- Create: `docs/module-federation.md`
- Create: `docs/communication-patterns.md`
- Create: `docs/cicd.md`

- [ ] **Step 1: Write architecture doc**

Create `docs/architecture.md`:

````markdown
# Microfrontend Architecture

This demo uses microfrontends to show independently owned frontend slices composed by a shell at runtime.

A frontend monolith ships one application bundle owned by one deployment flow. A microfrontend architecture splits frontend ownership by business capability, then composes those capabilities into one user experience.

## Demo Shape

```mermaid
flowchart LR
  Browser[Browser] --> Shell[apps/shell<br/>Next.js host]
  Shell --> CatalogSlot[Remote slot:<br/>ProductExplorer]
  Shell --> CheckoutSlot[Remote slot:<br/>CartSummary]
  CatalogSlot --> CatalogRemote[apps/catalog<br/>remoteEntry.js]
  CheckoutSlot --> CheckoutRemote[apps/checkout<br/>remoteEntry.js]
  Shell -. typed imports .-> Contracts[packages/contracts]
  CatalogRemote -. typed imports .-> Contracts
  CheckoutRemote -. typed imports .-> Contracts
```

## Shell Responsibilities

- Own route-level composition.
- Load remote entries.
- Provide loading and failure states.
- Translate cross-app events into shell-owned behavior.

## Remote Responsibilities

- Own feature UI.
- Expose a narrow public component contract.
- Run and build independently.
- Avoid importing another remote directly.

## Pattern Comparison

| Pattern | How it composes | Strength | Cost |
| --- | --- | --- | --- |
| Module Federation | Runtime JavaScript containers | Flexible runtime composition | Bundler and version compatibility |
| Iframes | Browser document isolation | Strong isolation | Hard styling, routing, and accessibility integration |
| Web Components | Custom elements | Framework-neutral UI boundary | Shared state and SSR can be awkward |

Module Federation is the primary pattern here because it lets the shell load remote React components at runtime while keeping teams and deploys separated.
````

- [ ] **Step 2: Write Module Federation doc**

Create `docs/module-federation.md`:

````markdown
# Module Federation In This Demo

Module Federation lets one JavaScript build load modules from another build at runtime.

## Terms

- `host`: the application that consumes remote modules. Here, `apps/shell`.
- `remote`: an application that exposes modules. Here, `apps/catalog` and `apps/checkout`.
- `remoteEntry.js`: the runtime manifest and loader for a remote.
- `exposes`: the remote modules a host is allowed to import.
- `remotes`: the remote containers a host knows how to load.
- `shared`: dependencies that should be coordinated across host and remotes.

## Runtime Shape

```mermaid
sequenceDiagram
  participant Browser
  participant Shell as apps/shell
  participant Catalog as apps/catalog remoteEntry
  participant Checkout as apps/checkout remoteEntry

  Browser->>Shell: Load /products
  Shell->>Catalog: Request catalog remoteEntry.js
  Shell->>Checkout: Request checkout remoteEntry.js
  Catalog-->>Shell: ProductExplorer factory
  Checkout-->>Shell: CartSummary factory
  Shell-->>Browser: Render composed page
```

## Why Next.js 15 Pages Router

This repo pins Next.js 15 and uses Pages Router because `@module-federation/nextjs-mf` supports Pages Router and does not support App Router cleanly. Scripts set `NEXT_PRIVATE_LOCAL_WEBPACK=true` and do not opt into Turbopack.

## Config Files To Inspect

- `apps/shell/next.config.js`
- `apps/catalog/next.config.js`
- `apps/checkout/next.config.js`

The code is intentionally small. The important idea is the runtime boundary, not every line of Webpack configuration.
````

- [ ] **Step 3: Write communication patterns doc**

Create `docs/communication-patterns.md`:

````markdown
# Microfrontend Communication Patterns

This demo shows three patterns for microfrontends talking to each other.

## 1. Custom DOM Events

Catalog emits an intent. The shell listens and decides what that means.

```mermaid
sequenceDiagram
  participant User
  participant Catalog as apps/catalog
  participant Shell as apps/shell
  participant Checkout as apps/checkout
  User->>Catalog: Click Add to cart
  Catalog->>Shell: dispatch mfe:cart:add-item
  Shell->>Shell: validate payload
  Shell->>Checkout: cart state changes
```

Use this for loosely coupled intent: cart actions, notifications, analytics, and cross-app announcements.

## 2. Shared State Package

All apps import the same typed contract package. Module Federation shares it as a singleton at runtime.

```mermaid
flowchart TD
  Contracts[packages/contracts] --> Shell[apps/shell]
  Contracts --> Catalog[apps/catalog]
  Contracts --> Checkout[apps/checkout]
  Catalog -->|cartStore.addItem| Contracts
  Checkout -->|cartStore.subscribe| Contracts
```

Use this sparingly. Shared state is useful for small, deliberate runtime contracts, but it can become a hidden monolith if it absorbs business logic.

## 3. URL-Based Routing

The shell owns durable route state.

```mermaid
flowchart LR
  User[User] --> URL["/products?sku=desk-lamp"]
  URL --> ShellRouter[Shell router]
  ShellRouter --> Catalog[Catalog receives selectedSku prop]
  User --> CheckoutURL["/checkout"]
  CheckoutURL --> Checkout[Checkout remote rendered]
```

Use this for deep links, route-level state, and navigation. Do not use it for high-frequency UI state.
````

- [ ] **Step 4: Write CI/CD doc**

Create `docs/cicd.md`:

````markdown
# Independent CI/CD For Microfrontends

Each microfrontend should be validated and deployed independently.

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

## Practical Notes

- A remote deploy should publish its `remoteEntry.js` and static chunks.
- The shell can keep loading the previous remote until the new remote is healthy.
- Shared contract changes should be versioned carefully because they affect multiple apps.
- CI should build the changed app and `packages/contracts`.
- Production systems should add remote health checks, monitoring, and rollback paths.
````

- [ ] **Step 5: Commit docs**

Run:

```bash
git add docs/architecture.md docs/module-federation.md docs/communication-patterns.md docs/cicd.md
git commit -m "docs: explain microfrontend architecture"
```

## Task 7: Independent CI Workflow Examples

**Files:**
- Create: `.github/workflows/shell.yml`
- Create: `.github/workflows/catalog.yml`
- Create: `.github/workflows/checkout.yml`

- [ ] **Step 1: Create shell workflow**

Create `.github/workflows/shell.yml`:

```yaml
name: shell

on:
  pull_request:
    paths:
      - "apps/shell/**"
      - "packages/contracts/**"
      - "package.json"
      - "pnpm-lock.yaml"
      - "pnpm-workspace.yaml"
      - "turbo.json"
  push:
    branches: ["main"]
    paths:
      - "apps/shell/**"
      - "packages/contracts/**"
      - "package.json"
      - "pnpm-lock.yaml"
      - "pnpm-workspace.yaml"
      - "turbo.json"

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 11.0.9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @mfdemo/contracts typecheck
      - run: pnpm --filter @mfdemo/shell typecheck
      - run: pnpm --filter @mfdemo/shell build
```

- [ ] **Step 2: Create catalog workflow**

Create `.github/workflows/catalog.yml`:

```yaml
name: catalog

on:
  pull_request:
    paths:
      - "apps/catalog/**"
      - "packages/contracts/**"
      - "package.json"
      - "pnpm-lock.yaml"
      - "pnpm-workspace.yaml"
      - "turbo.json"
  push:
    branches: ["main"]
    paths:
      - "apps/catalog/**"
      - "packages/contracts/**"
      - "package.json"
      - "pnpm-lock.yaml"
      - "pnpm-workspace.yaml"
      - "turbo.json"

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 11.0.9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @mfdemo/contracts typecheck
      - run: pnpm --filter @mfdemo/catalog typecheck
      - run: pnpm --filter @mfdemo/catalog build
```

- [ ] **Step 3: Create checkout workflow**

Create `.github/workflows/checkout.yml`:

```yaml
name: checkout

on:
  pull_request:
    paths:
      - "apps/checkout/**"
      - "packages/contracts/**"
      - "package.json"
      - "pnpm-lock.yaml"
      - "pnpm-workspace.yaml"
      - "turbo.json"
  push:
    branches: ["main"]
    paths:
      - "apps/checkout/**"
      - "packages/contracts/**"
      - "package.json"
      - "pnpm-lock.yaml"
      - "pnpm-workspace.yaml"
      - "turbo.json"

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 11.0.9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @mfdemo/contracts typecheck
      - run: pnpm --filter @mfdemo/checkout typecheck
      - run: pnpm --filter @mfdemo/checkout build
```

- [ ] **Step 4: Commit CI workflows**

Run:

```bash
git add .github/workflows
git commit -m "ci: add independent microfrontend workflows"
```

## Task 8: Smoke Test And Final Verification

**Files:**
- Create: `apps/shell/playwright.config.ts`
- Create: `apps/shell/tests/microfrontend-smoke.spec.ts`

- [ ] **Step 1: Add Playwright config**

Create `apps/shell/playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: {
    timeout: 15_000
  },
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure"
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ],
  webServer: {
    command: "pnpm --dir ../.. dev",
    url: "http://localhost:3000/products",
    reuseExistingServer: true,
    timeout: 120_000
  }
});
```

- [ ] **Step 2: Add smoke test**

Create `apps/shell/tests/microfrontend-smoke.spec.ts`:

```ts
import { expect, test } from "@playwright/test";

test("shell renders federated catalog and checkout remotes", async ({ page }) => {
  await page.goto("/products?sku=desk-lamp");

  await expect(page.getByRole("heading", { name: "Product Explorer" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cart in shell" })).toBeVisible();
  await expect(page.getByText("URL selected product:")).toBeVisible();
});

test("custom event pattern updates checkout remote cart state", async ({ page }) => {
  await page.goto("/products");

  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await expect(page.locator(".cart-stat-row").filter({ hasText: "Items" })).toContainText("1");
  await expect(page.getByText("Last update source: shell custom-event listener")).toBeVisible();
});

test("URL route pattern updates the browser URL", async ({ page }) => {
  await page.goto("/products");

  await page.getByRole("button", { name: "URL routing" }).click();
  await page.getByRole("button", { name: "Select in URL" }).first().click();

  await expect(page).toHaveURL(/sku=desk-lamp/);
  await expect(page.getByText("URL selected product:")).toBeVisible();
});
```

- [ ] **Step 3: Install Playwright browser**

Run:

```bash
pnpm exec playwright install chromium
```

Expected: Chromium browser dependency is installed.

- [ ] **Step 4: Run full verification**

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @mfdemo/shell smoke
```

Expected:

- `pnpm typecheck` PASS.
- `pnpm test` PASS for `@mfdemo/contracts`.
- `pnpm build` PASS for contracts and all apps.
- `pnpm --filter @mfdemo/shell smoke` PASS with shell loading both remotes.

- [ ] **Step 5: Manual remote failure verification**

Run catalog and shell only:

```bash
pnpm --filter @mfdemo/catalog dev
pnpm --filter @mfdemo/shell dev
```

Open `http://localhost:3000/products`.

Expected:

- Catalog remote renders.
- Checkout remote slot shows a loading or unavailable state because `apps/checkout` is not running.
- The shell page remains usable.

- [ ] **Step 6: Commit smoke verification**

Run:

```bash
git add apps/shell/playwright.config.ts apps/shell/tests/microfrontend-smoke.spec.ts package.json pnpm-lock.yaml
git commit -m "test: add microfrontend smoke coverage"
```

## Task 9: Final Documentation And Status Check

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update README verification section**

Modify `README.md` so it contains this final section:

```markdown
## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @mfdemo/shell smoke
```

## Production Notes

- Deploy shell, catalog, and checkout independently.
- Publish each remote's `remoteEntry.js` and static chunks together.
- Keep `packages/contracts` narrow and versioned.
- Add remote health checks and rollback paths before using this pattern in production.
- Avoid microfrontends when one team owns one small frontend.
```

- [ ] **Step 2: Run final status check**

Run:

```bash
git status --short
git log --oneline -8
```

Expected:

- `git status --short` shows only the README modification before the final commit.
- Recent commits show each implementation slice.

- [ ] **Step 3: Commit README update**

Run:

```bash
git add README.md
git commit -m "docs: add verification guidance"
```

- [ ] **Step 4: Final verification before completion**

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @mfdemo/shell smoke
git status --short
```

Expected:

- All verification commands PASS.
- `git status --short` is clean.

## Self-Review Checklist

- Spec coverage: workspace, shell, two remotes, shared contracts, three communication patterns, Module Federation explanation, Mermaid docs, CI/CD, error handling, and verification are covered.
- Type consistency: `CommunicationMode`, `ProductExplorerProps`, `CartSummaryProps`, `cartStore`, and remote module names match across tasks.
- Runtime consistency: ports are shell `3000`, catalog `3001`, checkout `3002`; remote names are `catalog` and `checkout`.
- Framework consistency: Next.js 15 Pages Router scripts set `NEXT_PRIVATE_LOCAL_WEBPACK=true` and do not use Turbopack.
