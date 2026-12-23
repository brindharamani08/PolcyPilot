import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { store, useStore } from "@/data/appStore";
import { useAuth, useLang } from "@/providers/AppProviders";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookmarkX, FileText, Send } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { generateAnswer } from "@/lib/ai-mock";

export const Route = createFileRoute("/app/bookmarks")({
  component: () => (
    <RoleGuard role="user">
      <Bookmarks />
    </RoleGuard>
  ),
});

function Bookmarks() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api.documents.getBookmarks()
      .then((res) => {
        setDocuments(res || []);
        // Sync local store
        const mapped = (res || []).map((d) => ({
          userId: user.id,
          docId: d.id,
          at: d.createdAt || new Date().toISOString(),
        }));
        store.setBookmarks(mapped);
      })
      .catch((err) => {
        console.error("Failed to load bookmarks", err);
        toast.error("Failed to load bookmarks");
      })
      .finally(() => setLoading(false));
  }, [user]);

  const docs = documents;
    
  const remove = async (id) => {
    try {
      await api.documents.deleteBookmark(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      store.setBookmarks(
        store
          .getBookmarks()
          .filter((b) => !(b.userId === user?.id && b.docId === id)),
      );
      toast.success("Removed");
    } catch (err) {
      console.error("Failed to remove bookmark", err);
      toast.error("Failed to remove bookmark");
    }
  };

  return (
    <AppShell role="user">
      <BackButton to="/app" />
      <h1 className="font-display text-3xl font-bold">Bookmarks</h1>
      <p className="mt-1 text-muted-foreground">
        {docs.length} bookmarked document{docs.length !== 1 && "s"}
      </p>
      {docs.length === 0 ? (
        <Card className="mt-6 p-10 text-center text-muted-foreground">
          No bookmarks yet.{" "}
          <Link to="/app/repository" className="text-primary hover:underline">
            Browse the repository
          </Link>
          .
        </Card>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {docs.map((d) => (
            <Card key={d.id}>
              <CardContent className="p-5">
                <Badge variant="secondary">{d.regulator}</Badge>
                <h3 className="mt-2 line-clamp-2 font-display font-semibold">
                  {d.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {d.description}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" className="flex-1" onClick={() => setView(d)}>
                    Open
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => remove(d.id)}
                  >
                    <BookmarkX className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <DocumentViewer doc={view} onClose={() => setView(null)} />
    </AppShell>
  );
}

function DocumentViewer({ doc, onClose }) {
  return (
    <Dialog
      open={!!doc}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="h-[88vh] max-w-6xl p-0 sm:p-0">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="font-display">{doc?.title}</DialogTitle>
          {doc && (
            <p className="text-xs text-muted-foreground">
              {doc.regulator} • {doc.pages} pages • {doc.fileType}
            </p>
          )}
        </DialogHeader>
        {doc && (
          <div className="grid h-[calc(88vh-70px)] min-h-0 grid-cols-1 lg:grid-cols-[1.4fr_1fr]">
            <div className="h-full border-r bg-muted/20">
              <iframe
                src={`http://localhost:8090/api/v1/documents/${doc.id}/view`}
                className="h-full w-full border-0"
                title={doc.title}
              />
            </div>
            <DocChat doc={doc} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DocChat({ doc }) {
  const { user } = useAuth();
  const { lang } = useLang();
  const [msgs, setMsgs] = useState([
    {
      role: "assistant",
      content: `Ask me anything about "${doc.title}". I'll answer only from this document.`,
    },
  ]);
  const [input, setInput] = useState("");
  const send = async () => {
    if (!input.trim()) return;
    const q = input.trim();
    const history = msgs.map((m) => ({ role: m.role, content: m.content }));
    setMsgs((m) => [...m, { role: "user", content: q }]);
    setInput("");
    const res = await generateAnswer(q, {
      scopeDoc: doc,
      lang,
      userEmail: user?.email,
      history,
    });
    const langNote = lang !== "en" ? ` (Translated for ${lang})` : "";
    setMsgs((m) => [
      ...m,
      {
        role: "assistant",
        content: res.text + langNote,
        citations: res.citations,
      },
    ]);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b bg-accent/30 px-4 py-2 text-xs font-medium">
        <FileText className="mr-1 inline h-3 w-3" /> Chat scoped to this document
      </div>
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-3">
          {msgs.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "gradient-primary-bg text-primary-foreground" : "bg-accent"}`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.citations?.length > 0 && (
                  <div className="mt-2 border-t border-foreground/10 pt-1.5 text-xs">
                    {m.citations.map((c, j) => (
                      <div key={j}>
                        📖 {c.docTitle} — page {c.page}/{c.totalPages}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
      <div className="flex gap-2 border-t p-3">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask about this document…"
        />
        <Button
          onClick={send}
          className="gradient-primary-bg text-primary-foreground"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
