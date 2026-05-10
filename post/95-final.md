# API Composition Pattern: How Senior Engineers Design Clean Microservices APIs

Five services. One product page.

In a monolith, you'd write a single SQL query with a few JOINs and call it a day. Customer data, order details, payment status, delivery tracking, restaurant info, all sitting in the same database, all returned in one round trip.

Then you decompose into microservices. Each service owns its own database. That single query? It doesn't exist anymore. Your data is scattered across five independent services with five separate data stores, and no shared transaction boundary connects them.

The client still expects one API call and one clean response. The question becomes: who stitches it all together?

That's the problem the **API Composition pattern** solves. This article covers the two implementation approaches, a full production walkthrough, and the failure modes most microservices tutorials conveniently skip.

## Why a Single JOIN Stops Working

In the monolith, the "Order Details" page is a solved problem. One database, one query:

```sql
SELECT o.*, c.name, c.address, p.status, p.method,
       d.driver_name, d.eta, r.name AS restaurant
FROM orders o
JOIN customers c ON o.customer_id = c.id
JOIN payments p ON p.order_id = o.id
JOIN deliveries d ON d.order_id = o.id
JOIN restaurants r ON r.id = o.restaurant_id
WHERE o.id = 123;
```

One round trip. One transaction boundary. Consistent data guaranteed by the database engine.

Then the team decomposes the monolith. Each service gets its own database (the **Database-per-Service** pattern). Order Service owns `orders`. Customer Service owns `customers`. Payment, Delivery, and Restaurant each own their respective tables. No shared schema. No cross-database JOINs.

That single query above? It's gone. Not deprecated. **Gone.**

The data still exists, but it's scattered across five independent stores that can't see each other. A client that used to make one API call now faces a question: who's responsible for assembling the response?

The diagram below shows the before and after: one query against a shared database versus a client calling five separate services.

[image_explain - Miro Modern style (Sub-Style B): pure white background, no grid.
SIGNATURE RULE: thick dark (~2-3px) rounded border on EVERY element.
Open Sans-style sans-serif, black text. Title Case labels.

LEFT SIDE (labeled "Monolith"): 
A single "Client" rounded rectangle (yellow #F5D44B, thick dark border) at top. 
One solid black arrow down to "Monolith API" rounded rectangle (lavender #C8B8E8, thick dark border). 
One solid black arrow down to a single "Shared Database" cylinder (peach #F0C8A0, thick dark border) containing small labels inside: "orders", "customers", "payments", "deliveries", "restaurants". 
Small annotation: "1 query, 1 round trip".

DASHED DARK VERTICAL LINE as center divider.

RIGHT SIDE (labeled "Microservices"):
A single "Client" rounded rectangle (yellow #F5D44B, thick dark border) at top.
FIVE solid black arrows fanning out from Client to five separate service boxes arranged horizontally below:
"Order Service" (light blue #C8D8F0, thick dark border),
"Customer Service" (lavender #C8B8E8, thick dark border),
"Payment Service" (peach #F0C8A0, thick dark border),
"Delivery Service" (light green #C8E8C8, thick dark border),
"Restaurant Service" (light pink #F5C8C8, thick dark border).
Each service has its own small cylinder database below it (matching pastel fill, thick dark border).
Small annotation: "5 calls, 5 round trips, no shared transaction".

No shadows, no gradients, no glow effects. Flat design throughout.]
**Caption:** The same data, split across five independent services. No single query can reach all of it anymore, and the client is left holding the bag.
**Alt:** Monolith single JOIN query versus microservices with five separate service databases showing data scatter problem

On the left, one request returns everything. On the right, the client is making five separate network calls, parsing five separate response formats, and handling five separate failure modes.

This creates three problems that compound fast:

**N+1 client calls.** The mobile app, the web dashboard, and the internal admin panel all need the same aggregated view. Each one independently calls the same five services, waits for all responses, and merges them client-side. That's 15 network calls across three clients for what used to be a single database query.

**Duplicated aggregation logic.** Every client team writes its own version of "call these services, merge these fields, handle these timeouts." The mobile team's merge logic drifts from the web team's. Bugs get fixed in one client and not the others. The response shape starts diverging across platforms.

**Tight coupling to internal service boundaries.** The client now knows that order data lives in Order Service, customer data lives in Customer Service, and payment data lives in Payment Service. If the team decides to merge two services or split one, every client has to change. The internal architecture has leaked into the client contract.

There's a subtler problem too. In the monolith, that JOIN ran inside a single transaction, giving you a consistent snapshot of the data at one point in time. In the microservices world, each service responds independently. Order Service might return data from 50ms ago while Delivery Service returns data from 200ms ago. There's no transaction boundary across services, which means **there's no consistency guarantee across the aggregated response.**

This is the broken assumption. Developers who come from monoliths subconsciously expect that assembling data from multiple sources will behave like a JOIN: consistent, atomic, all-or-nothing. It won't. And pretending it will is how you end up with an order page showing "Delivered" while the tracking map still shows the driver en route.

The pattern that solves this problem has a name: **API Composition.** And the first architectural decision you'll face is where the composition logic lives.

## Introducing the API Composition Pattern

The fix is straightforward in concept: instead of every client calling every service independently, you put a single component in the middle. That component receives one request from the client, fans it out to the downstream services, collects their responses, merges them into one payload, and sends it back.

That component is the **API Composer**.

### The Pattern Definition

The API Composition pattern has three actors:

- The **Client**: the consumer that needs a unified response. It doesn't know or care how many services contributed to the data.
- The **Composer**: the orchestrator that receives the client's request, dispatches calls to downstream services, and assembles the final response.
- The **Provider Services**: the downstream microservices that each own a slice of the data. `Order Service`, `Customer Service`, `Payment Service`, `Delivery Service`, `Restaurant Service`, each responding independently with its own payload.

The composer's job is narrow and specific: routing, parallel dispatch, response merging, timeout handling, and response shaping. It decides which services to call, in what order, and how to combine their outputs into the contract the client expects.

What the composer does **not** do is equally important. It doesn't own business logic. It doesn't mutate state across services. It doesn't replace an event-driven write path. If your composer is deciding whether a refund should be approved based on the payment status and the delivery state, it's doing too much. That logic belongs in a domain service, not an orchestrator.

**The composer is a read-path coordinator. The moment it starts making business decisions, you've built a distributed monolith with extra network hops.**

### How the Composer Orchestrates Calls

Not all composition is a flat fan-out. Some calls depend on the result of a previous call.

Consider the Order Details example. The composer needs data from five services, but `Customer Service` requires a `customerId`, and that `customerId` comes from the `Order Service` response. You can't call both in parallel. Order must return first.

This means the composer's call plan isn't a flat list. It's a **dependency graph**. Some compositions are a single parallel stage: fire all calls at once, wait for all responses. Others are a **directed acyclic graph (DAG)** with multiple stages: Stage 1 fires the independent calls in parallel, Stage 2 fires the calls that depend on Stage 1's results.

The composer also manages a **timeout budget**. If the client expects a response in 300ms, the composer can't give each downstream service 300ms. The budget has to be divided. Stage 1 might get 180ms. Stage 2 gets 100ms. That leaves 20ms for merging and response serialization. When a downstream service exceeds its individual timeout, the composer decides whether to fail the entire request or return a partial response with degraded data.

The diagram below shows the composer receiving a single client request and orchestrating the full fan-out across downstream services.

[image_explain - Miro Modern style (Sub-Style A): pure white background, no grid.
Clean Open Sans-style sans-serif font, all text black unless specified.

PRIMARY ENTITY: "API Composer" as orange (#F5A623) rounded rectangle, white bold text, center of diagram.
ENTRY POINT: "Client" as pale yellow (#FFF9C4) rounded rectangle, black text, top of diagram.
One solid black arrow from Client down to API Composer.

STEP CIRCLES: Orange numbered circles marking flow sequence.
① next to the Client→Composer arrow (labeled "Single Request").

PROVIDER SERVICES arranged horizontally below the Composer:
"Order Service" as light green (#A8E6CF) rounded rectangle, black bold text.
"Payment Service" as light green (#A8E6CF) rounded rectangle, black bold text.
"Restaurant Service" as light green (#A8E6CF) rounded rectangle, black bold text.
"Delivery Service" as light green (#A8E6CF) rounded rectangle, black bold text.

STAGE 1 GROUPING: Dashed-border rectangle around Order, Payment, Restaurant, Delivery services labeled "Stage 1 — Parallel" in bold italic orange text.

② next to the Composer→Stage 1 arrows. Four solid black arrows fan out from Composer to each Stage 1 service simultaneously.

"Customer Service" as light blue (#BBDEFB) rounded rectangle, black bold text, positioned below and slightly right of Order Service.

STAGE 2 GROUPING: Dashed-border rectangle around Customer Service labeled "Stage 2 — Dependent" in bold italic orange text.

③ Dashed black arrow from Order Service down to Customer Service (labeled "customerId").

RESPONSE FLOW: Four solid black arrows from Stage 1 services back up to Composer. One solid black arrow from Customer Service back up to Composer. All converging.

④ next to the Composer→Client return arrow. One solid black arrow from Composer back up to Client (labeled "Unified Response").

SIDE ANNOTATION: Small dashed-border box to the right of diagram with text:
"API Gateway (upstream)" in gray text,
"Handles: Auth, TLS, Rate Limiting" in smaller gray text,
thin dashed gray arrow pointing to the Composer box,
label: "Routes to Composer, does NOT compose" in gray italic.

No shadows, no gradients, no glow effects. Flat design throughout.]
**Caption:** The composer owns the fan-out logic: parallel where possible, sequential where data dependencies require it. The API Gateway sits upstream handling cross-cutting concerns, but the composition itself happens here.
**Alt:** API Composition pattern showing composer orchestrating parallel and sequential fan-out to five microservices

The side annotation in that diagram matters. The API Gateway routes the request to the composer, but the composer owns the orchestration logic, not the gateway. Which brings up the most common source of confusion.

### API Composition vs. API Gateway

An **API Gateway** handles cross-cutting concerns: authentication, rate limiting, TLS termination, request routing. It sits at the edge of your system and directs traffic. It *can* host composition logic, and in many teams it does, but API Gateway and API Composition are not the same concept.

The confusion happens because the boundary is blurry in practice. A team starts with a simple gateway that routes requests. Then someone adds a small aggregation ("just merge the order and customer responses, it's only two calls"). Then another. Then another. Six months later, the gateway contains business-aware composition logic for a dozen endpoints, it knows about order statuses and customer tiers, and deploying a routing change risks breaking the aggregation logic for the checkout page.

**API Composition is a data aggregation pattern. API Gateway is an infrastructure component.** One answers "how do I combine data from multiple services into one response?" The other answers "how do I manage traffic at the edge of my system?" They can coexist in the same deployment artifact, but conflating them is how teams end up with an unmaintainable gateway that does everything and owns nothing.

The cleanest mental model: the gateway **routes**, the composer **aggregates**. When those responsibilities live in the same code, you need clear internal boundaries. When they live in separate services, the boundary is architectural and harder to violate accidentally.

### API Composition vs. Data JOINs

Developers who've spent years writing SQL JOINs carry an implicit mental model into microservices: "I'm just combining data from multiple sources, it's basically a JOIN." It's not.

A SQL JOIN operates on **co-located data** within a single database engine. The engine guarantees ACID properties: you get a consistent snapshot of all tables at the same point in time. If the query fails partway through, nothing returns. It's atomic.

API Composition operates on **distributed data** with no shared transaction boundary. Each service responds from its own database, at its own pace, reflecting its own state at its own point in time. There are three guarantees you lose:

**No consistency guarantee.** `Order Service` might return data reflecting a state change from 50ms ago. `Delivery Service` might return data from 200ms ago. The composed response can contain data from different points in time: an order marked "delivered" alongside a tracking status showing "in transit."

**No atomicity.** If the third service call fails after the first two succeeded, you can't roll back the reads. The first two responses are already in memory. You either return partial data or fail the entire request, but you can't undo what you've already received.

**No isolation.** While the composer is collecting responses, the underlying data is changing. A payment might be refunded between the moment `Payment Service` responds and the moment the composed response reaches the client. There's no "lock" across services.

This reframe matters because developers who expect JOIN semantics from composition will design systems that assume consistency, and those systems will produce subtle, hard-to-debug data mismatches in production. API Composition gives you **eventual visibility** across services, not a consistent snapshot. Designing around that constraint, rather than pretending it doesn't exist, is what separates a working implementation from one that silently shows stale data.

## Two Implementation Approaches

You know what the composer does. Now the question is: where does it live?

There are two options, and the choice has real consequences for how your system evolves over the next two years. Pick wrong and you'll feel it in every deployment, every on-call rotation, and every new feature that touches the aggregation layer.

### In-Gateway Composition

The simplest approach: the API Gateway itself acts as the composer. The client hits one endpoint on the gateway, the gateway fans out to downstream services, merges the responses, and returns a single payload. No additional service to deploy. No new infrastructure. The composition logic lives right alongside routing, authentication, and rate limiting.

This works well when the composition is straightforward: two or three services, flat fan-out, no call dependencies between services. The gateway calls `Order Service` and `Customer Service` in parallel, takes the `order` object from one and the `customer` object from the other, merges them into a single response, and sends it back. The merge logic is a few lines of field mapping. Nothing more.

The advantages are real. There's zero additional network hop because the gateway is already in the request path. Composition adds latency only from the downstream calls themselves, not from an extra service-to-service hop. The gateway already handles auth, TLS termination, and rate limiting, so those cross-cutting concerns don't need to be replicated anywhere. For a small team running a handful of services, this is the path of least resistance: one artifact to deploy, one place to look when something breaks.

The diagram below shows composition logic living inside the gateway itself.

[image_explain - Miro Modern style (Sub-Style A): pure white background, no grid.
Clean Open Sans-style sans-serif font, all text black unless specified.

PRIMARY ENTITY: "API Gateway" as large orange (#F5A623) rounded rectangle, white bold text, center of diagram.
Inside the Gateway box, a dashed-border inner rectangle labeled "Composition Logic" in bold italic orange text, containing a small light blue (#BBDEFB) rounded rectangle labeled "Merge & Shape" in black text.

ENTRY POINT: "Client" as pale yellow (#FFF9C4) rounded rectangle, black text, top of diagram.
① Orange step circle next to solid black arrow from Client down to API Gateway.

PROVIDER SERVICES arranged horizontally below the Gateway:
"Order Service" as light green (#A8E6CF) rounded rectangle, black bold text.
"Customer Service" as light green (#A8E6CF) rounded rectangle, black bold text.
"Payment Service" as light green (#A8E6CF) rounded rectangle, black bold text.

② Orange step circle next to three solid black arrows fanning out from Gateway to all three services simultaneously.

③ Orange step circle next to three solid black arrows returning from services back up into the Gateway's "Composition Logic" dashed box.

④ Orange step circle next to solid black arrow from Gateway back up to Client (labeled "Unified Response").

SIDE ANNOTATION: Small dashed-border box to the right with warning icon and text in red-coral (#F06B6B):
"Warning Zone" in bold,
"Gateway now knows about order statuses, customer tiers, payment states..." in smaller text.
Thin dashed red arrow pointing at the "Composition Logic" box.

GATEWAY LABELS: Small gray text annotations along the left side of the Gateway box: "Auth ✓", "TLS ✓", "Rate Limit ✓", "Routing ✓" showing the cross-cutting concerns that already live there.

No shadows, no gradients, no glow effects. Flat design throughout.]
**Caption:** When the gateway owns composition, there's nothing new to deploy, but every new query pattern adds logic to the same artifact that handles all your routing.
**Alt:** In-gateway API composition showing gateway containing merge logic alongside auth and routing for three services

That warning annotation isn't theoretical. It's the trajectory every in-gateway composition follows if left unchecked.

The pattern starts innocently. One endpoint aggregates two services. Then another endpoint needs three. Then the product team asks for a mobile-optimized response that returns fewer fields. Then the admin dashboard needs aggregated counts. Each addition is small. Each one is "just a few lines." But six months in, the gateway contains composition logic for a dozen endpoints, it understands the difference between a `PENDING` and `PROCESSING` payment status, and it knows that premium customers get a different response shape than free-tier users.

**The gateway should route, not think.** When it starts making decisions based on the content of downstream responses (filtering orders by status, applying business rules to customer tiers, computing derived fields), you've turned your infrastructure component into a distributed monolith's brain. Every deployment to fix a routing rule now risks breaking the aggregation logic for the checkout page.

The warning signs that you've outgrown in-gateway composition:

- Testing composition logic requires spinning up the full gateway stack (auth, routing, TLS) just to verify a field mapping change. Integration tests become slow and brittle.
- Multiple client types need different response shapes for the same data. Mobile wants a lightweight payload. The web dashboard wants full detail. The admin API needs aggregated counts. Each one is another composition path in the gateway.
- Gateway deployments become high-risk events. A bug in the Order Details composition can take down routing for *all* endpoints because they share the same deployment artifact.
- The team that owns the query logic is different from the team that owns the gateway. Now you're coordinating deploys across teams for what should be an independent change.

When any of these appear, it's time for the second approach.

### Dedicated Query Service

Instead of embedding composition in the gateway, you extract it into a standalone microservice whose only responsibility is composing responses for a specific use case.

`OrderDetailsService`. `DashboardAggregator`. `CustomerProfileComposer`. Each one is a purpose-built service that owns zero data. It's a pure orchestrator. The API Gateway routes the request to this service, and the service handles the entire fan-out, merge, and response shaping.

The difference is architectural clarity. The gateway goes back to doing what it should: routing, auth, rate limiting. The composition logic lives in a service that can be deployed, tested, and scaled independently. When the mobile team needs a different response shape, they get their own composer (or a BFF, Backend-for-Frontend, which is this exact pattern applied per client type). When the query logic changes, only the query service deploys. The gateway doesn't move.

The diagram below shows the clean separation between gateway and composer.

[image_explain - Miro Modern style (Sub-Style A): pure white background, no grid.
Clean Open Sans-style sans-serif font, all text black unless specified.

TOP ROW:
"Client" as pale yellow (#FFF9C4) rounded rectangle, black text.
① Orange step circle next to solid black arrow from Client down to "API Gateway" as light gray (#E0E0E0) rounded rectangle, black bold text.
Small gray annotations inside Gateway box: "Auth", "TLS", "Rate Limit", "Route" showing it handles ONLY cross-cutting concerns.

MIDDLE ROW:
② Orange step circle next to solid black arrow from API Gateway down to "OrderDetailsService" as orange (#F5A623) rounded rectangle, white bold text, center.
Dashed-border rectangle around OrderDetailsService labeled "Composition Layer" in bold italic orange text.

BOTTOM ROW — PROVIDER SERVICES arranged horizontally:
"Order Service" as light green (#A8E6CF) rounded rectangle, black bold text.
"Customer Service" as light blue (#BBDEFB) rounded rectangle, black bold text.
"Payment Service" as light green (#A8E6CF) rounded rectangle, black bold text.
"Delivery Service" as light green (#A8E6CF) rounded rectangle, black bold text.

③ Orange step circle next to four solid black arrows fanning out from OrderDetailsService to all four provider services.

④ Orange step circle next to four solid black arrows returning from services back to OrderDetailsService.

⑤ Orange step circle next to solid black arrow from OrderDetailsService back up through API Gateway to Client (labeled "Unified Response").

SIDE-BY-SIDE COMPARISON: Small dashed-border box on the right side showing two mini diagrams stacked vertically:
Top mini: "In-Gateway" with small orange box containing both "Route" and "Compose" labels, with a ✗ mark.
Bottom mini: "Dedicated Service" with small gray box labeled "Route" with arrow to small orange box labeled "Compose", with a ✓ mark.
Label: "Separation of Concerns" in bold italic orange.

No shadows, no gradients, no glow effects. Flat design throughout.]
**Caption:** The gateway routes. The query service composes. Each can deploy, scale, and fail independently, which is the entire promise of microservices in the first place.
**Alt:** Dedicated query service pattern showing API Gateway routing to OrderDetailsService which fans out to four microservices

This approach has clear advantages. The composition logic is testable in isolation: mock the downstream services, verify the merge output, no gateway stack required. The service scales independently. If the Order Details page gets 10x more traffic than other endpoints, you scale `OrderDetailsService` without touching anything else. Each query service owns its own SLA, its own circuit breaker configuration per downstream dependency, and its own deployment cadence.

But there are real costs. Another service means another deployment pipeline, another set of health checks, another item on the monitoring dashboard, another thing that can fail at 3 AM. There's also an additional network hop. The request now goes Client → Gateway → Query Service → Provider Services instead of Client → Gateway → Provider Services. That extra hop adds latency, typically 1–5ms depending on your infrastructure.

The subtler risk is proliferation. Without discipline, you end up with dozens of thin query services, one per screen, one per client type, one per slightly-different aggregation need. Twenty services that each call three downstream services and merge a few fields. At that point the operational overhead overwhelms the architectural benefit.

**One generic composer that handles everything becomes complex. Many purpose-built composers stay simple but multiply your operational surface.** There's no free lunch. You're choosing where to accept the complexity.

### When to Use Which

Start with in-gateway composition. It's the right default for most teams starting out.

Graduate to a dedicated query service when any of these conditions appear:

1. **The composition logic exceeds ~50 lines of non-trivial code.** If you're writing conditional logic, multi-stage fan-out, or response transformations that require understanding business rules, it doesn't belong in the gateway.
2. **Multiple client types need different response shapes.** Mobile, web, and admin consuming the same underlying data but needing different payloads is the textbook trigger for extracting a composer, or multiple BFF services.
3. **Downstream calls have dependency ordering.** The moment you need data from Service A before you can call Service B, the composition has graduated from "simple merge" to "orchestration." That's a service's job, not a gateway's.
4. **The gateway team is different from the team that owns the query logic.** Cross-team coordination on a shared deployment artifact is a drag on velocity. Give each team its own deployable.

In practice, the most common production setup is a hybrid. The gateway handles trivial compositions (two services, flat merge, no dependencies). Dedicated query services handle the complex ones (multi-stage fan-out, conditional logic, client-specific response shaping). This isn't a compromise. It's the architecture recognizing that not all compositions are equally complex and treating them accordingly.

**The simplest approach that meets your query requirements is the right one.** Start simple. Extract when the pain is real, not when the architecture diagram would look cleaner.

## Step-by-Step Walkthrough: Order Details Page

Theory is useful. Shipping code is better. Let's build a real composition flow from requirements to response contract, using a food delivery app's "Order Details" screen as the running example.

This is the screen a customer opens after placing an order, the one that shows what they ordered, who's delivering it, where the driver is, and whether their payment went through. Every field on that screen comes from a different service. The client has no idea. That's the point.

### The Requirements

The Order Details screen pulls data from five services:

- **Order Service**: order metadata (timestamp, status), line items, price breakdown, `customerId` reference
- **Customer Service**: name, delivery address, contact number
- **Payment Service**: payment method, transaction status, transaction ID
- **Delivery Service**: driver name, current GPS coordinates, estimated arrival time
- **Restaurant Service**: restaurant name, address, average prep time

The mobile app makes **one** API call: `GET /orders/{orderId}/details`. The composer behind that endpoint calls all five services and returns a single JSON response.

The latency budget is **300ms at p95**. That's the total time from when the composer receives the request to when it sends the response. Every downstream call, every merge operation, every byte of serialization, all inside that 300ms window.

Not all data on this screen carries the same weight. Order metadata and payment status are **required**. If either service is down, the composer returns an error because there's no meaningful screen to render without them. The driver's current GPS coordinates are **nice-to-have**. If Delivery Service is slow or unavailable, the screen shows "Tracking temporarily unavailable" and the rest of the page renders normally. Restaurant details are similarly degradable: a missing restaurant name doesn't break the user experience.

This distinction between required and nice-to-have data isn't a product decision you make later. It's an architectural decision you make *now*, because it determines how your composer handles partial failures. Get this wrong and you'll either show broken pages when a non-critical service hiccups, or mask critical failures behind partial responses that look fine but contain stale data.

### Mapping the Call Dependency Graph

The first instinct is to fire all five calls in parallel. That would be the fastest approach, but it's not possible here.

Four of the five services can be called immediately with just the `orderId`: Order Service, Payment Service, Restaurant Service, and Delivery Service all accept `orderId` as their lookup key.

Customer Service is different. It needs a `customerId`, and that `customerId` lives inside the Order Service response. You can't call Customer Service until Order Service returns.

This creates a **two-stage fan-out**:

- **Stage 1 (parallel):** Fire requests to Order Service, Payment Service, Restaurant Service, and Delivery Service simultaneously. All four need only the `orderId`.
- **Stage 2 (dependent):** Once Order Service responds, extract `customerId` from the response and fire a request to Customer Service.

The critical optimization: Stage 2 doesn't wait for *all* of Stage 1 to complete. The moment Order Service responds, even if Payment, Restaurant, and Delivery haven't returned yet, the composer immediately fires the Customer Service call. The remaining Stage 1 responses continue arriving in parallel with the Stage 2 call.

The diagram below shows this two-stage dependency graph for the Order Details composition.

[image_explain - Miro Modern style (Sub-Style A): pure white background, no grid.
Clean Open Sans-style sans-serif font, all text black unless specified.

TOP: "Client" as pale yellow (#FFF9C4) rounded rectangle, black text.
① Orange step circle next to solid black arrow from Client down to "OrderDetailsComposer" as orange (#F5A623) rounded rectangle, white bold text.

STAGE 1 GROUPING: Large dashed-border rectangle below the Composer, labeled "Stage 1 — Parallel (orderId only)" in bold italic orange text. Contains four light green (#A8E6CF) rounded rectangles arranged horizontally:
"Order Service" | "Payment Service" | "Restaurant Service" | "Delivery Service"
② Orange step circle. Four solid black arrows fan out simultaneously from Composer to all four services.

STAGE 2 GROUPING: Smaller dashed-border rectangle below and to the right, labeled "Stage 2 — Dependent (needs customerId)" in bold italic orange text. Contains:
"Customer Service" as light blue (#BBDEFB) rounded rectangle, black bold text.

③ Orange step circle next to a curved dashed black arrow from "Order Service" down to "Customer Service", labeled "customerId" in monospace. This arrow originates from Order Service's response, not from the Composer, showing the data dependency.

④ Orange step circle next to a solid black curved arrow from Composer to Customer Service, labeled "fires immediately when Order responds" in small italic.

RESPONSE FLOW: Five solid black arrows returning from all five services converging back into the Composer.
⑤ Orange step circle next to solid black arrow from Composer back to Client, labeled "Unified Response (<300ms)".

TIMELINE BAR at the bottom: Horizontal gray (#E0E0E0) filled rectangle spanning diagram width. Labels showing approximate timing:
"0ms" at left, "~120ms Order responds → Stage 2 fires" in the middle, "~250ms all responses collected" three-quarters in, "300ms budget" at right edge marked with a red-coral (#F06B6B) vertical line.

No shadows, no gradients, no glow effects. Flat design throughout.]
**Caption:** Stage 2 fires the instant Order Service responds. It doesn't wait for the other three Stage 1 calls. This overlap is what keeps the total composition within the 300ms budget.
**Alt:** Two-stage fan-out dependency graph showing parallel Stage 1 calls and dependent Customer Service call triggered by Order response

That timeline bar at the bottom is the real constraint. The two-stage design means the Customer Service call starts at ~120ms instead of 0ms, which compresses its available time. If Order Service is slow, Customer Service gets squeezed, and if the combined time exceeds 300ms, you're over budget. This is why the dependency graph isn't just architectural documentation; it's a latency planning tool.

### The Composition Flow

Here are the eight concrete steps the composer executes from request to response:

**Step 1: Receive the request.** `GET /orders/123/details` arrives at `OrderDetailsComposer`. The router has already passed through the API Gateway, which handled authentication and rate limiting upstream.

**Step 2: Validate.** Check that `orderId` is a valid format (UUID, numeric, whatever your convention). Extract the auth context: the calling user must be the order owner or an admin. If multi-tenant, extract the tenant ID from the token. Reject invalid requests before making a single downstream call.

**Step 3: Stage 1 parallel fan-out.** Fire four simultaneous requests:
- `Order Service: GET /orders/123`
- `Payment Service: GET /payments?orderId=123`
- `Restaurant Service: GET /restaurants/{restaurantId}?orderId=123`
- `Delivery Service: GET /deliveries?orderId=123`

Each call gets its own timeout wrapper. Order Service gets **150ms** (it's on the critical path for Stage 2). Payment, Restaurant, and Delivery each get **200ms** (they have no dependents, so they can use more of the budget).

**Step 4: React to the first critical response.** Responses arrive asynchronously. The composer doesn't wait for all four to return before doing anything. The moment Order Service responds, extract `customerId` from the payload and immediately fire the Stage 2 call. The other three Stage 1 responses continue collecting in the background.

**Step 5: Stage 2 dependent call.** Call `Customer Service: GET /customers/{customerId}` with a **100ms timeout**. This is tighter than Stage 1 timeouts because Stage 2 started later and the remaining latency budget is smaller.

**Step 6: Handle partial failures.** As responses arrive (or don't):
- **Order Service timed out or returned 5xx** → fail the entire composition. Return `503 Service Unavailable` to the client. There's no meaningful response without order data.
- **Payment Service timed out** → fail the entire composition. Payment status is required.
- **Delivery Service timed out** → set `delivery` field to `{"status": "unavailable", "message": "Tracking temporarily unavailable"}`. The rest of the page renders normally.
- **Restaurant Service timed out** → set `restaurant` field to `{"name": "Unknown", "address": null}`. Degraded but usable.
- **Customer Service timed out** → degrade: use the `customerId` and omit the name/address, or use cached data if available.

**Step 7: Merge responses.** Combine all successful responses (and fallbacks for failed ones) into the final response shape. This is where field mapping happens. The internal field names from each service may not match the client contract. `Order Service` might return `created_at`, but the client contract specifies `orderDate`. The merge function owns this translation.

**Step 8: Return to client.** Serialize the merged response, set appropriate cache headers (if any part of the response is cacheable), and return. Total elapsed time: under 300ms if everything worked; under 300ms with degraded data if nice-to-have services failed.

The steps above describe the orchestration logic. The next section shows what this looks like in code.

### The Code

Here's simplified pseudocode showing the two-stage parallel dispatch with timeout wrappers. This is language-agnostic but reads like TypeScript:

```
async function getOrderDetails(orderId: string): Promise<OrderDetailsResponse> {
  // Stage 1 — fire four calls in parallel
  const [orderResult, paymentResult, restaurantResult, deliveryResult] = 
    await Promise.allSettled([
      withTimeout(orderService.getOrder(orderId), 150),
      withTimeout(paymentService.getPayment(orderId), 200),
      withTimeout(restaurantService.getRestaurant(orderId), 200),
      withTimeout(deliveryService.getDelivery(orderId), 200),
    ]);

  // Order is required — fail fast if missing
  if (orderResult.status === 'rejected') {
    throw new CompositionError('ORDER_UNAVAILABLE', 503);
  }
  const order = orderResult.value;

  // Payment is required
  if (paymentResult.status === 'rejected') {
    throw new CompositionError('PAYMENT_UNAVAILABLE', 503);
  }
  const payment = paymentResult.value;

  // Stage 2 — dependent call, fires immediately after Order resolves
  const customerResult = await withTimeout(
    customerService.getCustomer(order.customerId), 
    100
  ).catch(() => null);

  // Extract successful responses, apply fallbacks for nice-to-have
  const restaurant = restaurantResult.status === 'fulfilled' 
    ? restaurantResult.value 
    : { name: 'Unknown', address: null };

  const delivery = deliveryResult.status === 'fulfilled' 
    ? deliveryResult.value 
    : { status: 'unavailable', message: 'Tracking temporarily unavailable' };

  const customer = customerResult ?? { 
    id: order.customerId, 
    name: null, 
    address: null 
  };

  return mergeOrderDetails(order, customer, payment, delivery, restaurant);
}
```

`Promise.allSettled` collects all results including failures, so we can apply selective fallbacks instead of failing the entire request because one non-critical service was slow. `Promise.all` would reject the moment any single call fails.

The `withTimeout` wrapper races each service call against a deadline:

```
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new TimeoutError(`Exceeded ${ms}ms`)), ms)
  );
  return Promise.race([promise, timeout]);
}
```

And the merge function translates internal service field names into the client contract:

```
function mergeOrderDetails(
  order: OrderResponse,
  customer: CustomerResponse,
  payment: PaymentResponse,
  delivery: DeliveryResponse,
  restaurant: RestaurantResponse
): OrderDetailsResponse {
  return {
    orderId: order.id,
    orderDate: order.created_at,
    status: order.status,
    items: order.line_items.map(item => ({
      name: item.product_name,
      quantity: item.qty,
      price: item.unit_price,
    })),
    total: order.total_amount,
    customer: {
      name: customer.name,
      address: customer.address,
      phone: customer.phone ?? null,
    },
    payment: {
      method: payment.payment_method,
      status: payment.transaction_status,
      transactionId: payment.txn_id,
    },
    delivery: {
      driverName: delivery.driver_name ?? null,
      currentLocation: delivery.gps_coords ?? null,
      eta: delivery.estimated_arrival ?? null,
      status: delivery.status,
    },
    restaurant: {
      name: restaurant.name,
      address: restaurant.address,
      prepTime: restaurant.avg_prep_minutes ?? null,
    },
  };
}
```

The merge function is a straightforward field translation layer. Internal names (`created_at`, `txn_id`, `gps_coords`, `avg_prep_minutes`) become the client contract names (`orderDate`, `transactionId`, `currentLocation`, `prepTime`).

Notice the Stage 2 call (`customerService.getCustomer`) fires as a separate `await` after the parallel Stage 1 block. This is where the two-stage pattern materializes in code. And every fallback object matches the same shape as a successful response, with `null` values for missing fields. The client never receives a response with missing keys, only keys with `null` values.

### The Response Contract

Here's the actual JSON shape the client receives:

```json
{
  "orderId": "ord_8f3a2b",
  "orderDate": "2025-11-14T18:32:00Z",
  "status": "IN_DELIVERY",
  "items": [
    { "name": "Margherita Pizza", "quantity": 2, "price": 12.99 },
    { "name": "Garlic Bread", "quantity": 1, "price": 4.49 }
  ],
  "total": 30.47,
  "customer": {
    "name": "Sarah Chen",
    "address": "42 Oak Avenue, Apt 7B",
    "phone": "+1-555-0142"
  },
  "payment": {
    "method": "VISA_4242",
    "status": "CAPTURED",
    "transactionId": "txn_9k4m2p"
  },
  "delivery": {
    "driverName": "Marcus",
    "currentLocation": { "lat": 40.7128, "lng": -74.0060 },
    "eta": "2025-11-14T19:05:00Z",
    "status": "EN_ROUTE"
  },
  "restaurant": {
    "name": "Tony's Pizzeria",
    "address": "118 Main Street",
    "prepTime": 15
  }
}
```

Five services contributed to this response. The client sees none of that complexity. It sees one endpoint, one request, one JSON object.

**The response contract is the composer's product. It should be versioned, documented, and treated like a public API, because to the client, it is one.**

When `Delivery Service` adds a new field (say, `driver_photo_url`), the composer decides whether to expose it. The client contract doesn't change without a version bump. This decoupling means any downstream service can evolve its response schema without breaking mobile apps that haven't updated yet. The composer absorbs the change internally and decides when (or if) to surface it.

If you need to support multiple contract versions simultaneously (v1 without `driver_photo_url`, v2 with it), the composer handles that through content negotiation (an `Accept` header or API version path prefix). The downstream services remain unaware. They return their data. The composer shapes it.

This is the full power of the pattern in practice: the client gets a stable, versioned contract. The downstream services evolve independently. The composer sits in the middle, absorbing change from both directions, and neither side needs to know about the other.

## When Composition Fails: Failure Modes and Strategies

The walkthrough above assumed things mostly work. Production doesn't extend that courtesy. In a distributed system, the question isn't *if* a downstream service fails. It's which one fails first and how badly it takes the composer down with it.

The code from the previous section already handles the simple case: a service times out, the composer slots in a fallback. But there are four distinct failure modes, and each one requires a different strategy. Getting the taxonomy wrong means building the wrong resilience.

### Failure Mode 1: The Slow Service

Delivery Service doesn't crash. It responds, just slowly. Instead of its usual 80ms, it starts taking 900ms. The request technically succeeds, but it blows past the composer's 300ms budget every time.

This is the most common failure mode in production, and the most insidious, because monitoring dashboards show zero errors. Everything returns `200 OK`. The service is technically healthy. But the composer is now consistently late, and the client is timing out on its end.

**The mitigation is per-call timeouts with aggressive budgets.** Delivery Service gets a 200ms timeout, not because that's how long it *should* take, but because that's how long the composer can afford to wait. When the timeout fires, the composer treats it identically to a failure: slot in the fallback, return the partial response, move on. The slow service never gets to hold the entire composition hostage.

### Failure Mode 2: The Dead Service

Restaurant Service returns `503` on every request. It's not slow. It's gone.

The naive approach is to retry. The smart approach is to stop calling it entirely for a while. This is where **circuit breakers** earn their reputation.

A circuit breaker tracks consecutive failures. After a threshold (say, 5 failures in 30 seconds), the circuit "opens," and all subsequent calls to Restaurant Service are short-circuited immediately without making the network request. The composer returns the fallback without spending a single millisecond waiting for a response it knows won't come. After a cooldown period, the circuit moves to "half-open" and lets one probe request through. If the probe succeeds, the circuit closes and normal traffic resumes.

The key decision here: **does a dead nice-to-have service return a partial response, or does the entire composition fail?** This depends on the classification you made in the requirements phase. Restaurant data is degradable: return `{"name": "Unknown"}` and let the page render. Payment data is required: if Payment Service is dead, the composer returns `503` to the client. There's no meaningful order details screen without payment status.

**Partial response contracts formalize this.** Document which fields are guaranteed-present and which may be `null` under degradation. The client renders accordingly: a `null` restaurant name shows a placeholder, not a crash.

### Failure Mode 3: Data Inconsistency Across Services

Order Service says the order status is `DELIVERED`. Delivery Service says the driver is `EN_ROUTE`. Both returned `200 OK`. Both are telling the truth, from their own perspective, at their own point in time.

This happens because there's no distributed transaction binding these reads together. Order Service processed the delivery confirmation event 200ms ago. Delivery Service hasn't consumed it yet. The composer just stitched two snapshots from different moments in time into one response.

**You cannot fix this at the composer level.** The composer doesn't own business logic. It can't decide which service is "more correct." What it *can* do is add metadata. Include a `dataFreshness` or `lastUpdated` timestamp from each service in the response. Let the client (or a downstream consumer) reason about staleness. If the `delivery.lastUpdated` is 30 seconds behind `order.lastUpdated`, the client can show a "Refreshing delivery status…" indicator instead of displaying contradictory information side by side.

The deeper fix lives in your event pipeline: reducing the propagation delay between services so snapshots are closer together. But the composer's job is to surface the inconsistency honestly, not pretend it doesn't exist.

### Failure Mode 4: Cascading Failures

Delivery Service is slow, taking 2 seconds per request. The composer's thread pool has 50 threads. Each composition request now holds a thread for 2 seconds waiting on Delivery Service instead of the usual 80ms. At 25 requests per second, the thread pool fills in 2 seconds. Now every composition request, including ones that don't even need Delivery Service, is queued. The composer becomes unresponsive. The API Gateway's health check fails. Traffic reroutes. The entire order details endpoint is down because one non-critical service got slow.

One sick downstream service just took out the entire composer. This is a cascading failure.

**Bulkhead isolation prevents this.** Instead of a single shared thread pool for all downstream calls, the composer allocates separate pools (or semaphores) per downstream service. Delivery Service gets a pool of 10 threads. When those 10 are all occupied waiting on slow responses, the 11th request to Delivery Service gets an immediate rejection (fallback, not queue). The other 40 threads remain available for Order, Payment, Customer, and Restaurant calls. The slow service is quarantined. The healthy services are unaffected.

Combined with the circuit breaker from Failure Mode 2, the defense works in layers: the bulkhead caps how many threads a slow service can consume, and the circuit breaker stops calling it entirely once failures cross the threshold. The composer stays responsive even when individual providers are falling apart.

**This is the section that separates production-grade composition from tutorial code.** The `Promise.allSettled` pattern from the walkthrough handles the happy path of partial failures. But thread pool exhaustion, cascading timeouts, and cross-service inconsistency require infrastructure-level patterns (circuit breakers, bulkheads, per-call budgets) that operate below the application logic. Build them in from the start. Retrofitting resilience after the first cascading outage is always more expensive.

## When API Composition Isn't Enough

Everything above works when the client asks a simple question: "Give me the details for order 123." The composer fetches data from multiple services, merges it, returns one response. Clean.

But watch what happens when the question changes.

"Show me the 20 most recent orders, sorted by delivery ETA." Order data lives in Order Service. Delivery ETAs live in Delivery Service. To sort by ETA, the composer needs to fetch *all* orders first, then fetch *all* their ETAs, then sort the combined result in memory, then return the top 20. If the customer has 500 orders, the composer just pulled 500 records from two services to return 20.

That's not composition. That's a distributed query engine built out of duct tape.

Three patterns signal that you've outgrown API Composition:

**Cross-service sorting and filtering.** Any query that sorts or filters on a field owned by a different service forces the composer to fetch entire datasets before applying the logic. Pagination breaks: you can't ask Order Service for "page 3" when the sort key lives in Delivery Service. The composer has to fetch everything, sort locally, then paginate the merged result. At small scale this works. At 10,000 orders it doesn't.

**High data volumes in the aggregation.** API Composition works when each downstream call returns a bounded, small payload: one order, one customer, one payment. When the composition requires joining hundreds or thousands of records across services, the in-memory merge becomes a bottleneck. Network transfer alone can blow past your latency budget before the merge logic even starts.

**Complex aggregations.** "Average delivery time per restaurant this month." "Revenue by customer segment for Q1." These require scanning large datasets, grouping, and computing, operations that belong in a database query planner, not in application code stitching HTTP responses together.

When you hit any of these walls, the answer is **CQRS (Command Query Responsibility Segregation)**. The core idea: stop trying to compose reads at query time. Instead, listen to domain events from each service and build a **denormalized read model**, a pre-joined, pre-sorted, query-optimized view that already contains the data your clients need. The composer disappears. The read model serves the query directly.

API Composition aggregates data at request time. CQRS pre-aggregates it at write time. That's the line.

This article won't deep-dive CQRS (it deserves its own treatment). But knowing where API Composition stops and CQRS starts is the architectural judgment that separates a clean system from one that's slowly drowning in workaround code. Start with composition. Graduate to CQRS when the queries demand it.

## Tradeoffs at a Glance

Three approaches. Each trades simplicity for capability.

| | **In-Gateway Composition** | **Dedicated Query Service** | **CQRS (Read Model)** |
|---|---|---|---|
| **Complexity** | Low: composition lives alongside routing, no extra service | Medium: separate service to deploy and monitor | High: event listeners, denormalized store, eventual consistency |
| **Latency** | Lowest: no additional network hop beyond the gateway | One extra hop: gateway → query service → providers | Lowest for reads: pre-built view, single query. Higher write-path overhead |
| **Data Freshness** | Real-time: always fetches live from providers | Real-time: same as in-gateway, just routed differently | Eventually consistent: read model lags behind source events |
| **Cross-Service Queries** | No: can't sort or filter on fields from different services | No: still limited to request-time aggregation | Yes: the read model is pre-joined, sort and filter freely |
| **When to Use** | 2–3 services, flat fan-out, simple field merging | Complex orchestration, call dependencies, multiple client shapes | Cross-service sorting, filtering, aggregations over large datasets |

The decision framework is straightforward.

**Start with in-gateway composition.** If you're merging responses from a few services with no call dependencies and no business logic in the aggregation, keep it in the gateway. Zero operational overhead.

**Graduate to a dedicated query service** when composition logic exceeds trivial field merging, downstream calls depend on each other, different clients need different response shapes, or the gateway team isn't the team that owns the query logic. This is the most common production setup for non-trivial applications.

**Move to CQRS** when you need queries that API Composition structurally cannot serve: sorting across service boundaries, filtering on fields owned by different services, or computing aggregations over large datasets. This isn't an upgrade. It's a different architecture. Adopt it deliberately, not reactively.

**The simplest composition approach that meets your query requirements is the right one.** Over-engineering the read path creates more problems than a slow query ever will.

## Conclusion

The API Composition pattern solves one specific problem: assembling a single response from data scattered across multiple services. Start with in-gateway composition, graduate to a dedicated query service when orchestration gets complex, and move to CQRS when you need queries that request-time aggregation structurally cannot serve.

**The simplest composition approach that satisfies your query requirements is the right one. Everything else is premature architecture.**

What's your team's current approach to cross-service data aggregation, and at what point did you realize you needed something different?

---

*If this was useful, consider [following me on Medium](https://medium.com/@joudwawad/subscribe) or subscribing to [my Substack](https://joudawad.substack.com/) for more deep dives into distributed systems and microservices patterns.*
