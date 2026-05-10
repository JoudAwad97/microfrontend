# API Composition Concept Project Design

## Status

Approved for implementation planning on 2026-05-10.

This design supersedes the previous microfrontend Module Federation direction because `post/95-final.md` is the completed source article and it is about API Composition for microservices APIs.

## Source Context

Primary source: `post/95-final.md`.

The article explains the API Composition pattern: how to assemble a single client response from data scattered across multiple microservices after adopting database-per-service. It contrasts API Composition with SQL JOINs, API Gateway responsibilities, dedicated query services, and CQRS read models.

## Goals

- Build a compact runnable concept project that demonstrates API Composition.
- Keep the implementation focused on architecture and behavior, not a huge production platform.
- Show both composition placement options: in-gateway composition and dedicated query service.
- Demonstrate the Order Details walkthrough from the article.
- Show a two-stage fan-out where Customer Service depends on `customerId` from Order Service.
- Demonstrate required vs degradable downstream services.
- Demonstrate timeout budgets and partial fallback responses.
- Document failure modes: slow service, dead service, inconsistent data, cascading failure.
- Explain when API Composition is not enough and CQRS becomes the better read model.
- Include Mermaid diagrams in docs.
- Provide step-by-step local run instructions and verification commands.

## Non-Goals

- This is not a full distributed production system.
- This is not a real payment, delivery, restaurant, or customer backend.
- This will not implement real service discovery, Kubernetes, distributed tracing, or persistent databases.
- This will not deeply implement CQRS; it will explain the boundary and provide a small illustrative read-model shape.
- This will not keep the previous Next.js microfrontend/Module Federation implementation direction.

## Recommended Technical Shape

Use a TypeScript pnpm workspace with small HTTP services:

- `apps/gateway`: edge-facing API gateway simulation.
- `apps/order-details-composer`: dedicated query service that owns fan-out, timeouts, fallbacks, and response shaping.
- `apps/provider-services`: mock provider service process exposing Order, Customer, Payment, Delivery, and Restaurant endpoints.
- `packages/contracts`: shared request/response DTOs, failure-mode types, and service payload types.
- `docs`: architecture-first explanation with Mermaid diagrams.

The project should be runnable locally with one command and still allow each service to run independently.

## Runtime Architecture

```mermaid
flowchart TD
  Client[Client] --> Gateway[apps/gateway<br/>API Gateway]
  Gateway --> Composer[apps/order-details-composer<br/>OrderDetailsComposer]

  Composer --> Order[Order Service]
  Composer --> Payment[Payment Service]
  Composer --> Restaurant[Restaurant Service]
  Composer --> Delivery[Delivery Service]
  Composer --> Customer[Customer Service]

  ProviderProcess[apps/provider-services] -. hosts .-> Order
  ProviderProcess -. hosts .-> Payment
  ProviderProcess -. hosts .-> Restaurant
  ProviderProcess -. hosts .-> Delivery
  ProviderProcess -. hosts .-> Customer

  Contracts[packages/contracts] -. typed contracts .-> Gateway
  Contracts -. typed contracts .-> Composer
  Contracts -. typed contracts .-> ProviderProcess
```

The gateway routes and applies edge-style concerns. The composer aggregates. Provider services own their own data slices. The client sees one endpoint.

## Endpoint Shape

The main endpoint should be:

```text
GET /orders/:orderId/details
```

The gateway exposes the public endpoint and forwards to the dedicated composer. The composer returns a unified `OrderDetailsResponse`.

The composer should also expose a direct endpoint so readers can compare:

```text
GET /compose/orders/:orderId/details
```

## Data Model

Use a food-delivery Order Details example matching the article:

- Order Service: order metadata, status, line items, price breakdown, `customerId`.
- Customer Service: customer name, address, phone.
- Payment Service: payment method, transaction status, transaction ID.
- Delivery Service: driver name, GPS coordinates, ETA, tracking status.
- Restaurant Service: name, address, prep time.

The client response should use the article's stable contract shape:

```json
{
  "orderId": "ord_8f3a2b",
  "orderDate": "2025-11-14T18:32:00Z",
  "status": "IN_DELIVERY",
  "items": [{ "name": "Margherita Pizza", "quantity": 2, "price": 12.99 }],
  "total": 30.47,
  "customer": { "name": "Sarah Chen", "address": "42 Oak Avenue, Apt 7B", "phone": "+1-555-0142" },
  "payment": { "method": "VISA_4242", "status": "CAPTURED", "transactionId": "txn_9k4m2p" },
  "delivery": { "driverName": "Marcus", "currentLocation": { "lat": 40.7128, "lng": -74.0060 }, "eta": "2025-11-14T19:05:00Z", "status": "EN_ROUTE" },
  "restaurant": { "name": "Tony's Pizzeria", "address": "118 Main Street", "prepTime": 15 }
}
```

## Composition Flow

```mermaid
sequenceDiagram
  participant Client
  participant Gateway
  participant Composer
  participant Order
  participant Payment
  participant Restaurant
  participant Delivery
  participant Customer

  Client->>Gateway: GET /orders/:id/details
  Gateway->>Composer: route request
  par Stage 1
    Composer->>Order: GET /orders/:id
    Composer->>Payment: GET /payments?orderId=:id
    Composer->>Restaurant: GET /restaurants/by-order/:id
    Composer->>Delivery: GET /deliveries?orderId=:id
  end
  Order-->>Composer: order + customerId
  Composer->>Customer: GET /customers/:customerId
  Customer-->>Composer: customer
  Composer-->>Gateway: unified response
  Gateway-->>Client: order details JSON
```

The implementation should make the dependency graph visible in code:

- Stage 1 starts Order, Payment, Restaurant, and Delivery together.
- Customer starts as soon as Order returns.
- Payment and Order are required.
- Delivery, Restaurant, and Customer can degrade with documented fallbacks.

## Timeout And Fallback Policy

Use per-call timeout budgets inspired by the article:

- Order: 150ms, required.
- Payment: 200ms, required.
- Restaurant: 200ms, degradable.
- Delivery: 200ms, degradable.
- Customer: 100ms, degradable because it starts later.

Fallbacks:

- Order failure: return `503` with code `ORDER_UNAVAILABLE`.
- Payment failure: return `503` with code `PAYMENT_UNAVAILABLE`.
- Delivery failure: return delivery object with `status: "unavailable"` and a user-safe message.
- Restaurant failure: return restaurant object with `name: "Unknown"` and nullable fields.
- Customer failure: return customer object with `id`, null name/address/phone, and a degradation marker.

## Failure Mode Controls

The provider services should support scenario query params or headers so users can trigger failures:

```text
GET /orders/ord_8f3a2b/details?scenario=delivery-slow
GET /orders/ord_8f3a2b/details?scenario=payment-down
GET /orders/ord_8f3a2b/details?scenario=inconsistent-data
```

Minimum scenarios:

- `happy-path`: all providers respond.
- `delivery-slow`: delivery exceeds its budget and degrades.
- `restaurant-down`: restaurant returns failure and degrades.
- `payment-down`: payment fails and whole composition returns `503`.
- `inconsistent-data`: order and delivery statuses conflict, response includes freshness metadata.

The docs should explain circuit breakers and bulkheads. The code may include lightweight counters/semaphores if it stays compact, but documentation is enough for deep infrastructure concerns.

## In-Gateway Vs Dedicated Query Service

The runnable project should default to dedicated query service composition, because the article recommends extracting when orchestration becomes non-trivial.

Docs should still include an in-gateway composition example as a small code snippet and diagram:

```mermaid
flowchart TD
  Client --> Gateway[API Gateway<br/>Route + Auth + Compose]
  Gateway --> Order[Order Service]
  Gateway --> Customer[Customer Service]
  Gateway --> Payment[Payment Service]
```

Dedicated query service diagram:

```mermaid
flowchart TD
  Client --> Gateway[API Gateway<br/>Route + Auth]
  Gateway --> Composer[OrderDetailsComposer<br/>Compose Only]
  Composer --> Order[Order Service]
  Composer --> Customer[Customer Service]
  Composer --> Payment[Payment Service]
  Composer --> Delivery[Delivery Service]
  Composer --> Restaurant[Restaurant Service]
```

## Documentation Plan

Create docs that map directly to the article:

- `docs/architecture.md`: monolith JOIN vs database-per-service, composer actors, API Gateway distinction.
- `docs/implementation-approaches.md`: in-gateway composition vs dedicated query service and when to use each.
- `docs/order-details-walkthrough.md`: requirements, dependency graph, timeout budgets, merge contract.
- `docs/failure-modes.md`: slow service, dead service, inconsistency, cascading failure, circuit breakers, bulkheads.
- `docs/cqrs-boundary.md`: when cross-service sorting/filtering/aggregation means API Composition is not enough.
- `docs/runbook.md`: exact local setup, run, curl examples, and verification steps.

All architecture docs should include Mermaid diagrams, not only prose.

## Testing And Verification

Verification should prove behavior, not only compilation:

- Contract tests for merge functions and fallback response shapes.
- Composer tests for:
  - happy path response.
  - delivery timeout returns partial response.
  - payment failure returns `503`.
  - customer call starts after order dependency is available.
  - inconsistent data includes freshness metadata.
- HTTP smoke test proving `GET /orders/ord_8f3a2b/details` works through the gateway.
- Local run instructions tested from a fresh install.

## Step-By-Step User Handoff Requirement

Final handoff must include:

1. Install Node/pnpm requirements.
2. Install dependencies.
3. Start all services.
4. Call the happy path endpoint.
5. Call each failure scenario.
6. Run tests.
7. Explain where to read code and docs.

## Trade-Offs To Document

- API Composition is request-time aggregation, not SQL JOIN semantics.
- It gives eventual visibility, not a consistent snapshot.
- In-gateway composition is simple but can bloat the gateway.
- Dedicated query services are cleaner but add operational surface.
- Partial responses require explicit client contracts.
- Cross-service sorting/filtering/large aggregations are CQRS territory.

## Open Decisions Resolved

- Source of truth: `post/95-final.md`.
- Project direction: API Composition concept project.
- Previous microfrontend direction: superseded.
- Primary implementation approach: dedicated query service with gateway in front.
- Code depth: compact, runnable, architecture-first.
