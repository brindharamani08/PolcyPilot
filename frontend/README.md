# PolicyPilot (React + JavaScript)

AI assistant for regulatory & policy documents. Fully converted to plain **React JavaScript** (no TypeScript syntax in `src`), with a **real AI chatbot** grounded in the document repository.

## Run locally (VS Code)

```bash
npm install
cp .env.example .env   # add your LOVABLE_API_KEY
npm run dev
```

Open http://localhost:8080

## Scripts
- `npm run dev` — dev server
- `npm run build` — production build
- `npm run preview` — preview the build
- `npm run lint` / `npm run format`

## Demo accounts
- Admin: Configure initial admin credentials via backend environment variables (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).
- Regular users: create one via **Get started** (email OTP is sent via SMTP).

## AI chatbot
- Server endpoint: `src/routes/api/chat.js` (Lovable AI Gateway, model `google/gemini-3.6-flash`).
- Retrieval + prompt building: `src/lib/ai-mock.js`
  - `findRelevantDocs()` scores repository documents and picks the best pages.
  - `generateAnswer()` sends question + document excerpts + conversation history to the API and returns text with citations.
  - `generateAnswerLocal()` is a deterministic offline fallback used if the AI service is unreachable.
- Handles general, technical and follow-up questions; unanswered questions are logged to the admin Alerts page.

Set `LOVABLE_API_KEY` in `.env` for AI answers; without it the app falls back to the offline answer engine.

## Stack
React 19, TanStack Start/Router, Vite, Tailwind CSS v4, shadcn/ui, Recharts, Vercel AI SDK.
