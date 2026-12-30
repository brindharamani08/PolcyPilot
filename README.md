# PolicyPilot — AI-Powered Regulatory Knowledge Retrieval & Compliance Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-polcy--pilot--tt5h.vercel.app-7C3AED?style=for-the-badge&logo=vercel&logoColor=white)](https://polcy-pilot-tt5h.vercel.app)
![Java](https://img.shields.io/badge/Java-17%20LTS-ED8B00?style=flat-square&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.4.8-6DB33F?style=flat-square&logo=springboot&logoColor=white)
![Spring Cloud](https://img.shields.io/badge/Spring%20Cloud-2024.0.0-6DB33F?style=flat-square&logo=spring&logoColor=white)
![React](https://img.shields.io/badge/React-19.2-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8.1.5-646CFF?style=flat-square&logo=vite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0%20%7C%20TiDB%20Cloud-4479A1?style=flat-square&logo=mysql&logoColor=white)
![AI](https://img.shields.io/badge/AI-Gemini%20%2B%20Ollama%20RAG-8E75B2?style=flat-square)

> **Live Application:** **https://polcy-pilot-tt5h.vercel.app**  
> *(Hosted on Vercel + Render Docker Microservices + TiDB Cloud Serverless. Note: Free Render backend containers wake up in ~30–60s on the first request after 15 mins of inactivity.)*

**PolicyPilot** is an enterprise-grade, **Retrieval-Augmented Generation (RAG)** and **regulatory compliance intelligence platform** built on a distributed **Spring Boot Microservices** and **React 19** architecture. It eliminates manual searching through dense multi-page higher-education statutory documents (UGC, AICTE, MoE, NAAC, NBA, NTA, NIRF, and institutional circulars) by delivering verified, strictly grounded natural-language answers with clickable **page-level PDF citations**, an **autonomous regulatory web crawler**, and an **AI Compliance Risk Predictor**.

---

## Team & Development Period

* **Developers (Team INNOVEX):**
  * **Brindha Ramani AK** — Backend Microservices, Auth & Security (JWT/2FA OTP), MySQL Schema, Multi-Tier AI Integration & DevOps
  * **Latchaya S** — Frontend Architecture (React 19 / TanStack), Service Discovery & Gateway, Hybrid RAG Ingestion & UI/UX
* **Institution:** Karpagam College of Engineering (Department of Information Technology)
* **Development Period:** **May – June 2026**
* **Problem Domain:** Governance & Higher Education Regulatory Knowledge Retrieval (Smart India Hackathon — `FSJ28-INTERN-068`)

---

## The Problem & Our Solution

### Problem Statement
Higher education institutions, faculty, students, and compliance officers must track hundreds of dynamic statutory circulars and multi-page policy PDFs. Traditional portals only support basic file listings or naive keyword search, forcing manual page-by-page cross-referencing. Meanwhile, generic LLM chatbots cannot access private institutional policies and frequently hallucinate non-existent rules.

### The PolicyPilot Solution
PolicyPilot provides a **citation-backed RAG pipeline** with strict **anti-hallucination grounding**:
1. **Intent Classification & Security Filtering:** Analyzes incoming queries, resolves multi-turn conversation context and document scope, blocks prompt-injection attempts, and routes live external queries to web search when needed.
2. **5-Factor Weighted Hybrid Search:** Scores candidate document pages across **Semantic Relevance (`0.5`)**, **TF-IDF + Cosine Keyword Similarity (`0.2`)**, **Exact Phrase & Bigram Match (`0.1`)**, **Title/Regulator/Category Metadata (`0.1`)**, and **Document Scope (`0.1`)**, filtered by a minimum relevance score (`15.0`) and a **55% dynamic relative score threshold**.
3. **Strict Grounding & Clickable Citations:** Every generated response cites exact `documentTitle`, `page`, `section`, `clause`, and `excerpt` metadata that opens directly inside the built-in PDF Document Viewer modal. If no policy evidence crosses the relevance threshold, PolicyPilot safely refuses to guess.
4. **Multi-Tier AI Provider Failover:** Seamlessly cascades between **Google Gemini**, self-hosted **Local Ollama (`llama3` / `llava`)**, custom OpenAI/OpenRouter-compatible endpoints, and an always-available offline multilingual **`SafeFallbackProvider`** (supporting English, Tamil, Hindi, Tanglish, and Hinglish).

---

## System Architecture

```mermaid
flowchart LR
    Client["React 19 + Vite UI (:8080)"] --> Gateway["Spring Cloud API Gateway (:8090)<br/>JwtAuthenticationFilter + CORS"]
    Eureka["Netflix Eureka Registry (:8761)"] --- Gateway
    Gateway --> Auth["Auth Service (:8091)<br/>JWT + BCrypt + 2FA Email OTP + OAuth"]
    Gateway --> User["User Service (:8082)<br/>Profiles + Admin Dashboard + Feedback"]
    Gateway --> Chat["Chat & RAG Service (:8083)<br/>Hybrid Search + PDFBox + Jsoup + AI Risk"]
    Auth --> DB[("MySQL 8.0 (:3306)")]
    User --> DB
    Chat --> DB
    Chat --> AI["Multi-Tier AI Layer<br/>Gemini API | Ollama (:11434) | Offline Fallback"]
```

### Microservices & Components Breakdown

| Component | Directory | Port | Core Responsibilities |
| :--- | :--- | :--- | :--- |
| **Frontend Web App** | `frontend/` | `8080` | React 19, Vite 8, TanStack Router/Query, Tailwind CSS v4, Radix UI, Recharts, i18next |
| **Eureka Server** | `backend/eureka-server` | `8761` | Netflix Eureka centralized service discovery and health registry |
| **API Gateway** | `backend/api-gateway` | `8090` | Reactive Spring Cloud Gateway, global CORS, stateless JWT verification & header injection (`X-User-Id`, `X-User-Roles`) |
| **Auth Service** | `backend/auth-service` | `8091` | User registration, BCrypt password hashing, 6-digit 2FA Email OTP (`JavaMailSender`), Google Sign-In, Refresh Token rotation (`JJWT 0.12.6`) |
| **User Service** | `backend/user-service` | `8082` | User profiles, avatar uploads, notifications, user feedback, and Admin dashboard analytics (`JdbcTemplate`) |
| **Chat & RAG Service** | `backend/chat-service` | `8083` | Conversational Q&A, 5-factor hybrid retrieval, Apache PDFBox 3.0.1 ingestion, Jsoup 1.17.2 crawler, AI Risk Predictor, Bookmarks, Shareable Answers |
| **Database Schema** | `database/policypilot.sql` | `3306` | MySQL 8.0 relational storage (`users`, `roles`, `documents`, `document_pages`, `conversations`, `messages`, `citations`, `bookmarks`, `shared_answers`, `scraper_sources`) |

---

## Key Features by Role

### User Workspace (`/app/*`)
* **Secure Authentication:** Email/password login with 2FA Email OTP verification, Google Sign-In, and Forgot/Reset Password flows.
* **Ask Anything (`/app/ask`):** Conversational regulatory Q&A supporting image uploads (vision queries), pinned chats, search history, clickable page citations, and **public shareable answer links** (`/shared/:token`).
* **Document Repository (`/app/repository`):** Faceted policy browser filtering by regulator, category, academic year, and file type with inline PDF viewing.
* **Bookmarks & History (`/app/bookmarks`, `/app/chats`):** Save critical clauses, revisit past sessions, and customize language/theme preferences.

### Admin Console (`/admin/*`)
* **Admin Dashboard (`/admin`):** Real-time telemetry tracking total questions, active users, indexed documents, unanswered query alerts, 14-day Q&A trend charts, and regulator/category distributions.
* **Repository & Autonomous Web Crawler (`/admin/repository`):** Single/bulk ZIP PDF uploads, metadata management, and automated `robots.txt`-compliant Jsoup spider crawls across 20 pre-seeded official portals (UGC, AICTE, MoE, NTA, NAAC, NBA, NIRF, etc.) with SHA-256 deduplication and startup self-healing page reparsing.
* **AI Risk Predictor (`/admin/risk`):** `WorkflowVulnerabilityService` compliance engine grading policy documents (`0–100`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) with complexity indicators, critical penalty clauses, mitigation recommendations, and evidence excerpts.
* **Alerts, User Management & Feedback (`/admin/alerts`, `/admin/users`, `/admin/analytics`, `/admin/feedback`):** Track unanswered queries to identify repository gaps and manage platform access.

---

## Tech Stack

* **Backend:** Java 17 LTS, Spring Boot 3.4.8, Spring Cloud 2024.0.0 (Netflix Eureka, Gateway), Spring Security 6, Spring Data JPA, Hibernate, JJWT 0.12.6, Apache PDFBox 3.0.1, Jsoup 1.17.2, Spring Mail (SMTP), Maven
* **Frontend:** React 19.2, Vite 8.1.5, TanStack Router & TanStack Start, TanStack React Query, Tailwind CSS v4, Radix UI, Lucide React, Recharts, i18next
* **Database & AI:** MySQL 8.0, Google Gemini API, Local Ollama (`llama3` / `llava`), DuckDuckGo / Google Web Search Providers

---

## Project Structure

```text
PolicyPilot/
├── backend/
│   ├── eureka-server/       # Service Discovery (:8761)
│   ├── api-gateway/         # Spring Cloud Gateway + JWT Filter (:8090)
│   ├── auth-service/        # Authentication, 2FA OTP & Tokens (:8091)
│   ├── user-service/        # Profiles, Admin Analytics & Feedback (:8082)
│   ├── chat-service/        # Hybrid RAG, PDFBox, Web Crawler & AI Risk (:8083)
│   └── pom.xml              # Multi-module Maven parent POM
├── frontend/
│   ├── src/
│   │   ├── routes/          # Role-guarded /app/* and /admin/* pages
│   │   ├── components/      # AppShell, DocumentViewer & Radix UI components
│   │   └── lib/             # API gateway client, i18n & utilities
│   └── package.json
├── database/
│   └── policypilot.sql      # MySQL schema & role seed script
├── .env.example             # Sample environment variables template
└── .gitignore
```

---

## Local Setup & Running Instructions

### 1. Prerequisites
* Java 17+ & Apache Maven 3.9+
* Node.js 20+ & npm
* MySQL 8.0+ running on port `3306`
* *(Optional)* Ollama running locally on port `11434` (`ollama pull llama3`)

### 2. Database Initialization
Run the schema script in MySQL:
```sql
SOURCE database/policypilot.sql;
```

### 3. Environment Configuration
Set the required environment variables using `.env.example` as reference:
* `DB_USERNAME`, `DB_PASSWORD`
* `MAIL_USERNAME`, `MAIL_PASSWORD` *(Gmail App Password for 2FA OTP delivery)*
* `GEMINI_API_KEY` *(or configure `OLLAMA_BASE_URL` / `AI_PROVIDER`)*
* Create `frontend/.env` with `VITE_API_BASE_URL=http://localhost:8090`

### 4. Start Microservices (Start Eureka First)
```bash
cd backend/eureka-server && mvn spring-boot:run
cd backend/api-gateway   && mvn spring-boot:run
cd backend/auth-service  && mvn spring-boot:run
cd backend/user-service  && mvn spring-boot:run
cd backend/chat-service  && mvn spring-boot:run
```

### 5. Start Frontend
```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:8080`** in your browser and **`http://localhost:8761`** to inspect Eureka service registrations.

---

## Cloud Deployment Architecture
* **Frontend:** Deployed on **Vercel** (`frontend/` with Nitro `vercel` preset) connecting via `VITE_API_BASE_URL`
* **Backend Microservices:** Deployed as containerized Docker Web Services on **Render** via [`render.yaml`](render.yaml) (`api-gateway`, `auth-service`, `user-service`, `chat-service`)
* **Cloud Database:** **TiDB Cloud Serverless** (MySQL-compatible relational + policy page store)

---

## Keywords
`PolicyPilot` · `Retrieval-Augmented Generation (RAG)` · `Spring Boot Microservices` · `Spring Cloud Gateway` · `Netflix Eureka` · `React 19` · `Hybrid Search` · `TF-IDF Cosine Similarity` · `Gemini AI` · `Ollama` · `Apache PDFBox` · `Jsoup Web Crawler` · `JWT Authentication` · `2FA Email OTP` · `AI Compliance Risk Predictor` · `Higher Education Governance`
