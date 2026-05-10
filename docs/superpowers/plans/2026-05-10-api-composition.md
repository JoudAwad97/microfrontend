# API Composition Concept Project Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a compact runnable TypeScript project that demonstrates API Composition for microservices APIs using a gateway, dedicated query composer, mock provider services, tests, and architecture docs.

**Architecture:** A pnpm monorepo contains a gateway service, an order-details composer service, a provider-services process hosting five mock services, and shared contracts. The gateway routes; the composer aggregates with two-stage fan-out, timeouts, and fallbacks; providers own their data slices; docs explain trade-offs and failure modes with Mermaid diagrams.

**Tech Stack:** Node 24, pnpm 11.0.9, TypeScript 5.9.3, Fastify 5.8.5, tsx 4.21.0, Vitest 4.1.5, Turbo 2.9.12.

---

## File Structure

Create this structure:

```text
.
├── apps
│   ├── gateway
│   │   ├── package.json
│   │   ├── src/index.ts
│   │   ├── src/server.ts
│   │   ├── src/upstream.ts
│   │   └── tsconfig.json
│   ├── order-details-composer
│   │   ├── package.json
│   │   ├── src/clients.ts
│   │   ├── src/composer.test.ts
│   │   ├── src/composer.ts
│   │   ├── src/index.ts
│   │   ├── src/merge.test.ts
│   │   ├── src/merge.ts
│   │   ├── src/policies.ts
│   │   ├── src/server.ts
│   │   └── tsconfig.json
│   └── provider-services
│       ├── package.json
│       ├── src/data.ts
│       ├── src/index.ts
│       ├── src/scenarios.ts
│       ├── src/server.ts
│       └── tsconfig.json
├── docs
│   ├── architecture.md
│   ├── cqrs-boundary.md
│   ├── failure-modes.md
│   ├── implementation-approaches.md
│   ├── order-details-walkthrough.md
│   └── runbook.md
├── packages
│   └── contracts
│       ├── package.json
│       ├── src/errors.ts
│       ├── src/index.ts
│       ├── src/order-details.ts
│       ├── src/providers.ts
│       ├── src/scenarios.ts
│       └── tsconfig.json
├── .nvmrc
├── package.json
├── pnpm-workspace.yaml
├── README.md
├── tsconfig.base.json
└── turbo.json
```

Task boundaries:

- Task 1 creates workspace baseline only.
- Task 2 creates shared contracts only.
- Task 3 creates provider services only.
- Task 4 creates composer service and tests only.
- Task 5 creates gateway and HTTP smoke behavior only.
- Task 6 creates docs and runbook only.
- Task 7 performs final verification and README polish.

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
  "name": "api-composition-concept-project",
  "private": true,
  "packageManager": "pnpm@11.0.9",
  "engines": {
    "node": ">=22.13.0"
  },
  "scripts": {
    "dev": "pnpm -r --parallel --filter './apps/*' dev",
    "dev:providers": "pnpm --filter @apicomp/provider-services dev",
    "dev:composer": "pnpm --filter @apicomp/order-details-composer dev",
    "dev:gateway": "pnpm --filter @apicomp/gateway dev",
    "build": "turbo run build",
    "typecheck": "turbo run typecheck",
    "test": "turbo run test",
    "smoke": "pnpm --filter @apicomp/gateway smoke"
  },
  "devDependencies": {
    "@types/node": "24.12.3",
    "tsx": "4.21.0",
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

- [ ] **Step 3: Create Turbo config**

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
      "outputs": ["dist/**"]
    },
    "typecheck": {
      "dependsOn": ["^typecheck"],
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
    "lib": ["ES2022"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "rootDir": "src",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

- [ ] **Step 5: Pin local Node version**

Create `.nvmrc`:

```text
24
```

- [ ] **Step 6: Create baseline README**

Create `README.md`:

```markdown
# API Composition Concept Project

This repository is a compact runnable demo for the API Composition pattern described in `post/95-final.md`.

It models a food-delivery Order Details endpoint where one client request is assembled from Order, Customer, Payment, Delivery, and Restaurant services.

## Planned Runtime

- `apps/gateway` runs on `http://localhost:3000`
- `apps/order-details-composer` runs on `http://localhost:3001`
- `apps/provider-services` runs on `http://localhost:3002`
- `packages/contracts` contains shared request, response, provider, and error contracts

## Local Setup

Use Node 24 locally:

```bash
nvm use
corepack enable
pnpm install
```

The root `engines.node` value is `>=22.13.0` because that is the minimum required by `pnpm@11.0.9`; `.nvmrc` pins Node 24 for local development.
```

- [ ] **Step 7: Install dependencies**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm install
```

Expected: install completes and creates `pnpm-lock.yaml`.

- [ ] **Step 8: Verify baseline scripts**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm typecheck
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm test
```

Expected: Turbo reports no package tasks yet or completes successfully without errors.

- [ ] **Step 9: Commit workspace baseline**

Run:

```bash
git add package.json pnpm-workspace.yaml turbo.json tsconfig.base.json .nvmrc README.md pnpm-lock.yaml
git commit -m "chore: scaffold api composition workspace"
```

## Task 2: Shared Contracts

**Files:**
- Create: `packages/contracts/package.json`
- Create: `packages/contracts/tsconfig.json`
- Create: `packages/contracts/src/providers.ts`
- Create: `packages/contracts/src/order-details.ts`
- Create: `packages/contracts/src/errors.ts`
- Create: `packages/contracts/src/scenarios.ts`
- Create: `packages/contracts/src/index.ts`

- [ ] **Step 1: Create contracts package manifest**

Create `packages/contracts/package.json`:

```json
{
  "name": "@apicomp/contracts",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run --passWithNoTests"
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
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 3: Define provider DTOs**

Create `packages/contracts/src/providers.ts`:

```ts
export type OrderStatus = "PLACED" | "IN_DELIVERY" | "DELIVERED";
export type DeliveryStatus = "ASSIGNED" | "EN_ROUTE" | "DELIVERED" | "unavailable";
export type PaymentStatus = "AUTHORIZED" | "CAPTURED" | "FAILED";

export type LineItemResponse = {
  product_name: string;
  qty: number;
  unit_price: number;
};

export type OrderResponse = {
  id: string;
  created_at: string;
  status: OrderStatus;
  customerId: string;
  restaurantId: string;
  line_items: LineItemResponse[];
  total_amount: number;
  lastUpdated: string;
};

export type CustomerResponse = {
  id: string;
  name: string | null;
  address: string | null;
  phone: string | null;
  lastUpdated: string;
};

export type PaymentResponse = {
  orderId: string;
  payment_method: string;
  transaction_status: PaymentStatus;
  txn_id: string;
  lastUpdated: string;
};

export type DeliveryResponse = {
  orderId: string;
  driver_name: string | null;
  gps_coords: { lat: number; lng: number } | null;
  estimated_arrival: string | null;
  status: DeliveryStatus;
  message?: string;
  lastUpdated: string;
};

export type RestaurantResponse = {
  id: string;
  name: string;
  address: string | null;
  avg_prep_minutes: number | null;
  lastUpdated: string;
};
```

- [ ] **Step 4: Define composed response contract**

Create `packages/contracts/src/order-details.ts`:

```ts
import type {
  CustomerResponse,
  DeliveryResponse,
  OrderResponse,
  PaymentResponse,
  RestaurantResponse
} from "./providers";

export type OrderDetailsResponse = {
  orderId: string;
  orderDate: string;
  status: OrderResponse["status"];
  items: Array<{
    name: string;
    quantity: number;
    price: number;
  }>;
  total: number;
  customer: {
    id: string;
    name: string | null;
    address: string | null;
    phone: string | null;
    degraded?: boolean;
  };
  payment: {
    method: string;
    status: PaymentResponse["transaction_status"];
    transactionId: string;
  };
  delivery: {
    driverName: string | null;
    currentLocation: DeliveryResponse["gps_coords"];
    eta: string | null;
    status: DeliveryResponse["status"];
    message?: string;
  };
  restaurant: {
    name: string;
    address: string | null;
    prepTime: number | null;
  };
  dataFreshness: {
    order: string;
    customer: string | null;
    payment: string;
    delivery: string | null;
    restaurant: string | null;
  };
  warnings: string[];
};

export type MergeInputs = {
  order: OrderResponse;
  customer: CustomerResponse;
  payment: PaymentResponse;
  delivery: DeliveryResponse;
  restaurant: RestaurantResponse;
  warnings?: string[];
};
```

- [ ] **Step 5: Define error contracts**

Create `packages/contracts/src/errors.ts`:

```ts
export type CompositionErrorCode = "ORDER_UNAVAILABLE" | "PAYMENT_UNAVAILABLE";

export class CompositionError extends Error {
  readonly statusCode: number;
  readonly code: CompositionErrorCode;

  constructor(code: CompositionErrorCode, statusCode: number, message: string) {
    super(message);
    this.name = "CompositionError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export type ErrorResponse = {
  error: {
    code: CompositionErrorCode;
    message: string;
  };
};
```

- [ ] **Step 6: Define scenarios**

Create `packages/contracts/src/scenarios.ts`:

```ts
export const scenarios = [
  "happy-path",
  "delivery-slow",
  "restaurant-down",
  "payment-down",
  "inconsistent-data"
] as const;

export type Scenario = (typeof scenarios)[number];

export function parseScenario(value: unknown): Scenario {
  return scenarios.includes(value as Scenario) ? (value as Scenario) : "happy-path";
}
```

- [ ] **Step 7: Export contracts**

Create `packages/contracts/src/index.ts`:

```ts
export * from "./errors";
export * from "./order-details";
export * from "./providers";
export * from "./scenarios";
```

- [ ] **Step 8: Verify and commit contracts**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm install
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/contracts typecheck
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/contracts build
git add packages/contracts pnpm-lock.yaml
git commit -m "feat: add api composition contracts"
```

Expected: typecheck and build pass.

## Task 3: Provider Services

**Files:**
- Create: `apps/provider-services/package.json`
- Create: `apps/provider-services/tsconfig.json`
- Create: `apps/provider-services/src/data.ts`
- Create: `apps/provider-services/src/scenarios.ts`
- Create: `apps/provider-services/src/server.ts`
- Create: `apps/provider-services/src/index.ts`

- [ ] **Step 1: Create provider package manifest**

Create `apps/provider-services/package.json`:

```json
{
  "name": "@apicomp/provider-services",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run --passWithNoTests"
  },
  "dependencies": {
    "@apicomp/contracts": "workspace:*",
    "fastify": "5.8.5"
  },
  "devDependencies": {
    "@types/node": "24.12.3",
    "tsx": "4.21.0",
    "typescript": "5.9.3",
    "vitest": "4.1.5"
  }
}
```

- [ ] **Step 2: Create provider tsconfig**

Create `apps/provider-services/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 3: Add fixture data**

Create `apps/provider-services/src/data.ts` with deterministic fixtures:

```ts
import type {
  CustomerResponse,
  DeliveryResponse,
  OrderResponse,
  PaymentResponse,
  RestaurantResponse
} from "@apicomp/contracts";

export const order: OrderResponse = {
  id: "ord_8f3a2b",
  created_at: "2025-11-14T18:32:00Z",
  status: "IN_DELIVERY",
  customerId: "cus_42",
  restaurantId: "res_118",
  line_items: [
    { product_name: "Margherita Pizza", qty: 2, unit_price: 12.99 },
    { product_name: "Garlic Bread", qty: 1, unit_price: 4.49 }
  ],
  total_amount: 30.47,
  lastUpdated: "2025-11-14T18:32:10Z"
};

export const customer: CustomerResponse = {
  id: "cus_42",
  name: "Sarah Chen",
  address: "42 Oak Avenue, Apt 7B",
  phone: "+1-555-0142",
  lastUpdated: "2025-11-14T18:30:00Z"
};

export const payment: PaymentResponse = {
  orderId: "ord_8f3a2b",
  payment_method: "VISA_4242",
  transaction_status: "CAPTURED",
  txn_id: "txn_9k4m2p",
  lastUpdated: "2025-11-14T18:32:05Z"
};

export const delivery: DeliveryResponse = {
  orderId: "ord_8f3a2b",
  driver_name: "Marcus",
  gps_coords: { lat: 40.7128, lng: -74.006 },
  estimated_arrival: "2025-11-14T19:05:00Z",
  status: "EN_ROUTE",
  lastUpdated: "2025-11-14T18:32:20Z"
};

export const restaurant: RestaurantResponse = {
  id: "res_118",
  name: "Tony's Pizzeria",
  address: "118 Main Street",
  avg_prep_minutes: 15,
  lastUpdated: "2025-11-14T18:20:00Z"
};
```

- [ ] **Step 4: Add scenario helpers**

Create `apps/provider-services/src/scenarios.ts`:

```ts
import { parseScenario, type Scenario } from "@apicomp/contracts";

export function scenarioFromRequest(value: unknown): Scenario {
  return parseScenario(value);
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
```

- [ ] **Step 5: Implement provider server**

Create `apps/provider-services/src/server.ts`:

```ts
import Fastify from "fastify";
import { customer, delivery, order, payment, restaurant } from "./data";
import { delay, scenarioFromRequest } from "./scenarios";

export function buildProviderServer() {
  const app = Fastify({ logger: false });

  app.get("/health", async () => ({ ok: true, service: "provider-services" }));

  app.get("/orders/:orderId", async (request, reply) => {
    const { orderId } = request.params as { orderId: string };
    if (orderId !== order.id) {
      return reply.code(404).send({ error: "ORDER_NOT_FOUND" });
    }

    return order;
  });

  app.get("/payments", async (request, reply) => {
    const scenario = scenarioFromRequest((request.query as { scenario?: string }).scenario);
    if (scenario === "payment-down") {
      return reply.code(503).send({ error: "PAYMENT_DOWN" });
    }

    return payment;
  });

  app.get("/restaurants/by-order/:orderId", async (request, reply) => {
    const scenario = scenarioFromRequest((request.query as { scenario?: string }).scenario);
    if (scenario === "restaurant-down") {
      return reply.code(503).send({ error: "RESTAURANT_DOWN" });
    }

    return restaurant;
  });

  app.get("/deliveries", async (request) => {
    const scenario = scenarioFromRequest((request.query as { scenario?: string }).scenario);
    if (scenario === "delivery-slow") {
      await delay(350);
    }

    if (scenario === "inconsistent-data") {
      return {
        ...delivery,
        status: "EN_ROUTE",
        lastUpdated: "2025-11-14T18:29:00Z"
      };
    }

    return delivery;
  });

  app.get("/customers/:customerId", async (request, reply) => {
    const { customerId } = request.params as { customerId: string };
    if (customerId !== customer.id) {
      return reply.code(404).send({ error: "CUSTOMER_NOT_FOUND" });
    }

    return customer;
  });

  return app;
}
```

- [ ] **Step 6: Add provider entrypoint**

Create `apps/provider-services/src/index.ts`:

```ts
import { buildProviderServer } from "./server";

const port = Number(process.env.PORT ?? 3002);
const app = buildProviderServer();

await app.listen({ port, host: "0.0.0.0" });
console.log(`provider-services listening on http://localhost:${port}`);
```

- [ ] **Step 7: Verify and commit providers**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm install
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/provider-services typecheck
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/provider-services build
git add apps/provider-services pnpm-lock.yaml
git commit -m "feat: add mock provider services"
```

Expected: typecheck and build pass.

## Task 4: Order Details Composer

**Files:**
- Create: `apps/order-details-composer/package.json`
- Create: `apps/order-details-composer/tsconfig.json`
- Create: `apps/order-details-composer/src/policies.ts`
- Create: `apps/order-details-composer/src/clients.ts`
- Create: `apps/order-details-composer/src/merge.ts`
- Create: `apps/order-details-composer/src/merge.test.ts`
- Create: `apps/order-details-composer/src/composer.ts`
- Create: `apps/order-details-composer/src/composer.test.ts`
- Create: `apps/order-details-composer/src/server.ts`
- Create: `apps/order-details-composer/src/index.ts`

- [ ] **Step 1: Create composer package manifest**

Create `apps/order-details-composer/package.json`:

```json
{
  "name": "@apicomp/order-details-composer",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@apicomp/contracts": "workspace:*",
    "fastify": "5.8.5"
  },
  "devDependencies": {
    "@types/node": "24.12.3",
    "tsx": "4.21.0",
    "typescript": "5.9.3",
    "vitest": "4.1.5"
  }
}
```

- [ ] **Step 2: Create composer tsconfig**

Create `apps/order-details-composer/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 3: Add timeout policy**

Create `apps/order-details-composer/src/policies.ts`:

```ts
export const timeoutBudget = {
  order: 150,
  payment: 200,
  restaurant: 200,
  delivery: 200,
  customer: 100
} as const;

export class TimeoutError extends Error {
  constructor(readonly budgetMs: number) {
    super(`Exceeded ${budgetMs}ms timeout budget`);
    this.name = "TimeoutError";
  }
}

export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new TimeoutError(ms)), ms);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}
```

- [ ] **Step 4: Add provider clients**

Create `apps/order-details-composer/src/clients.ts`:

```ts
import type {
  CustomerResponse,
  DeliveryResponse,
  OrderResponse,
  PaymentResponse,
  RestaurantResponse,
  Scenario
} from "@apicomp/contracts";

export type ProviderClients = {
  getOrder(orderId: string, scenario: Scenario): Promise<OrderResponse>;
  getPayment(orderId: string, scenario: Scenario): Promise<PaymentResponse>;
  getRestaurant(orderId: string, scenario: Scenario): Promise<RestaurantResponse>;
  getDelivery(orderId: string, scenario: Scenario): Promise<DeliveryResponse>;
  getCustomer(customerId: string, scenario: Scenario): Promise<CustomerResponse>;
};

async function getJson<T>(url: URL): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return (await response.json()) as T;
}

export function createProviderClients(baseUrl: string): ProviderClients {
  function url(path: string, scenario: Scenario): URL {
    const target = new URL(path, baseUrl);
    target.searchParams.set("scenario", scenario);
    return target;
  }

  return {
    getOrder(orderId, scenario) {
      return getJson<OrderResponse>(url(`/orders/${orderId}`, scenario));
    },
    getPayment(orderId, scenario) {
      const target = url("/payments", scenario);
      target.searchParams.set("orderId", orderId);
      return getJson<PaymentResponse>(target);
    },
    getRestaurant(orderId, scenario) {
      return getJson<RestaurantResponse>(url(`/restaurants/by-order/${orderId}`, scenario));
    },
    getDelivery(orderId, scenario) {
      const target = url("/deliveries", scenario);
      target.searchParams.set("orderId", orderId);
      return getJson<DeliveryResponse>(target);
    },
    getCustomer(customerId, scenario) {
      return getJson<CustomerResponse>(url(`/customers/${customerId}`, scenario));
    }
  };
}
```

- [ ] **Step 5: Add merge function and tests**

Create `apps/order-details-composer/src/merge.ts`:

```ts
import type { MergeInputs, OrderDetailsResponse } from "@apicomp/contracts";

export function mergeOrderDetails({
  order,
  customer,
  payment,
  delivery,
  restaurant,
  warnings = []
}: MergeInputs): OrderDetailsResponse {
  return {
    orderId: order.id,
    orderDate: order.created_at,
    status: order.status,
    items: order.line_items.map((item) => ({
      name: item.product_name,
      quantity: item.qty,
      price: item.unit_price
    })),
    total: order.total_amount,
    customer: {
      id: customer.id,
      name: customer.name,
      address: customer.address,
      phone: customer.phone,
      degraded: customer.name === null || customer.address === null ? true : undefined
    },
    payment: {
      method: payment.payment_method,
      status: payment.transaction_status,
      transactionId: payment.txn_id
    },
    delivery: {
      driverName: delivery.driver_name,
      currentLocation: delivery.gps_coords,
      eta: delivery.estimated_arrival,
      status: delivery.status,
      message: delivery.message
    },
    restaurant: {
      name: restaurant.name,
      address: restaurant.address,
      prepTime: restaurant.avg_prep_minutes
    },
    dataFreshness: {
      order: order.lastUpdated,
      customer: customer.lastUpdated,
      payment: payment.lastUpdated,
      delivery: delivery.lastUpdated,
      restaurant: restaurant.lastUpdated
    },
    warnings
  };
}
```

Create `apps/order-details-composer/src/merge.test.ts` with focused assertions:

```ts
import { describe, expect, it } from "vitest";
import { mergeOrderDetails } from "./merge";

const base = {
  order: {
    id: "ord_8f3a2b",
    created_at: "2025-11-14T18:32:00Z",
    status: "IN_DELIVERY" as const,
    customerId: "cus_42",
    restaurantId: "res_118",
    line_items: [{ product_name: "Margherita Pizza", qty: 2, unit_price: 12.99 }],
    total_amount: 25.98,
    lastUpdated: "2025-11-14T18:32:10Z"
  },
  customer: {
    id: "cus_42",
    name: "Sarah Chen",
    address: "42 Oak Avenue",
    phone: "+1-555-0142",
    lastUpdated: "2025-11-14T18:30:00Z"
  },
  payment: {
    orderId: "ord_8f3a2b",
    payment_method: "VISA_4242",
    transaction_status: "CAPTURED" as const,
    txn_id: "txn_9k4m2p",
    lastUpdated: "2025-11-14T18:32:05Z"
  },
  delivery: {
    orderId: "ord_8f3a2b",
    driver_name: "Marcus",
    gps_coords: { lat: 40.7128, lng: -74.006 },
    estimated_arrival: "2025-11-14T19:05:00Z",
    status: "EN_ROUTE" as const,
    lastUpdated: "2025-11-14T18:32:20Z"
  },
  restaurant: {
    id: "res_118",
    name: "Tony's Pizzeria",
    address: "118 Main Street",
    avg_prep_minutes: 15,
    lastUpdated: "2025-11-14T18:20:00Z"
  }
};

describe("mergeOrderDetails", () => {
  it("maps provider field names into the public response contract", () => {
    const response = mergeOrderDetails(base);

    expect(response).toMatchObject({
      orderId: "ord_8f3a2b",
      orderDate: "2025-11-14T18:32:00Z",
      items: [{ name: "Margherita Pizza", quantity: 2, price: 12.99 }],
      payment: { method: "VISA_4242", transactionId: "txn_9k4m2p" },
      restaurant: { name: "Tony's Pizzeria", prepTime: 15 }
    });
  });

  it("keeps warnings and freshness metadata in the response", () => {
    const response = mergeOrderDetails({ ...base, warnings: ["delivery data is stale"] });

    expect(response.warnings).toEqual(["delivery data is stale"]);
    expect(response.dataFreshness.delivery).toBe("2025-11-14T18:32:20Z");
  });
});
```

- [ ] **Step 6: Implement composer orchestration**

Create `apps/order-details-composer/src/composer.ts`:

```ts
import {
  CompositionError,
  type CustomerResponse,
  type DeliveryResponse,
  type OrderDetailsResponse,
  type RestaurantResponse,
  type Scenario
} from "@apicomp/contracts";
import type { ProviderClients } from "./clients";
import { mergeOrderDetails } from "./merge";
import { timeoutBudget, withTimeout } from "./policies";

function fallbackDelivery(): DeliveryResponse {
  return {
    orderId: "unknown",
    driver_name: null,
    gps_coords: null,
    estimated_arrival: null,
    status: "unavailable",
    message: "Tracking temporarily unavailable",
    lastUpdated: new Date(0).toISOString()
  };
}

function fallbackRestaurant(): RestaurantResponse {
  return {
    id: "unknown",
    name: "Unknown",
    address: null,
    avg_prep_minutes: null,
    lastUpdated: new Date(0).toISOString()
  };
}

function fallbackCustomer(customerId: string): CustomerResponse {
  return {
    id: customerId,
    name: null,
    address: null,
    phone: null,
    lastUpdated: new Date(0).toISOString()
  };
}

export async function composeOrderDetails(
  orderId: string,
  scenario: Scenario,
  clients: ProviderClients
): Promise<OrderDetailsResponse> {
  const warnings: string[] = [];

  const orderPromise = withTimeout(clients.getOrder(orderId, scenario), timeoutBudget.order);
  const paymentPromise = withTimeout(clients.getPayment(orderId, scenario), timeoutBudget.payment);
  const restaurantPromise = withTimeout(
    clients.getRestaurant(orderId, scenario),
    timeoutBudget.restaurant
  ).catch(() => {
    warnings.push("restaurant details degraded");
    return fallbackRestaurant();
  });
  const deliveryPromise = withTimeout(clients.getDelivery(orderId, scenario), timeoutBudget.delivery).catch(() => {
    warnings.push("delivery tracking degraded");
    return fallbackDelivery();
  });

  let order;
  try {
    order = await orderPromise;
  } catch {
    throw new CompositionError("ORDER_UNAVAILABLE", 503, "Order data is required for this view.");
  }

  const customerPromise = withTimeout(
    clients.getCustomer(order.customerId, scenario),
    timeoutBudget.customer
  ).catch(() => {
    warnings.push("customer details degraded");
    return fallbackCustomer(order.customerId);
  });

  let payment;
  try {
    payment = await paymentPromise;
  } catch {
    throw new CompositionError("PAYMENT_UNAVAILABLE", 503, "Payment data is required for this view.");
  }

  const [restaurant, delivery, customer] = await Promise.all([
    restaurantPromise,
    deliveryPromise,
    customerPromise
  ]);

  if (scenario === "inconsistent-data" && order.status === "IN_DELIVERY" && delivery.status === "EN_ROUTE") {
    warnings.push("order and delivery snapshots may be inconsistent");
  }

  return mergeOrderDetails({
    order,
    customer,
    payment,
    delivery,
    restaurant,
    warnings
  });
}
```

- [ ] **Step 7: Add composer behavior tests**

Create `apps/order-details-composer/src/composer.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { CompositionError, type ProviderClients } from "@apicomp/contracts";
import { composeOrderDetails } from "./composer";

const fixtures = {
  order: {
    id: "ord_8f3a2b",
    created_at: "2025-11-14T18:32:00Z",
    status: "IN_DELIVERY" as const,
    customerId: "cus_42",
    restaurantId: "res_118",
    line_items: [{ product_name: "Margherita Pizza", qty: 2, unit_price: 12.99 }],
    total_amount: 25.98,
    lastUpdated: "2025-11-14T18:32:10Z"
  },
  customer: {
    id: "cus_42",
    name: "Sarah Chen",
    address: "42 Oak Avenue",
    phone: "+1-555-0142",
    lastUpdated: "2025-11-14T18:30:00Z"
  },
  payment: {
    orderId: "ord_8f3a2b",
    payment_method: "VISA_4242",
    transaction_status: "CAPTURED" as const,
    txn_id: "txn_9k4m2p",
    lastUpdated: "2025-11-14T18:32:05Z"
  },
  delivery: {
    orderId: "ord_8f3a2b",
    driver_name: "Marcus",
    gps_coords: { lat: 40.7128, lng: -74.006 },
    estimated_arrival: "2025-11-14T19:05:00Z",
    status: "EN_ROUTE" as const,
    lastUpdated: "2025-11-14T18:32:20Z"
  },
  restaurant: {
    id: "res_118",
    name: "Tony's Pizzeria",
    address: "118 Main Street",
    avg_prep_minutes: 15,
    lastUpdated: "2025-11-14T18:20:00Z"
  }
};

function clients(overrides: Partial<ProviderClients> = {}): ProviderClients {
  return {
    getOrder: vi.fn(async () => fixtures.order),
    getPayment: vi.fn(async () => fixtures.payment),
    getRestaurant: vi.fn(async () => fixtures.restaurant),
    getDelivery: vi.fn(async () => fixtures.delivery),
    getCustomer: vi.fn(async () => fixtures.customer),
    ...overrides
  };
}

describe("composeOrderDetails", () => {
  it("returns the happy path composed response", async () => {
    const response = await composeOrderDetails("ord_8f3a2b", "happy-path", clients());

    expect(response.orderId).toBe("ord_8f3a2b");
    expect(response.customer.name).toBe("Sarah Chen");
    expect(response.payment.status).toBe("CAPTURED");
    expect(response.warnings).toEqual([]);
  });

  it("starts the customer request only after order provides customerId", async () => {
    const events: string[] = [];
    const providerClients = clients({
      getOrder: vi.fn(async () => {
        events.push("order");
        return fixtures.order;
      }),
      getCustomer: vi.fn(async (customerId: string) => {
        events.push(`customer:${customerId}`);
        return fixtures.customer;
      })
    });

    await composeOrderDetails("ord_8f3a2b", "happy-path", providerClients);

    expect(events).toEqual(["order", "customer:cus_42"]);
  });

  it("degrades delivery when delivery is unavailable", async () => {
    const response = await composeOrderDetails(
      "ord_8f3a2b",
      "delivery-slow",
      clients({ getDelivery: vi.fn(async () => Promise.reject(new Error("slow"))) })
    );

    expect(response.delivery.status).toBe("unavailable");
    expect(response.warnings).toContain("delivery tracking degraded");
  });

  it("fails the whole composition when payment is unavailable", async () => {
    await expect(
      composeOrderDetails(
        "ord_8f3a2b",
        "payment-down",
        clients({ getPayment: vi.fn(async () => Promise.reject(new Error("down"))) })
      )
    ).rejects.toBeInstanceOf(CompositionError);
  });

  it("adds a warning for inconsistent data", async () => {
    const response = await composeOrderDetails("ord_8f3a2b", "inconsistent-data", clients());

    expect(response.warnings).toContain("order and delivery snapshots may be inconsistent");
    expect(response.dataFreshness.delivery).toBe("2025-11-14T18:32:20Z");
  });
});
```

- [ ] **Step 8: Add composer HTTP server**

Create `apps/order-details-composer/src/server.ts`:

```ts
import { CompositionError, parseScenario } from "@apicomp/contracts";
import Fastify from "fastify";
import { createProviderClients } from "./clients";
import { composeOrderDetails } from "./composer";

export function buildComposerServer(providerBaseUrl: string) {
  const app = Fastify({ logger: false });
  const clients = createProviderClients(providerBaseUrl);

  app.get("/health", async () => ({ ok: true, service: "order-details-composer" }));

  app.get("/compose/orders/:orderId/details", async (request, reply) => {
    const { orderId } = request.params as { orderId: string };
    const scenario = parseScenario((request.query as { scenario?: string }).scenario);

    try {
      return await composeOrderDetails(orderId, scenario, clients);
    } catch (error) {
      if (error instanceof CompositionError) {
        return reply.code(error.statusCode).send({
          error: { code: error.code, message: error.message }
        });
      }

      throw error;
    }
  });

  return app;
}
```

Create `apps/order-details-composer/src/index.ts`:

```ts
import { buildComposerServer } from "./server";

const port = Number(process.env.PORT ?? 3001);
const providerBaseUrl = process.env.PROVIDER_BASE_URL ?? "http://localhost:3002";
const app = buildComposerServer(providerBaseUrl);

await app.listen({ port, host: "0.0.0.0" });
console.log(`order-details-composer listening on http://localhost:${port}`);
```

- [ ] **Step 9: Verify and commit composer**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm install
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/order-details-composer test
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/order-details-composer typecheck
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/order-details-composer build
git add apps/order-details-composer pnpm-lock.yaml
git commit -m "feat: add order details composer"
```

Expected: tests, typecheck, and build pass.

## Task 5: Gateway And HTTP Smoke

**Files:**
- Create: `apps/gateway/package.json`
- Create: `apps/gateway/tsconfig.json`
- Create: `apps/gateway/src/upstream.ts`
- Create: `apps/gateway/src/server.ts`
- Create: `apps/gateway/src/index.ts`

- [ ] **Step 1: Create gateway package manifest**

Create `apps/gateway/package.json`:

```json
{
  "name": "@apicomp/gateway",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run --passWithNoTests",
    "smoke": "tsx src/smoke.ts"
  },
  "dependencies": {
    "@apicomp/contracts": "workspace:*",
    "fastify": "5.8.5"
  },
  "devDependencies": {
    "@types/node": "24.12.3",
    "tsx": "4.21.0",
    "typescript": "5.9.3",
    "vitest": "4.1.5"
  }
}
```

- [ ] **Step 2: Create gateway tsconfig**

Create `apps/gateway/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 3: Add upstream proxy helper**

Create `apps/gateway/src/upstream.ts`:

```ts
export async function getJsonFromComposer(composerBaseUrl: string, path: string): Promise<{
  status: number;
  body: unknown;
}> {
  const url = new URL(path, composerBaseUrl);
  const response = await fetch(url);
  return {
    status: response.status,
    body: await response.json()
  };
}
```

- [ ] **Step 4: Add gateway server**

Create `apps/gateway/src/server.ts`:

```ts
import { parseScenario } from "@apicomp/contracts";
import Fastify from "fastify";
import { getJsonFromComposer } from "./upstream";

export function buildGatewayServer(composerBaseUrl: string) {
  const app = Fastify({ logger: false });

  app.get("/health", async () => ({ ok: true, service: "gateway" }));

  app.get("/orders/:orderId/details", async (request, reply) => {
    const { orderId } = request.params as { orderId: string };
    const scenario = parseScenario((request.query as { scenario?: string }).scenario);
    const upstream = await getJsonFromComposer(
      composerBaseUrl,
      `/compose/orders/${orderId}/details?scenario=${scenario}`
    );

    return reply.code(upstream.status).send(upstream.body);
  });

  return app;
}
```

Create `apps/gateway/src/index.ts`:

```ts
import { buildGatewayServer } from "./server";

const port = Number(process.env.PORT ?? 3000);
const composerBaseUrl = process.env.COMPOSER_BASE_URL ?? "http://localhost:3001";
const app = buildGatewayServer(composerBaseUrl);

await app.listen({ port, host: "0.0.0.0" });
console.log(`gateway listening on http://localhost:${port}`);
```

- [ ] **Step 5: Add smoke script**

Create `apps/gateway/src/smoke.ts`:

```ts
const baseUrl = process.env.GATEWAY_BASE_URL ?? "http://localhost:3000";

async function assertScenario(path: string, expectedStatus: number): Promise<void> {
  const response = await fetch(new URL(path, baseUrl));
  if (response.status !== expectedStatus) {
    const body = await response.text();
    throw new Error(`Expected ${expectedStatus} for ${path}, got ${response.status}: ${body}`);
  }
}

await assertScenario("/orders/ord_8f3a2b/details", 200);
await assertScenario("/orders/ord_8f3a2b/details?scenario=delivery-slow", 200);
await assertScenario("/orders/ord_8f3a2b/details?scenario=restaurant-down", 200);
await assertScenario("/orders/ord_8f3a2b/details?scenario=payment-down", 503);
await assertScenario("/orders/ord_8f3a2b/details?scenario=inconsistent-data", 200);

console.log("gateway smoke scenarios passed");
```

- [ ] **Step 6: Verify and commit gateway**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm install
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/gateway typecheck
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/gateway build
git add apps/gateway pnpm-lock.yaml
git commit -m "feat: add api gateway"
```

Expected: typecheck and build pass.

## Task 6: Architecture Docs And Runbook

**Files:**
- Create: `docs/architecture.md`
- Create: `docs/implementation-approaches.md`
- Create: `docs/order-details-walkthrough.md`
- Create: `docs/failure-modes.md`
- Create: `docs/cqrs-boundary.md`
- Create: `docs/runbook.md`
- Modify: `README.md`

- [ ] **Step 1: Write architecture docs**

Create the docs listed above. They must include Mermaid diagrams for:

- Monolith JOIN vs microservices data scatter.
- Gateway vs dedicated composer.
- Two-stage fan-out.
- Failure mode taxonomy.
- CQRS boundary.

Minimum content:

- `docs/architecture.md`: explain why single JOIN disappears with database-per-service and define Client, Composer, Provider Services.
- `docs/implementation-approaches.md`: compare in-gateway composition and dedicated query service, including when to use which.
- `docs/order-details-walkthrough.md`: document endpoint, data sources, dependency graph, timeout budgets, required vs degradable dependencies, response contract.
- `docs/failure-modes.md`: slow service, dead service, inconsistent data, cascading failure, circuit breaker, bulkhead.
- `docs/cqrs-boundary.md`: explain why cross-service sorting/filtering/high-volume aggregation should move to CQRS/read models.
- `docs/runbook.md`: exact setup, start commands, curl commands for all scenarios, test commands.

- [ ] **Step 2: Update README**

Modify `README.md` so it includes:

```markdown
## Run

```bash
nvm use
corepack enable
pnpm install
pnpm dev
```

Open a second terminal for curl commands:

```bash
curl http://localhost:3000/orders/ord_8f3a2b/details
curl "http://localhost:3000/orders/ord_8f3a2b/details?scenario=delivery-slow"
curl "http://localhost:3000/orders/ord_8f3a2b/details?scenario=restaurant-down"
curl "http://localhost:3000/orders/ord_8f3a2b/details?scenario=payment-down"
curl "http://localhost:3000/orders/ord_8f3a2b/details?scenario=inconsistent-data"
```

## Verify

```bash
pnpm typecheck
pnpm test
pnpm build
```
```

- [ ] **Step 3: Commit docs**

Run:

```bash
git add README.md docs/architecture.md docs/implementation-approaches.md docs/order-details-walkthrough.md docs/failure-modes.md docs/cqrs-boundary.md docs/runbook.md
git commit -m "docs: explain api composition project"
```

## Task 7: End-To-End Verification

**Files:**
- Modify only if verification reveals a real bug.

- [ ] **Step 1: Run full static verification**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm typecheck
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm test
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm build
```

Expected: all pass.

- [ ] **Step 2: Start all services**

Run:

```bash
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm dev
```

Expected:

- Gateway listening on `http://localhost:3000`.
- Composer listening on `http://localhost:3001`.
- Provider services listening on `http://localhost:3002`.

- [ ] **Step 3: Run HTTP smoke checks**

In another terminal, run:

```bash
curl -s http://localhost:3000/health
curl -s http://localhost:3000/orders/ord_8f3a2b/details
curl -s "http://localhost:3000/orders/ord_8f3a2b/details?scenario=delivery-slow"
curl -s "http://localhost:3000/orders/ord_8f3a2b/details?scenario=restaurant-down"
curl -i "http://localhost:3000/orders/ord_8f3a2b/details?scenario=payment-down"
curl -s "http://localhost:3000/orders/ord_8f3a2b/details?scenario=inconsistent-data"
PATH=/Users/joudawad/.nvm/versions/node/v24.6.0/bin:$PATH pnpm --filter @apicomp/gateway smoke
```

Expected:

- Happy path returns order details with customer, payment, delivery, restaurant.
- `delivery-slow` returns 200 with delivery fallback and warning.
- `restaurant-down` returns 200 with restaurant fallback and warning.
- `payment-down` returns 503 with `PAYMENT_UNAVAILABLE`.
- `inconsistent-data` returns 200 with freshness metadata and inconsistency warning.
- smoke script passes.

- [ ] **Step 4: Stop dev server**

Stop the `pnpm dev` process cleanly with Ctrl-C.

- [ ] **Step 5: Commit any verification fixes**

If fixes were required:

```bash
git add <changed-files>
git commit -m "fix: stabilize api composition demo"
```

If no fixes were required, do not create an empty commit.

- [ ] **Step 6: Final git status**

Run:

```bash
git status --short
git log --oneline -10
```

Expected: clean working tree.

## Self-Review Checklist

- Spec coverage: gateway, dedicated composer, provider services, contracts, docs, scenarios, fallbacks, tests, and runbook are covered.
- Article coverage: JOIN loss, API Gateway distinction, in-gateway vs dedicated service, two-stage fan-out, failure modes, CQRS boundary, and trade-offs are represented.
- No stale microfrontend work appears in active implementation tasks.
- No Next.js dependency is used, avoiding the previous native package download bottleneck.
- Final handoff includes step-by-step usage instructions.
