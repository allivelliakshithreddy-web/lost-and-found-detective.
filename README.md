# The Lost & Found Detective

**AI-Powered Autonomous Campus Lost & Found Recovery Platform**

An end-to-end multi-agent campus recovery platform featuring Google Gemini Vision + Metadata Intelligence, a 6-agent central orchestration pipeline, transparent weighted candidate matching, zero-leak private ownership verification, real-time SSE notifications, administrator supervised handover governance, and Recharts analytics.

---

## Architecture Overview

### Multi-Agent System (`backend/src/agents/`)
1. **Image Intelligence Agent (`imageIntelligenceAgent.js`)** — Analyzes uploaded item photographs via `@google/genai` Gemini Vision (when `GEMINI_API_KEY` is configured) or clearly labeled `fallback_metadata` mode.
2. **Lost Item Analysis Agent (`lostItemAnalysisAgent.js`)** — Extracts structured keywords, spatial zone, temporal window, and identifiers from lost reports.
3. **Found Item Analysis Agent (`foundItemAnalysisAgent.js`)** — Builds structured found profiles while safeguarding private identifying details from public exposure.
4. **Intelligent Matching Agent (`intelligentMatchingAgent.js`)** — Computes weighted similarity across Image (`35%`), Description (`25%`), Category (`15%`), Location (`15%`), and Time (`10%`) with configurable weights.
5. **Ownership Verification Agent (`ownershipVerificationAgent.js`)** — Generates 3 private verification questions and evaluates claimant answers without ever exposing `expected_answer_hint`.
6. **Notification & Recovery Agent (`notificationRecoveryAgent.js`)** — Sends real-time SSE notifications, notifies campus administrators, and maintains recovery audit trails.

### Tech Stack
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React, Recharts
- **Backend:** Node.js, Express, Multer, Zod, JWT, bcrypt, Helmet, express-rate-limit
- **Database:** SQLite (`node:sqlite` `DatabaseSync`) with 10 relational tables + configurable weights store
- **AI:** `@google/genai` SDK (with transparent `fallback_metadata` mode when API key is absent)

---

## Quick Start

1. **Configure environment:**
   Copy `.env.example` to `backend/.env` and optionally set `GEMINI_API_KEY`.
2. **Install dependencies:**
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```
3. **Run Backend & Frontend:**
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
4. **Open:** `http://localhost:5173`

### Demo Mode Credentials
- **Demo Student:** `maya.lin@campus.edu` / `Demo@1234` (or `liam.patel@campus.edu`, `sofia.alvarez@campus.edu`)
- **Demo Administrator:** `admin@campusdetective.edu` / `Admin@1234`
- Or use the **One-Click Demo Persona Switcher** on `/login` and `/demo`, and click **Run Live AI Demo** to trigger all 6 agents live.

---

## Verification
```bash
npm --prefix backend test
npm --prefix frontend run build
```
