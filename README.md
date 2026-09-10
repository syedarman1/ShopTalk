# ShopTalk

**A Shopify MCP server for conversational commerce operations, with schema-aware queries, multi-store aggregation, and confirmation-gated writes.**

[Interactive demo](https://shop-talk-pied.vercel.app) · [Backend](backend) · [Tests](backend/test) · [Setup](#run-it-yourself)

ShopTalk exposes seventeen tools over the Model Context Protocol (MCP), allowing an AI messaging client such as Poke to query Shopify sales, orders, inventory, customers, and payouts. Order cancellation/refunds and inventory adjustments use a separate proposal-and-confirmation workflow.

The Next.js demo uses sample data and runs independently of the backend. Connected-store operations use the MCP server and Shopify Admin GraphQL API.

## Architecture

```mermaid
flowchart TD
    User["Merchant / messaging client"] --> Poke["Poke: language interpretation"]
    Poke --> Auth["Authenticated MCP endpoint"]
    Auth --> Tools["Tool schemas + dispatch"]
    Tools --> Context["Store / tenant context"]
    Context --> Client["Shopify GraphQL client"]
    Client --> Shopify["Shopify Admin API"]
    Tools --> Pending["Pending-action map"]
    Pending --> Confirm["Code validation + single-use consumption"]
    Confirm --> Client
```

The transport creates a fresh MCP server per HTTP request and closes it with the response. Application caches and pending actions remain process-local; stateless transport does not imply a stateless application.

## Engineering decisions

| Concern | Implementation and rationale |
| --- | --- |
| Query validation | `run_query` parses a GraphQL abstract syntax tree and rejects non-query operations before execution. When schema introspection succeeds, local schema validation catches invalid fields and arguments. |
| Credential lifecycle | Self-hosted stores exchange client credentials for access tokens cached by store key, with an expiry margin. Authentication failures invalidate the cache and permit one refresh retry; HTTP 429 responses use bounded retries with increasing delays. |
| Aggregation correctness | Revenue and average order value are grouped by currency. Date windows use the store's IANA timezone, with a UTC fallback if lookup fails. Bounded result sets expose a `capped` flag. |
| Mutation lifecycle | A proposal stores an action under a tenant namespace and generated code. Confirmation removes the entry before execution and rejects expired codes. This prevents code reuse within that process. |
| Request isolation | Cloud requests bind store credentials and action namespaces through Node's `AsyncLocalStorage`, allowing the shared tool layer to resolve the current tenant across asynchronous calls. |
| Access control | The self-hosted endpoint accepts header credentials with a timing-safe comparison. Without a configured secret, it accepts only loopback connections. |
| Token storage | Cloud tokens use AES-256-GCM with a fresh initialization vector and authentication tag; the encryption key is supplied separately through environment configuration. |

## Tool surface

| Group | Tools |
| --- | --- |
| Store discovery | `list_stores`, `get_shop_info` |
| Sales and operations | `get_sales`, `get_daily_briefing`, `get_best_sellers`, `get_disputes`, `get_payouts`, `get_refunds` |
| Orders and catalog | `get_orders`, `get_order`, `search_products`, `search_customers` |
| Schema exploration | `get_schema`, `run_query` |
| Controlled writes | `propose_cancel_refund`, `propose_inventory_adjust`, `confirm_action` |

Fourteen tools are reads. Two stage a proposed write, and one confirms execution. Pending codes expire after 15 minutes. The client is expected to show the proposal and require the merchant to return its code; the server verifies the code, not the identity of a human author of a message.

## Code map

| Module | Responsibility |
| --- | --- |
| [backend/server.js](backend/server.js) | Express routing, MCP transport lifecycle, authorization, health endpoint |
| [backend/mcp-tools.js](backend/mcp-tools.js) | Tool registration and argument schemas |
| [backend/shopify.js](backend/shopify.js) | Token caching, GraphQL execution, query validation, data shaping, aggregation |
| [backend/actions.js](backend/actions.js) | Proposal storage, expiry, single-use confirmation, write executors |
| [backend/context.js](backend/context.js) | Asynchronous tenant context |
| [cloud/](cloud) | OAuth installation, tenant persistence, encrypted credentials, webhooks |
| [frontend/](frontend) | Next.js demonstration interface with deterministic sample data |

**Stack:** Node.js 22 · Express · MCP SDK · Zod · GraphQL · SQLite · Next.js 14 · React 18 · Tailwind CSS.

## Verification and limits

[CI](.github/workflows/ci.yml) runs backend, frontend, and cloud tests, plus the frontend production build. Tests exercise authentication, data transformations, action expiry/reuse, query validation, and tenant isolation. The [cloud HTTP integration test](cloud/test/mcp.test.js) sends requests through the real handler while mocking Shopify, checking that each tenant reaches its own token.

Sales queries currently read at most 250 orders per period; a `capped` result is partial. Pending actions are stored in memory and do not survive restarts or coordinate across replicas. Consuming a code before the upstream call prevents reuse, but does not provide durable exactly-once execution across network failures. These are explicit boundaries for the next iteration.

## ShopTalk Cloud

The cloud implementation reuses the backend tool layer with per-request tenant binding and encrypted token persistence. Public distribution remains in progress and depends on Shopify app configuration and protected-customer-data review.

See the [cloud design](docs/superpowers/specs/2026-07-08-cloud-multitenant-design.md), [privacy policy](PRIVACY.md), and [security policy](SECURITY.md). Cloud configuration is listed in [cloud/.env.example](cloud/.env.example); its SQLite database requires persistent storage.

## Run it yourself

**Requirements:** Node.js 22+, a Shopify store and app credentials, and an MCP client such as [Poke](https://poke.com). The frontend demo needs only Node.js.

### 1. Create a Shopify app (client-credentials)
1. In the Shopify **[Dev Dashboard](https://dev.shopify.com)**, create an app under your org.
2. Give it read scopes — `read_orders`, `read_products`, `read_customers`, plus `read_all_orders` for chargeback sweeps and history beyond the 60-day order window; add `write_orders`, `write_inventory`, `read_inventory`, `read_locations` only if you want the confirm-gated write tools (the payments scopes `read_shopify_payments_payouts`/`_accounts` enable `get_payouts`, but some Dev Dashboard app types won't grant `_accounts`) — and **release** the version.
3. Install it on your store and copy the **Client ID** and **Client Secret** (`shpss_…`).
4. Note your store's `*.myshopify.com` domain (Settings → Domains).

### 2. Configure & run the backend
Create `backend/.env` (gitignored — never commit it):
```
PORT=4000
# Single-quote the value so Node's --env-file parser keeps it intact.
SHOPIFY_STORES='[{"key":"main","label":"Main Store","shopDomain":"your-store.myshopify.com","clientId":"your_api_key","clientSecret":"shpss_xxx","apiVersion":"2026-01"}]'
# Shared secret for /mcp. Without it, the endpoint accepts loopback (local)
# requests only — set it to allow remote clients like Poke.
MCP_TOKEN=some-long-random-string
```
```bash
cd backend
npm ci
node --env-file=.env server.js   # http://localhost:4000
```
In a second terminal, from the repository root:

```bash
cd frontend
npm ci
npm run dev   # http://localhost:3000 (sample data)
```

Sanity-check against your real store (read-only): `cd backend && node --env-file=.env smoke.js`

### 3. Connect Poke
Add ShopTalk as an integration — via the CLI:
```bash
npx poke@latest login
npx poke@latest mcp add http://localhost:4000/mcp -n ShopTalk -k <MCP_TOKEN>   # local (tunnel for a public URL)
```
…or from Poke's web app (**Integrations → New**): paste the MCP Server URL and the
key. Either way Poke sends the key as an `Authorization: Bearer <token>` header on
every request, which ShopTalk validates against `MCP_TOKEN`; on connect it
discovers the tools automatically. Then just text Poke a question.

### 4. Optional: a morning briefing text
Poke can run scheduled automations. Once ShopTalk is connected, text Poke:

> "Every morning at 9, send me my ShopTalk daily briefing."

Poke will call `get_daily_briefing` on schedule and text you yesterday's sales,
anything unfulfilled, and what's running low on stock. **Opt-in by design:**
ShopTalk never sends anything on its own — no automation, no messages. You can
also just ask *"how's my store doing?"* any time.

### Deploy (always-on)
Deploy `backend/` to Railway/Render/Fly (Dockerfile included). Set `SHOPIFY_STORES`
and `MCP_TOKEN` as host env vars. Point Poke at `https://<host>/mcp` with
`-k <MCP_TOKEN>` — no tunnel, runs 24/7. Prefer an always-on host: MCP responses
stream over long-lived HTTP connections.

---

## Roadmap

ShopTalk is reads-by-default and confirm-gated for writes — and still growing. What's next:

- **More write actions** — cancel+refund and inventory adjustments shipped behind the propose→confirm ritual; order fulfillment and customer tagging are next, under the same one-time-code gate.
- **Deeper analytics** — sales trend charts (today `get_sales` returns the period total + order count; best-seller ranking shipped as `get_best_sellers`).
- **Flexible time ranges** — custom date ranges beyond the current `today` / `yesterday` / `7d` / `30d`.
- **Larger result windows** — paginate past the current single 250-order page (a `capped` flag already surfaces overflow).

## Tests

From the repository root, after installing each package's dependencies:

```bash
npm --prefix backend test
npm --prefix frontend test
npm --prefix cloud test
npm --prefix frontend run build
```

Cloud tests require both backend and cloud dependencies. See the [CI workflow](.github/workflows/ci.yml) for the complete isolated setup.

## License

MIT — see [LICENSE](LICENSE).
