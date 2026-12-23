import { useEffect, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { getDocumentPages } from "@/data/documents";

const STOP = new Set([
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
]);

function tokens(q) {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

function highlight(text, q) {
  if (!q) return text;
  const toks = tokens(q);
  if (toks.length === 0) return text;
  const re = new RegExp(
    `(${toks.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "gi",
  );
  const parts = text.split(re);
  return parts.map((p, i) =>
    re.test(p) ? (
      <mark
        key={i}
        className="rounded bg-yellow-300/70 px-0.5 text-foreground dark:bg-yellow-400/40"
      >
        {p}
      </mark>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

export function DocumentViewer({
  doc,
  open,
  onOpenChange,
  initialPage = 1,
  query,
}) {
  const pages = useMemo(() => (doc ? getDocumentPages(doc) : []), [doc]);
  const pageRefs = useRef({});

  useEffect(() => {
    if (!open || !doc) return;
    const t = setTimeout(() => {
      pageRefs.current[initialPage]?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 150);
    return () => clearTimeout(t);
  }, [open, doc, initialPage]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[90vh] max-w-5xl p-0">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="font-display">{doc?.title}</DialogTitle>
          {doc && (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">{doc.regulator}</Badge>
              <Badge variant="outline">{doc.category}</Badge>
              <span>
                · {doc.pages} pages · effective {doc.effectiveDate}
              </span>
              {query && (
                <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-primary">
                  Highlighting: “{query.slice(0, 60)}”
                </span>
              )}
            </div>
          )}
        </DialogHeader>
        {doc && (
          <div className="h-[calc(90vh-70px)] w-full">
            <iframe
              src={`http://localhost:8090/api/v1/documents/${doc.id}/view#page=${initialPage}`}
              className="h-full w-full border-0"
              title={doc.title}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
