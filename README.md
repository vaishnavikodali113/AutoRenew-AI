# AutoRenew AI
> **AI-Powered Subscription & Recurring Revenue Recovery Suite for Razorpay Agent Studio**

AutoRenew AI is a production-grade, three-agent suite built on **Razorpay Agent Studio** and the **Anthropic Claude Agent SDK**. It attacks involuntary subscription churn across the complete lifecycle—**Predict → Prevent → Recover → Convert**—recovering 20–40% of lost subscription revenue without forcing customers back to a website or app.

---

## 📸 Overview & Value Proposition

Involuntary churn (payment failures due to card expiry, insufficient balance, or bank declines) accounts for **20–40% of total subscription churn**. Traditional dunning relies on rigid, fixed schedules (Day 1, Day 3, Day 7) and forces customers to navigate back to a merchant portal—causing massive drop-off.

**AutoRenew AI** replaces generic reminders with three autonomous, cooperating AI agents:

| Agent | Lifecycle Stage | Core Responsibilities |
|---|---|---|
| **Involuntary Churn Prediction Agent** | Pre-Failure (Proactive) | Scores subscribers on failure risk before renewal; triggers pre-emptive card-update nudges |
| **Lifecycle-Aware Dunning Agent** | Post-Failure (Reactive) | Sequences recovery messaging by customer profile and churn risk; applies **Triple-Gated Discount Logic** |
| **Card-Update-in-Chat Agent** | Conversion Moment | Enables one-tap secure card tokenization inside WhatsApp/chat without leaving the thread |

---

## 🤖 Three-Agent Architecture

```
                                  Renewal Date (T)
                                         │
 ┌───────────────────────────────────────┴───────────────────────────────────────┐
 │                                                                               │
 │ T-14 days: Churn Prediction Agent                                            │
 │ ├── High Risk → Multi-touch nudge sequence → Routes to Card-Update-in-Chat   │
 │ ├── Medium Risk → Single soft nudge                                           │
 │ └── Low Risk → Normal renewal attempt                                         │
 │                                                                               │
 │ Renewal Attempt (T)                                                           │
 │ ├── Success → Completed                                                      │
 │ └── Failure → Handoff to Dunning Agent                                        │
 │                                                                               │
 │ Post-Failure: Dunning Agent                                                   │
 │ ├── Segments by failure stage × tenure × engagement × LTV                      │
 │ ├── Triple-Gated Discount Logic (Risk ≥ 70 & LTV ≥ ₹5,000)                    │
 │ └── Routes card friction intent → Card-Update-in-Chat Agent                   │
 │                                                                               │
 │ Conversion: Card-Update-in-Chat Agent                                         │
 │ ├── Native WhatsApp/SMS tokenized card entry                                  │
 │ ├── Razorpay Vault Tokenization                                               │
 │ └── Immediate session charge retry                                           │
 └───────────────────────────────────────────────────────────────────────────────┘
```

### 1. Involuntary Churn Prediction Agent
- Evaluates subscribers using a 6-factor scoring engine:
  - **Card Expiry Proximity** (30%)
  - **Historical Decline Rate** (25%)
  - **Product Engagement Score** (20%)
  - **Customer Tenure** (10%)
  - **Renewal Amount Risk** (15%)
- Assigns rolling risk scores (0–100) and risk tiers (`High`, `Medium`, `Low`).
- Triggers pre-emptive multi-touch nudge sequences at T-14d, T-7d, and T-2d before renewal.

### 2. Lifecycle-Aware Dunning Agent
- Segments subscribers by failure history and customer value (Tenure × Engagement × LTV).
- Adapts messaging tone dynamically (`Informational` → `Friendly` → `Urgent` → `Personal`).
- **Triple-Gated Discount Logic**: Discounts are never offered by default. They are strictly gated behind:
  1. Failure Count ≥ 2
  2. Churn Risk Score ≥ Merchant Threshold (default 70)
  3. Customer LTV ≥ Merchant Threshold (default ₹5,000)
- Enforces **Recovery Fatigue Caps** (maximum touches allowed within a rolling window).

### 3. Card-Update-in-Chat Agent
- Manages an in-thread flow state machine: `initiated` → `authenticated` → `tokenized` → `retry_attempted` → `completed`.
- Leverages Razorpay Vault tokenization (RBI compliant, zero plain-text card data transits through LLMs).
- Performs an immediate automatic retry on the new card token within the same session.

---

## 🛠️ Technology Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router, Server Components, API Routes)
- **AI Agent SDK**: [Anthropic Claude SDK](https://github.com/anthropic-ai/anthropic-sdk-typescript) (`@anthropic-ai/sdk`)
- **Database**: SQLite / PostgreSQL with `better-sqlite3` and SQL migrations
- **Integrations**: Razorpay Subscriptions API, Razorpay Webhooks, WhatsApp Cloud API adapter
- **Testing**: `tsx` automated unit and webhook integration test runner
- **Styling**: Vanilla CSS custom design system with 3D glassmorphic elements and warm pastel gradients

---

## 📁 Repository Structure

```
AutoRenew-AI/
├── app/
│   ├── layout.tsx                     # Next.js root layout with Inter font & CSS
│   ├── page.tsx                       # Main landing & application UI
│   ├── globals.css                    # 3D pastel gradient design system
│   └── api/
│       ├── webhooks/razorpay/route.ts # Razorpay webhook ingestion endpoint
│       ├── subscribers/route.ts       # Subscriber intelligence API
│       ├── subscribers/[id]/route.ts  # Subscriber detail & audit log API
│       ├── agent-events/route.ts      # Agent activity feed API
│       └── simulation/route.ts        # Agent orchestration trigger API
├── components/
│   ├── Navbar.tsx                     # Top navigation & simulation trigger
│   ├── HeroSection.tsx                # Hero banner with 3D laptop mockup
│   ├── AgentCards.tsx                 # 3-Agent architecture cards
│   ├── InteractiveChatDemo.tsx        # WhatsApp Card-Update-in-Chat simulator
│   ├── RoiCalculator.tsx              # Revenue leakage calculator
│   ├── SubscriberTable.tsx            # Live subscriber risk grid
│   └── SubscriberModal.tsx            # Click-to-inspect audit modal
├── lib/
│   ├── db/
│   │   ├── schema.sql                 # Production database schema
│   │   ├── index.ts                   # Typed database helpers
│   │   └── seed.ts                    # Production data seeder
│   └── agents/
│       ├── churn-prediction.ts        # Churn Prediction Agent engine
│       ├── dunning.ts                 # Dunning Agent & discount gate engine
│       ├── card-update.ts             # Card-Update-in-Chat state machine
│       └── orchestrator.ts            # Recovery Orchestrator
├── tests/
│   ├── agents.test.ts                 # Unit tests for scoring & discount gates
│   └── webhooks.test.ts               # Webhook ingestion integration tests
├── package.json
├── tsconfig.json
└── next.config.js
```

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js 18+ installed
- `npm` or `yarn`

### 2. Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/your-username/autorenew-ai.git
cd autorenew-ai
npm install
```

### 3. Database Initialization & Seeding
Run the seeder script to initialize the database schema and populate ~200 realistic subscribers:
```bash
npm run seed
```

### 4. Running Development Server
Start the Next.js development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Running Automated Tests
Run the unit test suite for risk scoring, discount gates, and webhook handlers:
```bash
npm test
```

---

## 🔌 API & Webhook Reference

### Razorpay Webhook Ingestion
- **`POST /api/webhooks/razorpay`**: Accepts Razorpay webhook payloads.
  - Handles `payment.failed`, `subscription.pending`: logs attempt, triggers Dunning Agent.
  - Handles `subscription.charged`: updates status to `active` and restores subscription.

### Application REST Endpoints
- **`GET /api/subscribers?page=1&limit=15&search=&risk=`**: Returns paginated subscribers with risk scores.
- **`GET /api/subscribers/:id`**: Returns full subscriber profile, payment history, and audit timeline.
- **`GET /api/agent-events?limit=30`**: Returns real-time feed of all agent actions.
- **`POST /api/simulation`**: Triggers a complete pre-failure to post-failure agent execution cycle.

---

## 🛡️ Security & Regulatory Compliance

1. **PCI-DSS Scope Containment**: Raw card numbers (PANs) never transit through LLM prompts, agent logs, or application database tables. All card entry occurs within Razorpay's tokenization vault.
2. **RBI Tokenization & e-Mandate Mandates**: All recurring charge retries and card updates utilize RBI-compliant network tokens.
3. **DND / TRAI Compliance**: Messaging dispatch enforces customer consent and communication preference checks.
4. **Audit Trail**: Every automated agent decision (discount offered, channel selected, risk score computed) is logged with explicit reasoning in `agent_events`.

---

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.
