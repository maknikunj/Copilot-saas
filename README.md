# 🚀 CodePilot SaaS — AI Code Copilot Platform

![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat&logo=typescript)
![Stripe](https://img.shields.io/badge/Stripe-Billing-6772e5?style=flat&logo=stripe)
![OpenAI](https://img.shields.io/badge/GPT--4o-OpenAI-orange?style=flat)
![NextAuth](https://img.shields.io/badge/NextAuth-v4-purple?style=flat)

> **Production SaaS platform** that offers an AI code copilot with 6 modes (complete, explain, refactor, fix, generate, test), Stripe subscription billing, usage tracking, and multi-plan access control.

---

## 🎯 What It Does

Developers paste code → choose an AI mode → get instant streamed responses. Three pricing plans (Free/Pro/Enterprise) gated by request limits. Full Stripe billing integration with webhooks.

---

## ✨ Features

| Feature | Details |
|---------|---------|
| **6 AI modes** | Complete, Explain, Refactor, Fix bugs, Generate, Write tests |
| **Streaming output** | Real-time token streaming via Vercel AI SDK |
| **Stripe billing** | Checkout sessions, subscriptions, webhooks, plan upgrades |
| **Usage enforcement** | Per-user monthly request limits by plan tier |
| **Auth** | NextAuth.js with Google + GitHub OAuth |
| **Plan-based models** | Free → gpt-4o-mini, Pro/Enterprise → gpt-4o |
| **7 languages** | JS, TS, Python, Rust, Go, CSS, SQL |
| **Usage dashboard** | Requests used vs. limit, usage history charts |

---

## 💳 Pricing Plans

| Plan | Price | Requests/month | Model |
|------|-------|----------------|-------|
| **Free** | $0 | 50 | GPT-4o-mini |
| **Pro** | $19/mo | 2,000 | GPT-4o |
| **Enterprise** | $99/mo | Unlimited | GPT-4o |

---

## 🏗️ Architecture

```
User authenticates (NextAuth → Google/GitHub)
        │
        ▼
Selects mode + pastes code
        │
        ▼
POST /api/copilot
  - Verify session
  - Check monthly usage vs plan limit
  - Select model by plan tier
  - Stream GPT-4o response
  - Track usage in PostgreSQL
        │
        ▼
StreamingTextResponse → client
        │
Stripe billing flow:
User clicks "Upgrade" → POST /api/billing → Stripe Checkout
        │
Stripe webhook → PUT /api/billing → update subscription in DB
```

---

## 🛠️ Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **AI**: OpenAI GPT-4o + gpt-4o-mini
- **Streaming**: Vercel AI SDK
- **Auth**: NextAuth.js v4 (Google + GitHub)
- **Billing**: Stripe Subscriptions + Webhooks
- **Database**: PostgreSQL + Prisma ORM
- **Styling**: Tailwind CSS

---

## 🚀 Quick Start

```bash
git clone https://github.com/YOUR_USERNAME/copilot-saas
cd copilot-saas
npm install

cp .env.example .env
# Fill in all env vars

npx prisma db push
npm run dev
```

### Required Environment Variables

```env
OPENAI_API_KEY=
DATABASE_URL=
NEXTAUTH_SECRET=
NEXTAUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRO_PRICE_ID=
STRIPE_ENTERPRISE_PRICE_ID=
```

---

## 🌐 Deploy

```bash
# Vercel
vercel

# Stripe webhook for production
stripe listen --forward-to https://your-domain.com/api/billing
```

---

## 📈 Scalability

- **API routes**: Stateless → horizontal scaling on Vercel Edge
- **Rate limiting**: Upstash Redis for per-user rate limiting
- **Queue**: Long completions → BullMQ background jobs
- **Caching**: Popular completions cached in Redis (30min TTL)
- **Multi-region**: Vercel Edge Network for <50ms cold starts

---

## 💼 Resume Description

> *Built a production AI SaaS platform (CodePilot) with 6 AI-powered code assistance modes using Next.js 14, OpenAI GPT-4o streaming, and the Vercel AI SDK. Implemented Stripe subscription billing with webhooks, NextAuth OAuth, plan-based model routing, and per-user usage enforcement. Platform supports 7 programming languages with real-time token streaming.*

---

## 📄 License

MIT
