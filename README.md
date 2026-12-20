# Credex — AI Spend Audit & Stack Optimizer

> **Stop overpaying for overlapping AI subscriptions.** Audit your AI stack against your exact budget, compliance rules, and workflow goals using **Google Gemini AI**.

### 🌐 Live Demo
👉 **[Launch Credex AI Spend Audit Live on Vercel](https://ai-spend-audit-liard.vercel.app)**

---

## ✨ What It Does

Most startups pay for multiple overlapping AI tools (e.g., Cursor + GitHub Copilot, ChatGPT + Claude + Jasper + Perplexity) without checking whether their plan tiers actually match their team's requirements.

**Credex** takes both your **current AI subscriptions** and your **specific requirements** (target monthly budget, optimization priority, security/compliance constraints, must-have capabilities, and custom notes) and uses **Google Gemini (`gemini-2.5-flash`)** to generate:

- **Per-Tool Audit Matrix:** Keep, downgrade, consolidate, cancel, or negotiate recommendations with exact monthly/annual savings.
- **Budget & Requirement Alignment:** Requirement Fit Score (`0–100`) and target budget surplus/gap tracking.
- **Gemini Optimal Blueprint:** A tailored consolidated stack designed around your team size, budget, and compliance needs.
- **Compliance Protection:** Automatically protects Team/Business zero-data-retention plans when `SOC2`, `HIPAA`, or `SSO` is required.
- **AI Executive Summary & Insights:** Spend breakdown, overlap alerts, 12-month savings trajectory, and a prioritized 30-day migration checklist.
- **Live Gemini Stack Concierge & Task Advisor:** Ask follow-up questions synced automatically with your entered tools and constraints.
- **Shareable Reports & Exports:** Download PDF (`Print`), copy Markdown reports, or generate unique `/audit/[id]` links backed by Supabase & Resend.

---

## 📸 Website Screenshots

### 1. Landing Page & Live AI Pricing Ticker
![Landing Page](public/screenshots/home-hero.png)

### 2. AI Stack Input, Presets & Gemini Connection Status
![Audit Form](public/screenshots/audit-form.png)

### 3. User Requirements & Compliance Constraints
![User Requirements](public/screenshots/user-requirements.png)

### 4. Savings Summary, Requirement Fit & Executive Brief
![Audit Results](public/screenshots/audit-results.png)

### 5. Gemini Optimal Blueprint & AI-Generated Insights
![Gemini Blueprint and Insights](public/screenshots/gemini-blueprint.png)

### 6. Live Gemini AI Stack Concierge
![Gemini Concierge](public/screenshots/gemini-concierge.png)

---

## 🧭 Easy User Flow

```text
1. Enter Current Stack    ──▶  Add tools, plans, monthly spend & seats (or load a 1-click preset)
2. Set Your Requirements  ──▶  Choose target budget, priority, compliance rules & capabilities
3. Run Gemini AI Audit    ──▶  Gemini evaluates overlap, protects compliance, and designs a blueprint
4. Execute & Share        ──▶  Follow the 30-day checklist, ask Concierge, export PDF/Markdown, or share link
```

---

## 🗺️ Product Roadmap

### ✅ Phase 1 — Core Spend Audit & Sharing (Completed)
- Multi-tool spend intake form with Zustand local persistence
- Deterministic overlap & seat-minimum audit rules
- Interactive spend optimization bars, 12-month forecast chart, and Market Price Index
- Lead capture with shareable `/audit/[id]` reports (Supabase + Resend) and PDF print export

### ✅ Phase 2 — Requirements-Driven Gemini AI Engine (Completed)
- **Google Gemini AI integration** (`gemini-2.5-flash` with model fallback + local rules fallback)
- **User Requirements Engine** supporting target monthly budget, `Cost-First / Balanced / Performance-First` modes, `SOC2 / HIPAA / SSO / Open-Weights` compliance rules, required capabilities, and custom notes
- **Gemini Optimal Blueprint** recommending an end-to-end consolidated stack
- **Live Gemini Concierge & Task Advisor** synced directly with form state and requirements
- **Session Bring-Your-Own-Key (BYOK)** option + Markdown report copy + Vitest unit tests

### 🚀 Phase 3 — Planned Next
- **Live Billing & Usage Connectors:** CSV invoice upload and read-only usage imports (OpenAI, Anthropic, Cursor) to compare billed seats vs. active seats
- **Multi-Team Workspaces & Saved Audit History:** Authenticated dashboard to track month-over-month spend reductions after migrations
- **Budget Drift Alerts:** Scheduled Slack/email notifications when seat sprawl or API spend spikes above target budget
- **Custom Vendor Benchmarking:** Community-verified enterprise discount benchmarks for teams with 50+ seats

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| **AI Engine** | Google Gemini (`@google/generative-ai`), OpenAI fallback, local rules fallback |
| **Styling** | Tailwind CSS v4, Lucide Icons, Radix UI |
| **State & Validation** | Zustand (persisted form & requirements), Zod |
| **Database & Email** | Supabase (PostgreSQL + Auth), Resend |
| **Testing & Hosting** | Vitest, Vercel |

---

## ⚙️ Local Development Setup

### 1. Clone & Install
```bash
git clone https://github.com/Prerna-risingstar/ai-spend-audit.git
cd ai-spend-audit
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the project root:

```env
# Google Gemini AI (get a key from https://aistudio.google.com/apikey)
GEMINI_API_KEY=your_gemini_api_key

# Optional: Supabase (for saving & sharing /audit/[id] reports)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Optional: Resend (for emailing audit links)
RESEND_API_KEY=your_resend_api_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> **Note:** Even without a server `GEMINI_API_KEY`, you can click **"Link Gemini Key"** inside the app UI to test with a browser-session key, or run using the built-in requirements-aware local engine.

### 3. Run Locally & Test
```bash
# Start development server
npm run dev

# Run unit tests
npx vitest run

# Production build check
npm run build
```

Open [http://localhost:3000](http://localhost:3000) to view the app locally, or visit the live deployment at **[https://ai-spend-audit-liard.vercel.app](https://ai-spend-audit-liard.vercel.app)**.
