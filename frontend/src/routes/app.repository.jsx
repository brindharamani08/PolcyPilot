import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { DOCUMENTS, getDocumentPages } from "@/data/documents";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Search,
  Bookmark,
  BookmarkCheck,
  Eye,
  Download,
  FileText,
  Send,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Layers,
  Sparkles,
} from "lucide-react";
import { useAuth, useLang } from "@/providers/AppProviders";
import { store, useStore } from "@/data/appStore";
import { toast } from "sonner";
import { generateAnswer } from "@/lib/ai-mock";

export const Route = createFileRoute("/app/repository")({
  component: () => (
    <RoleGuard role="user">
      <Repo />
    </RoleGuard>
  ),
});

const REPOS = ["All repositories", "Primary", "Secondary", "Archive", "Others"];
const CATS = [
  "All categories",
  "Education",
  "Banking",
  "Taxation",
  "Technology",
  "Securities",
  "Insurance",
  "Telecom",
  "Others",
];
const SORTS = ["Latest", "Oldest", "Title A→Z", "Title Z→A", "Pages", "Others"];
const YEARS = ["All Years", "2026", "2025", "2024", "2023", "2022", "2021", "2020", "Earlier"];
const TYPES = ["All Types", "Policy", "Regulation", "Guideline", "Notification", "Circular", "Minutes"];

function Repo() {
  const { user } = useAuth();
  const bookmarks = useStore(() =>
    store.getBookmarks().filter((b) => b.userId === user?.id),
  );
  const isBookmarked = (id) => bookmarks.some((b) => b.docId === id);
  const toggleBm = async (id) => {
    if (!user) return;
    const list = store.getBookmarks();
    const exists = list.find((b) => b.userId === user.id && b.docId === id);
    try {
      if (exists) {
        await api.documents.deleteBookmark(id);
        store.setBookmarks(list.filter((b) => b !== exists));
        toast.success("Bookmark removed");
      } else {
        await api.documents.addBookmark(id);
        store.setBookmarks([
          ...list,
          { userId: user.id, docId: id, at: new Date().toISOString() },
        ]);
        toast.success("Bookmarked");
      }
    } catch (err) {
      console.error("Failed to update bookmark in database", err);
      toast.toast ? toast.toast.error("Failed to update bookmark") : toast.error("Failed to update bookmark");
    }
  };

  const [q, setQ] = useState("");
  const [selectedRegulator, setSelectedRegulator] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sort, setSort] = useState("Latest");
  const [selectedYear, setSelectedYear] = useState("All Years");
  const [selectedType, setSelectedType] = useState("All Types");
  const [page, setPage] = useState(1);
  const PER = 9;

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  // States for the Category/Subcategory Sidebar Tree
  const [treeData, setTreeData] = useState([]);
  const [totalDocsCount, setTotalDocsCount] = useState(0);
  const [expandedRegs, setExpandedRegs] = useState({});

  // Compute Spring Data Sort string
  const sortParam = useMemo(() => {
    const map = {
      "Latest": "issueDate,desc",
      "Oldest": "issueDate,asc",
      "Title A→Z": "title,asc",
      "Title Z→A": "title,desc",
    };
    return map[sort] || "issueDate,desc";
  }, [sort]);

  // Fetch all documents on mount to build the Category Sidebar Tree counts
  const fetchAllForTree = async () => {
    try {
      const res = await api.documents.search("", "", "", 0, 1000);
      const all = res.content || [];
      setTotalDocsCount(all.length);
      
      const groups = {};
      all.forEach((d) => {
        const reg = d.regulator || "Others";
        const cat = d.category || "Others";
        if (!groups[reg]) {
          groups[reg] = { name: reg, count: 0, subcategories: {} };
        }
        groups[reg].count++;
        groups[reg].subcategories[cat] = (groups[reg].subcategories[cat] || 0) + 1;
      });

      const list = Object.values(groups).map((g) => ({
        name: g.name,
        count: g.count,
        subcategories: Object.entries(g.subcategories).map(([name, count]) => ({
          name,
          count,
        })),
      }));
      setTreeData(list);
    } catch (err) {
      console.error("Failed to build tree:", err);
    }
  };

  // Fetch current page content from backend
  const fetchPage = async () => {
    setLoading(true);
    try {
      const yearParam = selectedYear === "All Years" ? "" : selectedYear;
      const typeParam = selectedType === "All Types" ? "" : selectedType;
      const res = await api.documents.search(q, selectedRegulator, selectedCategory, page - 1, PER, sortParam, yearParam, typeParam);
      setDocuments(res.content || []);
      setTotalPages(res.totalPages || 1);
      setTotalElements(res.totalElements || 0);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load documents: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllForTree();
  }, []);

  useEffect(() => {
    fetchPage();
  }, [q, selectedRegulator, selectedCategory, page, sortParam, selectedYear, selectedType]);

  const handleDownload = async (d) => {
    toast.info("Downloading file...");
    try {
      const { blob, filename } = await api.documents.download(d.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Download completed successfully!");
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to download document");
    }
  };

  const toggleRegExpand = (name) => {
    setExpandedRegs((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  };

  const selectNode = (reg, cat = "") => {
    setSelectedRegulator(reg);
    setSelectedCategory(cat);
    setSelectedYear("All Years");
    setSelectedType("All Types");
    setPage(1);
  };

  const [view, setView] = useState(null);

  return (
    <AppShell role="user">
      <BackButton to="/app" />
      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Left Column: Expandable Category/Subcategory Tree Sidebar */}
        <div className="w-full shrink-0 lg:w-64">
          <Card className="p-4 shadow-card">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold">
              <Layers className="h-5 w-5 text-primary" />
              Document Categories
            </h2>
            <div className="space-y-1.5 text-sm">
              {/* All Documents Node */}
              <button
                onClick={() => selectNode("", "")}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                  selectedRegulator === ""
                    ? "bg-primary/15 text-primary font-semibold animate-pulse-once"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  All Documents
                </span>
                <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-xs">
                  {totalDocsCount}
                </Badge>
              </button>

              {/* Regulator Nodes */}
              {treeData.map((reg) => {
                const isExpanded = expandedRegs[reg.name];
                const isSelected = selectedRegulator === reg.name && selectedCategory === "";
                
                return (
                  <div key={reg.name} className="space-y-1">
                    <div
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 transition ${
                        isSelected
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-foreground hover:bg-accent/70"
                      }`}
                    >
                      <button
                        onClick={() => toggleRegExpand(reg.name)}
                        className="p-0.5 hover:bg-accent rounded text-muted-foreground transition"
                        aria-label={isExpanded ? "Collapse" : "Expand"}
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                      
                      <button
                        onClick={() => selectNode(reg.name, "")}
                        className="flex-1 px-1.5 text-left truncate font-medium"
                      >
                        {reg.name}
                      </button>
                      
                      <Badge variant="outline" className="rounded-full px-1.5 py-0 text-[10px]">
                        {reg.count}
                      </Badge>
                    </div>

                    {/* Subcategories (Category) */}
                    {isExpanded && (
                      <div className="ml-6 space-y-1 border-l pl-2">
                        {reg.subcategories.map((sub) => {
                          const isSubSelected = selectedRegulator === reg.name && selectedCategory === sub.name;
                          return (
                            <button
                              key={sub.name}
                              onClick={() => selectNode(reg.name, sub.name)}
                              className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs transition ${
                                isSubSelected
                                  ? "bg-primary/10 text-primary font-semibold"
                                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              <span className="text-[10px] text-muted-foreground">({sub.count})</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right Column: List and Pagination */}
        <div className="flex-1 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h1 className="font-display text-3xl font-bold">Document Repository</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {selectedRegulator ? `${selectedRegulator}` : "All documents"}
                {selectedCategory ? ` › ${selectedCategory}` : ""}
                <span className="ml-1 text-xs">({totalElements} items total)</span>
              </p>
            </div>
          </div>

          <Card className="p-3">
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-[1fr_130px_130px_140px]">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search titles, descriptions, keywords…"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  className="pl-8"
                />
              </div>
              <Select value={selectedYear} onValueChange={(v) => { setSelectedYear(v); setPage(1); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  {YEARS.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedType} onValueChange={(v) => { setSelectedType(v); setPage(1); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Document Type" />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sort} onValueChange={(v) => { setSort(v); setPage(1); }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORTS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Card>

          {loading ? (
            <Card className="p-10 text-center text-muted-foreground">
              Loading repository documents...
            </Card>
          ) : documents.length === 0 ? (
            <Card className="p-10 text-center text-muted-foreground">
              No documents found.
            </Card>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {documents.map((d) => (
                  <Card
                    key={d.id}
                    className="group flex flex-col transition hover:-translate-y-0.5 hover:shadow-glow"
                  >
                    <CardContent className="flex flex-1 flex-col gap-3 p-5">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="secondary" className="font-medium">
                          {d.regulator}
                        </Badge>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => toggleBm(d.id)}
                          aria-label="Bookmark"
                        >
                          {isBookmarked(d.id) ? (
                            <BookmarkCheck className="h-4 w-4 text-primary" />
                          ) : (
                            <Bookmark className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      <h3 className="line-clamp-2 font-display text-base font-semibold">
                        {d.title}
                      </h3>
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {d.description || "No description provided."}
                      </p>
                      <div className="mt-auto flex flex-wrap gap-1.5 text-xs">
                        <Badge variant="outline">{d.category}</Badge>
                        <Badge variant="outline">{d.pages} pages</Badge>
                        <Badge variant="outline">{d.fileType || "PDF"}</Badge>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => setView(d)}
                        >
                          <Eye className="mr-1.5 h-3.5 w-3.5" />
                          View Document
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownload(d)}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Pagination toolbar */}
              <div className="flex items-center justify-between pt-4 border-t text-sm">
                <span className="text-muted-foreground">
                  Showing Page {page} of {totalPages} ({totalElements} total items)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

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
        <FileText className="mr-1 inline h-3 w-3" /> Chat scoped to this
        document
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
