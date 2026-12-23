import { DOCUMENTS, getDocumentPages } from "@/data/documents";
import { store } from "@/data/appStore";

function allDocs() {
  const custom = store.getCustomDocs().map((c) => ({
    id: c.id,
    title: c.title,
    regulator: c.regulator,
    category: c.category,
    issueDate: c.issueDate,
    effectiveDate: c.effectiveDate,
    description: c.description,
    keywords: c.keywords,
    pages: c.pages,
    status: c.status,
    fileType: c.fileType,
    repository: c.repository,
  }));
  return [...custom, ...DOCUMENTS];
}

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "is",
  "are",
  "was",
  "were",
  "be",
  "by",
  "with",
  "at",
  "as",
  "it",
  "that",
  "this",
  "what",
  "which",
  "who",
  "when",
  "where",
  "why",
  "how",
  "do",
  "does",
  "did",
  "can",
  "could",
  "should",
  "would",
  "will",
  "i",
  "you",
  "we",
  "they",
  "my",
  "your",
  "our",
  "their",
  "about",
  "into",
  "from",
  "tell",
  "me",
  "explain",
  "summarize",
  "summary",
  "please",
  "give",
  "show",
  "under",
  "over",
  "between",
  "across",
  "per",
  "via",
  "using",
  "provide",
  "need",
  "want",
]);

function tokenize(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function findRelevantDocs(question, scopeDocId) {
  const tokens = tokenize(question);
  if (tokens.length === 0) return [];
  const pool = scopeDocId
    ? allDocs().filter((d) => d.id === scopeDocId)
    : allDocs();
  const scored = pool
    .map((d) => {
      const hayParts = {
        title: d.title.toLowerCase(),
        desc: d.description.toLowerCase(),
        kw: d.keywords.map((k) => k.toLowerCase()),
        reg: d.regulator.toLowerCase(),
        cat: d.category.toLowerCase(),
      };
      let score = 0;
      for (const tok of tokens) {
        if (hayParts.kw.some((k) => k.includes(tok) || tok.includes(k)))
          score += 6;
        if (hayParts.title.includes(tok)) score += 4;
        if (hayParts.desc.includes(tok)) score += 2;
        if (hayParts.reg === tok || hayParts.reg.includes(tok)) score += 5;
        if (hayParts.cat.includes(tok)) score += 2;
      }
      // bigram bonus
      for (let i = 0; i < tokens.length - 1; i++) {
        const bg = tokens[i] + " " + tokens[i + 1];
        if (hayParts.title.includes(bg) || hayParts.desc.includes(bg))
          score += 5;
      }
      return { doc: d, score };
    })
    .sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score >= 4);
}

function bestPage(doc, question) {
  const tokens = tokenize(question);
  const pages = getDocumentPages(doc);
  let best = pages[0]?.page ?? 1;
  let bestScore = -1;
  for (const p of pages) {
    const c = p.content.toLowerCase();
    const s = tokens.reduce((n, t) => n + (c.includes(t) ? 1 : 0), 0);
    if (s > bestScore) {
      bestScore = s;
      best = p.page;
    }
  }
  return best;
}

function logUnanswered(question, opts) {
  const now = new Date();
  const alerts = store.getAlerts();
  alerts.unshift({
    id: "al-" + Date.now(),
    type: "unanswered",
    question,
    userEmail: opts?.userEmail,
    at: now.toISOString(),
    read: false,
  });
  store.setAlerts(alerts);
  return now;
}

function buildContext(top, question) {
  return top
    .map(({ doc }) => {
      const page = bestPage(doc, question);
      const pages = getDocumentPages(doc);
      const excerpt = pages
        .filter((p) => Math.abs(p.page - page) <= 1)
        .map((p) => `[page ${p.page}] ${p.content}`)
        .join("\n");
      return `### ${doc.title}\nRegulator: ${doc.regulator}\nCategory: ${doc.category}\nIssued: ${doc.issueDate} | Effective: ${doc.effectiveDate}\nSummary: ${doc.description}\nKeywords: ${doc.keywords.join(", ")}\nExcerpts:\n${excerpt}`;
    })
    .join("\n\n");
}

/** Deterministic offline fallback (used if the AI service is unavailable). */
export function generateAnswerLocal(question, opts) {
  const scoped = opts?.scopeDoc
    ? [{ doc: opts.scopeDoc, score: 99 }]
    : findRelevantDocs(question);
  if (scoped.length === 0) {
    const now = logUnanswered(question, opts);
    return {
      text: `Answer for your question is not found. We will work on it and update you ASAP.\n\nLogged at ${now.toLocaleDateString()} ${now.toLocaleTimeString()}.`,
      citations: [],
      notFound: true,
    };
  }
  const top = scoped.slice(0, 3);
  const citations = top.map(({ doc }) => ({
    docId: doc.id,
    docTitle: doc.title,
    page: bestPage(doc, question),
    totalPages: doc.pages,
  }));
  const lead = top[0].doc;
  const text = `Based on **${lead.title}** (${lead.regulator}, effective ${lead.effectiveDate}): ${lead.description} Key provisions cover ${lead.keywords.slice(0, 3).join(", ")}.${
    top.length > 1
      ? ` Related references: ${top
          .slice(1)
          .map((s) => s.doc.title)
          .join("; ")}.`
      : ""
  }`;
  return { text, citations, notFound: false };
}

/**
 * Real AI answer, grounded in the document repository.
 * Returns { text, citations, notFound }.
 */
export async function generateAnswer(question, opts) {
  const scoped = opts?.scopeDoc
    ? [{ doc: opts.scopeDoc, score: 99 }]
    : findRelevantDocs(question);
  const top = scoped.slice(0, 3);
  const citations = top.map(({ doc }) => ({
    docId: doc.id,
    docTitle: doc.title,
    page: bestPage(doc, question),
    totalPages: doc.pages,
  }));

  if (top.length === 0) logUnanswered(question, opts);

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        lang: opts?.lang,
        history: opts?.history,
        context: top.length ? buildContext(top, question) : "",
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.text) throw new Error(data?.error || "AI request failed");
    return { text: data.text, citations, notFound: top.length === 0 };
  } catch {
    if (top.length === 0) {
      const now = new Date();
      return {
        text: `Answer for your question is not found. We will work on it and update you ASAP.\n\nLogged at ${now.toLocaleDateString()} ${now.toLocaleTimeString()}.`,
        citations: [],
        notFound: true,
      };
    }
    return generateAnswerLocal(question, opts);
  }
}
