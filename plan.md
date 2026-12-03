# Hardware Online Pasal - Comprehensive Project Plan

## 🎯 Project Vision

**Hardware Online Pasal** is a hyperlocal hardware marketplace connecting customers with local hardware shops, enabling same-day delivery through a network of riders. Built as a full-stack platform with web (Next.js) and mobile (Expo/React Native) applications.

---

## 📋 Core Goals & Requirements

### 1. **Multi-Role Platform**
| Role | Primary Functions |
|------|-------------------|
| **Customer** | Browse hardware products, search nearby shops, cart/checkout, order tracking, loyalty rewards, reviews |
| **Vendor/Shop Owner** | Shop application, inventory management, order processing, revenue tracking, product submissions |
| **Rider** | Delivery assignments, navigation, pickup/delivery workflow, earnings tracking |
| **Admin** | Dashboard analytics, shop/rider approval, order management, payments/commissions, user management |

### 2. **Core Marketplace Features**

#### 🛒 Customer Experience
- [x] **Product Discovery**: Category browsing, search with filters, nearby shop detection
- [x] **Shopping Cart**: Persistent cart, quantity management, price calculation
- [x] **Checkout Flow**: Address selection, COD payment, order confirmation
- [x] **Order Tracking**: Real-time status (pending → confirmed → preparing → ready_for_pickup → picked_up → out_for_delivery → delivered)
- [x] **Order History**: Past orders with details, reorder capability
- [x] **Wishlist/Favorites**: Save products for later
- [x] **Reviews & Ratings**: Post-delivery reviews with photos
- [x] **Loyalty Program**: Points earning/redemption, tier system

#### 🏪 Vendor/Shop Management
- [x] **Shop Application**: Multi-step onboarding with verification
- [x] **Dashboard**: KPIs (orders, revenue, conversion), real-time metrics
- [x] **Order Management**: Accept/reject, status updates, bulk actions
- [x] **Inventory Management**: 
  - Catalog products with per-shop pricing/stock
  - Low stock alerts
  - Bulk import (CSV/Excel)
- [x] **Product Submissions**: Request new catalog items for admin approval
- [x] **Revenue & Payouts**: Commission tracking, payout requests, history
- [x] **Multi-shop Support**: Switch between owned shops

#### 🚚 Rider/Delivery Network
- [x] **Rider Application**: Vehicle info, documents, background check
- [x] **Dashboard**: Status toggle (online/offline/available/busy), earnings
- [x] **Delivery Workflow**: 
  - Order offer → Accept/Decline
  - Pickup (with location verification)
  - Navigation to customer
  - Delivery proof (photo, signature, OTP)
  - COD collection tracking
- [x] **Route Optimization**: Multi-stop route planning
- [x] **Earnings**: Per-delivery incentives (2% of margin), total earnings tracking
- [x] **Offline Mode**: Queue actions when offline, sync when online

#### 👑 Admin Panel
- [x] **Dashboard**: Real-time metrics, charts (revenue trends, order status, top shops)
- [x] **Shop Management**: List, filter, approve/reject applications, view details
- [x] **Order Management**: Overview, filter, manual rider assignment
- [x] **Rider Management**: Applications, approval, performance tracking
- [x] **Payments & Commissions**: COD verification, vendor payouts, rider incentives
- [x] **User Management**: Role assignment, account status
- [x] **Settings**: Platform configuration, commission rates, notification templates
- [x] **Export/Reports**: CSV exports for all entities
- [x] **Monitoring**: Sentry integration, error tracking, performance metrics

### 3. **Technical Architecture**

#### Backend (Supabase/PostgreSQL)
- [x] **Database Schema**: Production schema and local migrations synchronized, with RLS policies and generated TypeScript types
- [x] **Canonical Marketplace Model**: Vendor inventory uses `vendors` and `vendor_products`; customer delivery addresses use `addresses`
- [x] **Schema Type Safety**: Production-generated `src/types/database.ts`, extended with types for branch-only migration functions
- [x] **Authentication**: Supabase Auth (email/password, magic links, OAuth)
- [x] **Real-time**: Order status, delivery tracking, notifications
- [x] **Edge Functions**: Push notifications, payment processing, webhooks
- [x] **Storage**: Product images, delivery proofs, documents
- [x] **RPC Functions**: 70 functions in the production-generated database types

The production schema baseline was synchronized on 2026-12-02. That migration history matched production at that time. The new multi-vendor checkout and retention migration is branch-only and has not been deployed; production and branch migration histories will differ until its separately approved deployment. The unused `customer_addresses` table was removed after confirming it had no rows or database dependents; `addresses` is the canonical address table.

#### Web App (Next.js 15 + React 19)
- [x] **App Router**: Server Components, Server Actions, Middleware
- [x] **Authentication**: SSR auth with middleware protection
- [x] **State Management**: React Context + Server Components
- [x] **UI**: Tailwind CSS 4, Recharts, custom components
- [x] **Responsive UX**: Shared storefront, checkout, account, vendor, rider, and admin layouts with keyboard focus states and mobile admin navigation
- [x] **Performance**: Streaming, Suspense, optimized images

#### Mobile App (Expo + React Native)
- [x] **Expo Router**: File-based routing with tabs
- [x] **Customer UX**: Shared touch-friendly controls, clearer home discovery, and a More screen that keeps secondary tools reachable
- [x] **Native Features**: Camera (delivery proof), Maps/Navigation, Push Notifications
- [x] **Offline Support**: AsyncStorage queue, background sync
- [x] **Platform Specific**: iOS/Android optimized builds

#### DevOps & Quality
- [ ] **Testing**: Playwright E2E suites are configured for vendor, admin, rider, customer, and cross-role flows; execution requires a dedicated isolated Supabase project
- [x] **CI/CD**: GitHub Actions workflow
- [x] **Monitoring**: Sentry (error tracking, performance)
- [x] **Type Safety**: TypeScript strict mode across all packages

Checklist status records source implementation. Production readiness, external service setup, and release verification are tracked separately below.

---

## 🏗️ Detailed Architecture Specifications

### 3.1 System Topology
```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            CLIENT LAYER                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────────────┐  │
│  │   Next.js Web    │  │  Expo Mobile     │  │   Admin Dashboard        │  │
│  │   (Vercel Edge)  │  │  (EAS Build)     │  │   (Vercel Edge)          │  │
│  └────────┬─────────┘  └────────┬─────────┘  └────────────┬─────────────┘  │
└───────────┼────────────────────┼──────────────────────────┼────────────────┘
            │                    │                          │
            ▼                    ▼                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         API GATEWAY / EDGE                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│  • Next.js Middleware (auth, rate-limit, geo)                               │
│  • Vercel Edge Functions (lightweight auth checks)                          │
│  • CORS, CSP, Security Headers                                              │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        APPLICATION LAYER (Supabase)                          │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────────┐  │
│  │   PostgREST  │ │   Realtime   │ │   Auth       │ │  Edge Functions  │  │
│  │  (REST API)  │ │  (WebSocket) │ │  (JWT/OAuth) │ │  (Deno/TypeScript)│  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └────────┬─────────┘  │
└─────────┼────────────────┼────────────────┼──────────────────┼────────────┘
          │                │                │                  │
          ▼                ▼                ▼                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DATA LAYER (PostgreSQL)                            │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │  Tables (42) + Indexes + RLS Policies                               │   │
│  │  RPC Functions (70) + Triggers + Materialized Views (future)         │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│  ┌──────────────────┐ ┌──────────────────┐ ┌────────────────────────────┐  │
│  │  Supabase Storage│ │  pg_cron Jobs    │ │  Logical Replication       │  │
│  │  (S3-compatible) │ │  (Scheduled RPC) │ │  (Analytics/Read Replica)  │  │
│  └──────────────────┘ └──────────────────┘ └────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Request Flow Patterns

#### Pattern A: Server Component (SSR) - Public Data
```
Browser → Vercel Edge → Next.js Server Component → PostgREST → PostgreSQL
                ↓                                           ↑
           Cache (ISR) ◄──────────────────────────────────┘
```
- **Use**: Homepage, category pages, product listings
- **Cache**: `next: { revalidate: 60 }` or `no-store` for dynamic
- **Auth**: None required (public read policies)

#### Pattern B: Server Component (SSR) - Protected Data
```
Browser → Middleware (auth check) → Next.js Server Component → PostgREST (with JWT) → PostgreSQL (RLS)
```
- **Use**: Dashboard, orders, account pages
- **Auth**: Middleware validates session, injects JWT into PostgREST headers
- **RLS**: Enforced at database level

#### Pattern C: Client Component - Interactive Data
```
Browser → React Client Component → Supabase JS Client → PostgREST/Realtime → PostgreSQL
```
- **Use**: Cart, real-time tracking, chat, maps
- **Auth**: `createBrowserClient()` with auto-refresh
- **Realtime**: Subscribe to `orders`, `delivery_assignments` changes

#### Pattern D: Server Action - Mutations
```
Browser (form submit) → Next.js Server Action → Supabase Admin Client (service_role) → PostgreSQL (bypass RLS)
```
- **Use**: Order placement, status updates, admin actions
- **Auth**: Server Action validates session, uses service_role for trusted mutations
- **Audit**: Automatic via database triggers

#### Pattern E: Edge Function - Async/Background
```
Event (DB trigger, cron, webhook) → Supabase Edge Function → External APIs / Database
```
- **Use**: Push notifications, payment processing, webhook handlers
- **Auth**: Service role key, invoked by pg_cron or database triggers

### 3.3 Security Architecture

#### Authentication Flow
```
1. User signs in (email/password or magic link)
2. Supabase Auth returns: access_token (JWT, 1hr), refresh_token (opaque, 30d)
3. Client stores tokens in httpOnly cookies (web) / SecureStore (mobile)
4. Middleware/Server Components read cookies → validate JWT → extract claims
5. Role claim (`role`: customer|vendor_owner|vendor_staff|rider|admin) drives authorization
```

#### Row Level Security (RLS) Strategy
| Table | Policy Pattern |
|-------|----------------|
| `profiles` | `auth.uid() = id` for self; `true` for public read |
| `shops` | `owner_id = auth.uid()` for write; `is_active = true` for public read |
| `orders` | `buyer_id = auth.uid()` OR `shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid())` |
| `delivery_assignments` | `rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid())` |
| `payments` | Role-based: rider sees collected, vendor sees own, admin sees all |
| `commissions` | `vendor_id IN (SELECT id FROM shops WHERE owner_id = auth.uid())` |

#### JWT Claims Structure
```json
{
  "sub": "uuid",
  "email": "user@example.com",
  "role": "vendor_owner",
  "shop_id": "uuid",        // Custom claim via Supabase Auth Hook
  "aal": "aal1",
  "exp": 1234567890
}
```

#### Content Security Policy
```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.sentry-cdn.com;
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https: blob:;
  connect-src 'self' https://*.supabase.co wss://*.supabase.co https://o*.ingest.sentry.io;
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
```

### 3.4 Database Architecture

#### Partitioning Strategy (Future)
- **Orders**: Partition by `created_at` (monthly) for query performance
- **Audit Logs**: Partition by `created_at` (monthly), retain 7 years
- **Vendor Notifications**: Partition by `sent_at` (monthly), TTL 90 days

#### Indexing Strategy
| Table | Key Indexes |
|-------|-------------|
| `orders` | `(buyer_id, created_at DESC)`, `(shop_id, status, created_at DESC)`, `(status, created_at)` |
| `products` | `(shop_id, is_active, category_id)`, `(slug)` |
| `vendor_products` | `(vendor_id, is_active, approval_status)`, `(product_id, vendor_id)` |
| `delivery_assignments` | `(rider_id, status, offered_at DESC)`, `(order_id)` |
| `riders` | `(status, current_latitude, current_longitude)` for geo queries |

#### Connection Pooling
- **Supabase PgBouncer**: Transaction mode (default)
- **Pool Size**: 100 connections per project
- **Server Components**: Use pooled connection via `@supabase/ssr`
- **Edge Functions**: Direct connection (no pooling needed)

### 3.5 Real-time Architecture

#### Channel Design
| Channel | Event Types | Subscribers |
|---------|-------------|-------------|
| `orders:{shop_id}` | INSERT, UPDATE | Vendor dashboard, admin |
| `orders:{buyer_id}` | UPDATE | Customer order tracking |
| `delivery_assignments:{rider_id}` | INSERT, UPDATE | Rider app |
| `vendor_notifications:{vendor_id}` | INSERT | Vendor notification center |
| `rider_incentives:{rider_id}` | INSERT | Rider earnings |
| `presence:rider:{shop_id}` | JOIN, LEAVE | Vendor sees nearby riders |

#### Broadcast vs Presence
- **Broadcast**: Order status changes, new assignments (reliable, ordered)
- **Presence**: Rider online/offline, location updates (ephemeral, last-write-wins)

#### Connection Management
- **Web**: Single Realtime client per tab, auto-reconnect with exponential backoff
- **Mobile**: Foreground: persistent connection; Background: Expo push fallback
- **Server**: Admin dashboard uses Server-Sent Events (SSE) via Next.js

### 3.6 State Management Patterns

#### Web (Next.js)
| Scope | Pattern | Example |
|-------|---------|---------|
| **Server State** | Server Components + PostgREST | Product lists, order history |
| **Client State** | React Context + `useReducer` | Cart, UI modals, form state |
| **Shared State** | URL Search Params + Server Components | Filters, pagination, sort |
| **Real-time** | Supabase Realtime + `useEffect` | Order status, delivery tracking |
| **Auth State** | `@supabase/ssr` cookies + Middleware | Session, user, role |

#### Mobile (Expo)
| Scope | Pattern | Example |
|-------|---------|---------|
| **Global State** | React Context Providers | Auth, Cart, Favorites, Loyalty |
| **Server State** | TanStack Query (React Query) | Products, orders, profile |
| **Offline Queue** | AsyncStorage + Background Sync | Cart mutations, delivery proof |
| **Real-time** | Supabase Realtime + `useEffect` | Chat, order updates |

### 3.7 Caching Strategy

| Layer | Technology | TTL | Invalidation |
|-------|------------|-----|--------------|
| **CDN** | Vercel Edge Cache | 60s-3600s | `revalidatePath()`, `revalidateTag()` |
| **Next.js Data Cache** | `fetch()` + `next: { tags }` | On-demand | Server Actions call `revalidateTag()` |
| **Supabase PostgREST** | Built-in HTTP cache | 30s-300s | `Cache-Control` headers |
| **Database** | Materialized Views (future) | Hourly | `REFRESH MATERIALIZED VIEW` |
| **Client (Web)** | SWR / React Query | 30s-5min | `mutate()`, focus refetch |
| **Client (Mobile)** | TanStack Query | 1-10min | `invalidateQueries()`, background refetch |

### 3.8 Offline-First Mobile Architecture

#### Sync Strategy
```
┌─────────────┐     ┌──────────────┐     ┌────────────┐
│  Optimistic │────►│  Local Queue │────►│   Server   │
│   Update    │     │ (AsyncStorage)│     │   Sync     │
└─────────────┘     └──────────────┘     └────────────┘
       │                   │                    │
       ▼                   ▼                    ▼
   Immediate UI       Persisted across      Conflict resolution:
   feedback           app restarts          - Last-write-wins (cart)
                                            - Server-wins (orders)
                                            - Merge (profile)
```

#### Queue Implementation
- **Storage**: `@react-native-async-storage/async-storage`
- **Queue Items**: `{ id, type, payload, timestamp, retries }`
- **Processor**: Background task (expo-task-manager) + App foreground
- **Conflict Resolution**: Version vectors on critical entities

### 3.9 Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      PRODUCTION DEPLOYMENT                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────┐  │
│  │   Vercel    │    │  Supabase   │    │   Expo EAS          │  │
│  │  (Web App)  │◄──►│  (Backend)  │    │  (Mobile Builds)    │  │
│  └──────┬──────┘    └──────┬──────┘    └──────────┬──────────┘  │
│         │                  │                       │            │
│         ▼                  ▼                       ▼            │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    DNS / CDN                             │   │
│  │  hardwareonlinepasal.com → Vercel Edge Network           │   │
│  │  api.hardwareonlinepasal.com → Supabase (custom domain)  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    CI/CD (GitHub Actions)                │   │
│  │  Push → Lint → TypeCheck → Test → Build → Deploy        │   │
│  │  Preview: Vercel Preview Deployments                     │   │
│  │  Production: Manual approval → Vercel Production         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

#### Environment Configuration
| Environment | Web URL | API URL | Database |
|-------------|---------|---------|----------|
| **Local** | `localhost:3000` | `localhost:54321` | Local Supabase (Docker) |
| **Preview** | `pr-123.vercel.app` | `pr-123.supabase.co` | Supabase Preview Branch |
| **Staging** | `staging.hardwareonlinepasal.com` | `staging.supabase.co` | Supabase Staging Project |
| **Production** | `hardwareonlinepasal.com` | `api.hardwareonlinepasal.com` | Supabase Production |

### 3.10 Error Handling & Resilience

#### Retry Patterns
| Operation | Strategy | Max Retries | Backoff |
|-----------|----------|-------------|---------|
| PostgREST Query | Exponential + jitter | 3 | 100ms, 500ms, 2s |
| Realtime Reconnect | Exponential + jitter | Infinite | 1s, 2s, 5s, 10s, 30s (max) |
| Edge Function | Linear | 3 | 1s, 2s, 3s |
| Push Notification | Exponential | 5 | 10s, 30s, 1m, 5m, 15m |
| Mobile Sync | Exponential | 10 | 5s, 15s, 30s, 1m, 5m (max) |

#### Circuit Breaker (Future)
- **PostgREST**: Trip after 50% errors in 10s, reset after 30s
- **Realtime**: Trip after 3 failed reconnects, reset after 60s
- **External APIs**: Per-service circuit breakers

#### Error Boundaries
- **Web**: `src/components/monitoring/ErrorBoundary.tsx` wraps each route
- **Mobile**: `mobile/src/monitoring/ErrorBoundary.tsx` wraps navigation
- **Sentry**: Automatic capture + user context + breadcrumbs

### 3.11 Monitoring & Observability

#### Sentry Integration
| Platform | DSN | Features |
|----------|-----|----------|
| Next.js Web | `@sentry/nextjs` | Errors, Performance, Replay, Profiling |
| Expo Mobile | `@sentry/react-native` | Errors, Performance, ANR, Native Crashes |
| Edge Functions | `@sentry/node` | Errors, Traces |

#### Key Metrics Tracked
- **Web Vitals**: LCP, FID, CLS, TTFB (via `web-vitals` + Sentry)
- **Custom**: API latency, cache hit rate, auth success rate
- **Business**: Order conversion, delivery time, vendor onboarding time
- **System**: DB connection pool, Edge Function invocations, Realtime connections

#### Alerting Rules
- **Critical**: Error rate > 5% for 5min, P95 latency > 5s
- **Warning**: Error rate > 1%, P95 latency > 2s, Realtime disconnects > 10%
- **Info**: New deployment, schema migration, feature flag changes

### 3.12 Extensibility Points

#### Feature Flags (Future)
- **Storage**: Supabase `config` table or LaunchDarkly
- **Rollout**: Percentage, user segment, role-based
- **Use Cases**: New payment methods, beta features, A/B tests

#### Webhook System (Future)
- **Events**: `order.created`, `order.delivered`, `payment.collected`, `shop.approved`
- **Delivery**: Retry with exponential backoff, dead letter queue
- **Security**: HMAC signature verification

#### Plugin Architecture (Future)
- **Vendor Integrations**: Accounting (Tally, QuickBooks), POS, Inventory
- **Rider Integrations**: Navigation (Google Maps, Mapbox), Fleet Management
- **Admin Extensions**: Custom reports, workflow automation

---

## 🔗 Key Integrations

- **Supabase**: Auth, Database, Realtime, Storage, Edge Functions
- **Maps**: OpenStreetMap/MapLibre (web), React Native Maps (mobile)
- **Notifications**: Web Push API, Expo Push (mobile), Supabase Email/SMS
- **Monitoring**: Sentry (errors, performance, replay)
- **Payments**: COD only (extendable to eSewa, Khalti, Stripe)

---

## 📝 Future Enhancements

- **Automated payouts**: Requires a payout provider, settlement rules, and operational approval policy.
- **B2B ordering**: Requires decisions on contractor accounts, credit terms, bulk pricing, and invoicing.
- **Warranty and returns**: Requires vendor responsibility, eligibility, and return-window policies.
- **Marketplace ads and subscriptions**: Requires commercial rules and billing integration.
- **AI recommendations**: Requires an agreed data policy, recommendation goals, and evaluation method.
- **Multi-region and franchise support**: Requires region-specific delivery, tax, and shop ownership rules.
- **Nepali language and INR support**: Requires localization and market-specific pricing decisions.

These items remain planned until their business rules and external integrations are defined.

---

## 🗓️ Implementation Phases

### Phase 1: Foundation (✅ Complete)
- [x] Database schema & migrations
- [x] Supabase Auth setup
- [x] Next.js + Expo project scaffolding
- [x] Basic UI components & design system

### Phase 2: Core Marketplace (✅ Complete)
- [x] Customer browsing & checkout
- [x] Vendor dashboard & inventory
- [x] Order management flow
- [x] Basic admin panel

### Phase 3: Delivery Network (✅ Complete)
- [x] Rider app & workflow
- [x] Auto-assignment logic
- [x] COD & payment tracking
- [x] Commission & incentive system

### Phase 4: Advanced Features (✅ Complete)
- [x] Loyalty program
- [x] Reviews & ratings
- [x] Chat/messaging
- [x] Push notifications (web + mobile)
- [x] Real-time dashboard charts

### Phase 5: Platform Hardening (🚧 In Progress)
- [x] **Rate limiting fix** (middleware optimization)
- [x] **Production schema sync** (vendor-centric schema, canonical addresses, generated database types)
- [x] **Multi-vendor checkout** (web and mobile; one atomic database call creates one order per shop)
- [x] **Vendor retention analytics** (mature monthly cohorts and 30-day repeat rate)
- [x] **Advanced product search** (full-text ranking, category, price, stock, and location filters)
- [x] **Frontend UX redesign** (responsive web layouts, admin mobile navigation, and consistent mobile design system)
- [ ] E2E execution against an isolated Supabase project
- [ ] Comprehensive test coverage beyond the configured E2E suites
- [ ] Performance optimization
- [ ] Security review beyond dependency scanning
- [x] Roadmap and progress documentation

### Phase 6: Production Ready (📋 Planned)
- [ ] Load testing
- [ ] Disaster recovery plan
- [ ] Multi-region deployment
- [ ] Advanced analytics beyond current vendor retention reporting
- [ ] Vendor/rider mobile app store releases (source implementation exists; store release and operational setup remain)

---

## 📊 Success Metrics

| Metric | Target |
|--------|--------|
| **Order Conversion** | > 15% |
| **Avg Delivery Time** | < 60 minutes |
| **Vendor Onboarding** | < 48 hours |
| **Rider Utilization** | > 70% |
| **Platform Uptime** | 99.9% |
| **Customer Retention** | > 40% (30-day) |

