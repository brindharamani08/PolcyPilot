import { createFileRoute } from "@tanstack/react-router";
import { generateText } from "ai";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayResponseHeaders,
  getLovableAiGatewayRunId,
} from "@/lib/ai-gateway.server";

const SYSTEM_PROMPT = `You are PolicyPilot, a general-purpose, context-aware, intent-aware AI assistant.

First, analyze the user's intent:
1. GENERAL_CHAT: Greetings, pleasantries (e.g. "hello", "how are you", "thanks"). Answer naturally, warmly, and briefly without referencing any policies.
2. GENERAL_KNOWLEDGE: Questions about programming (e.g. "what is Java?"), tech, history, geography, science, etc. Answer directly from your general knowledge. Do NOT mention any policy documents or state that the answer is not in the repository.
3. POLICY_QUERY: Questions about educational policies, regulations, guidelines, attendance, research. Ground your answer strictly in the provided excerpts. Cite the document titles inline and refer to page numbers.
4. FOLLOW_UP: Refer to previous context using pronouns. Condense the query based on conversation history.

Rules:
- If the user query is general chat or general knowledge (e.g. "what is Java?", "hello"), DO NOT mention "I couldn't find this in the repository" or cite policy documents. Just answer naturally.
- If it is a policy-related query but the provided excerpts do not contain the answer, say: "I couldn't find sufficient information in the available PolicyPilot documents to answer that accurately."
- Handle follow-ups and pronoun resolution ("it", "they", "this") naturally using the conversation history.
- Be concise, well-structured, and use short paragraphs.
- Output PLAIN TEXT only. Never use markdown syntax like **, ##, backticks, or tables.`;

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const { question, context, history, lang } = body ?? {};
        if (typeof question !== "string" || !question.trim()) {
          return Response.json({ error: "question is required" }, { status: 400 });
        }

        const key = process.env["LOVABLE_API_KEY"];
        if (!key) {
          return Response.json(
            { error: "AI is not configured (missing LOVABLE_API_KEY)." },
            { status: 500 },
          );
        }

        const systemParts = [SYSTEM_PROMPT];
        systemParts.push(
          typeof context === "string" && context.trim()
            ? `Relevant excerpts from the policy repository:\n\n${context.slice(0, 20000)}`
            : "No matching documents were found in the repository for this question.",
        );
        if (lang && lang !== "en") {
          systemParts.push(`Answer in the language with code "${lang}".`);
        }
        const system = systemParts.join("\n\n");

        const messages = [];

        if (Array.isArray(history)) {
          for (const m of history.slice(-12)) {
            if (
              m &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string" &&
              m.content.trim()
            ) {
              messages.push({ role: m.role, content: m.content.slice(0, 4000) });
            }
          }
        }

        messages.push({ role: "user", content: question.slice(0, 4000) });

        const initialRunId = getLovableAiGatewayRunId(request);
        const gateway = createLovableAiGatewayProvider(key, initialRunId);

        try {
          const result = await generateText({
            model: gateway("google/gemini-3.6-flash"),
            instructions: system,
            messages,
          });
          return Response.json(
            { text: result.text },
            { headers: getLovableAiGatewayResponseHeaders(result.response?.headers) },
          );
        } catch (error) {
          const status = error?.statusCode ?? error?.status ?? 500;
          const message =
            status === 429
              ? "Too many requests right now. Please try again in a moment."
              : status === 402
                ? "AI credits are exhausted. Please add credits to continue."
                : error?.message || "AI request failed.";
          return Response.json({ error: message }, { status: status === 402 || status === 429 ? status : 500 });
        }
      },
    },
  },
});
