import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { DOCUMENTS } from "@/data/documents";
import { store, useStore } from "@/data/appStore";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  Search, 
  Eye, 
  Download, 
  Upload, 
  FileText, 
  Trash2,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Folder,
  Layers,
  Globe,
  Pencil,
  RefreshCw
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentViewer } from "@/components/DocumentViewer";

export const Route = createFileRoute("/admin/repository")({
  component: () => (
    <RoleGuard role="admin">
      <Repo />
    </RoleGuard>
  ),
});

const REGULATORS = [
  "UGC",
  "AICTE",
  "RBI",
  "SEBI",
  "CBDT",
  "CBIC",
  "MeitY",
  "Ministry of Education",
  "IRDAI",
  "TRAI",
  "Others",
];
const CATEGORIES = [
  "Education",
  "Banking",
  "Taxation",
  "Technology",
  "Securities",
  "Insurance",
  "Telecom",
  "Others",
];const YEARS = ["All Years", "2026", "2025", "2024", "2023", "2022", "2021", "2020", "Earlier"];
const TYPES = ["All Types", "Policy", "Regulation", "Guideline", "Notification", "Circular", "Minutes"];

function customToDoc(c) {
  return {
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
  };
}

function Repo() {
  const [q, setQ] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [scrapeOpen, setScrapeOpen] = useState(false);
  const [view, setView] = useState(null);
  const [editDoc, setEditDoc] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  // States for Category/Subcategory Tree
  const [selectedRegulator, setSelectedRegulator] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedYear, setSelectedYear] = useState("All Years");
  const [selectedType, setSelectedType] = useState("All Types");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const PER = 9;

  const [treeData, setTreeData] = useState([]);
  const [totalDocsCount, setTotalDocsCount] = useState(0);
  const [expandedRegs, setExpandedRegs] = useState({});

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

  const fetchPage = async () => {
    setLoading(true);
    try {
      const yearParam = selectedYear === "All Years" ? "" : selectedYear;
      const typeParam = selectedType === "All Types" ? "" : selectedType;
      const res = await api.documents.search(q, selectedRegulator, selectedCategory, page - 1, PER, "", yearParam, typeParam);
      setDocuments(res.content || []);
      setTotalPages(res.totalPages || 1);
      setTotalElements(res.totalElements || 0);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load repository documents: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllForTree();
  }, []);

  useEffect(() => {
    fetchPage();
  }, [q, selectedRegulator, selectedCategory, page, selectedYear, selectedType]);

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

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this document?")) return;
    try {
      await api.documents.delete(id);
      toast.success("Document deleted successfully!");
      fetchAllForTree();
      fetchPage();
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to delete document");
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

  const handleRefreshAll = () => {
    fetchAllForTree();
    fetchPage();
  };

  return (
    <AppShell role="admin">
      <BackButton to="/admin" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">
            Document Repository
          </h1>
          <p className="mt-1 text-muted-foreground">
            {selectedRegulator ? `${selectedRegulator}` : "All documents"}
            {selectedCategory ? ` › ${selectedCategory}` : ""}
            <span className="ml-1 text-xs">({totalElements} items total)</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setScrapeOpen(true)}
            variant="outline"
            className="border-primary/20 hover:bg-primary/5 text-primary"
          >
            <Globe className="mr-1.5 h-4 w-4" /> Web Scraper Ingestion
          </Button>
          <Button
            onClick={() => setUploadOpen(true)}
            className="gradient-primary-bg text-primary-foreground shadow-glow"
          >
            <Upload className="mr-1.5 h-4 w-4" /> Upload document
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row mt-6">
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
                    ? "bg-primary/15 text-primary font-semibold"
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
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-[1fr_150px_150px]">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search documents…"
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
          </div>

          {loading ? (
            <Card className="p-10 text-center text-muted-foreground">
              Loading documents...
            </Card>
          ) : documents.length === 0 ? (
            <Card className="p-10 text-center text-muted-foreground">
              No documents found.
            </Card>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {documents.map((d) => (
                  <Card key={d.id} className="transition hover:shadow-glow">
                    <CardContent className="p-5 flex flex-col justify-between h-full min-h-[220px]">
                      <div>
                        <div className="flex items-center justify-between">
                          <Badge variant="secondary">{d.regulator}</Badge>
                          <Badge className="bg-primary/15 text-primary border-0">Real DB</Badge>
                        </div>
                        <h3 className="mt-2 line-clamp-2 font-display font-semibold">
                          {d.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {d.description || "No description provided."}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                          <Badge variant="outline">{d.category}</Badge>
                          <Badge variant="outline">{d.status}</Badge>
                          <Badge variant="outline">{d.pages} pages</Badge>
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2 pt-2 border-t">
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => setView(d)}
                        >
                          <Eye className="mr-1.5 h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          title="Edit Metadata"
                          onClick={() => setEditDoc(d)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownload(d)}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(d.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} onRefresh={handleRefreshAll} />
      <ScrapeDialog open={scrapeOpen} onOpenChange={setScrapeOpen} onRefresh={handleRefreshAll} />
      <EditMetadataDialog doc={editDoc} open={!!editDoc} onOpenChange={(v) => !v && setEditDoc(null)} onRefresh={handleRefreshAll} />
      <DocumentViewer
        doc={view}
        open={!!view}
        onOpenChange={(v) => !v && setView(null)}
      />
    </AppShell>
  );
}

function UploadDialog({ open, onOpenChange, onRefresh }) {
  const [title, setTitle] = useState("");
  const [regulator, setRegulator] = useState("UGC");
  const [category, setCategory] = useState("Education");
  const [issueDate, setIssueDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [description, setDescription] = useState("");
  const [keywords, setKeywords] = useState("");
  const [pages, setPages] = useState(10);
  const [status, setStatus] = useState("Active");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);

  const reset = () => {
    setTitle("");
    setDescription("");
    setKeywords("");
    setPages(10);
    setFile(null);
  };

  const onFile = (f) => {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) {
      toast.error("File too large (max 15 MB)");
      return;
    }
    setFile({ name: f.name, rawFile: f });
  };

  const save = async () => {
    if (!title.trim() || !description.trim()) {
      toast.error("Title and description are required.");
      return;
    }
    if (!file) {
      toast.error("Please select a file to upload.");
      return;
    }
    
    setLoading(true);
    toast.info("Uploading document to repository...");
    
    try {
      const metadata = {
        title: title.trim(),
        regulator,
        category,
        issueDate,
        effectiveDate,
        description: description.trim(),
        keywords: keywords
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        pages: Math.max(1, Math.min(999, Number(pages) || 1)),
        status,
        repository: "Primary",
      };
      
      await api.documents.upload(file.rawFile, metadata);
      toast.success("Document uploaded successfully to database");
      reset();
      onOpenChange(false);
      if (typeof onRefresh === "function") {
        onRefresh();
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to upload document");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Upload document</DialogTitle>
        </DialogHeader>
        <div className="grid max-h-[65vh] gap-3 overflow-y-auto pr-1">
          <div>
            <Label>Document name *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. RBI Master Direction on KYC"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Regulator</Label>
              <select
                value={regulator}
                onChange={(e) => setRegulator(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                {REGULATORS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Category</Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                {CATEGORIES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Issue date</Label>
              <Input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Effective date</Label>
              <Input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label>Description *</Label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <Label>Keywords (comma separated)</Label>
            <Input
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="KYC, AML, banking"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Pages</Label>
              <Input
                type="number"
                min={1}
                value={pages}
                onChange={(e) => setPages(Number(e.target.value))}
              />
            </div>
            <div>
              <Label>Status</Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                {["Active", "Draft", "Superseded"].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <Label>Attach file (from file manager)</Label>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.html,.txt,application/pdf"
              hidden
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <div className="mt-1 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                <FileText className="mr-1.5 h-4 w-4" /> Choose file
              </Button>
              <span className="truncate text-xs text-muted-foreground">
                {file ? file.name : "No file selected"}
              </span>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={save}
            className="gradient-primary-bg text-primary-foreground"
          >
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ScrapeDialog({ open, onOpenChange, onRefresh }) {
  const [activeTab, setActiveTab] = useState("crawler"); // "crawler" | "manual"
  const [url, setUrl] = useState("");
  const [manualLoading, setManualLoading] = useState(false);
  
  // Crawler states
  const [sources, setSources] = useState([]);
  const [progresses, setProgresses] = useState({});
  const [loadingSources, setLoadingSources] = useState(false);
  const [stats, setStats] = useState(null);
  const pollingRef = useRef({});

  const fetchSources = async () => {
    setLoadingSources(true);
    try {
      const res = await api.documents.getSources();
      setSources(res || []);
      res.forEach(src => {
        if (src.status === "CRAWLING") {
          startPolling(src.id);
        }
      });
      const statistics = await api.documents.getScrapeStatistics();
      setStats(statistics);
    } catch (err) {
      console.error("Failed to load sources or stats:", err);
    } finally {
      setLoadingSources(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchSources();
    }
    return () => {
      Object.values(pollingRef.current).forEach(clearInterval);
      pollingRef.current = {};
    };
  }, [open]);

  const startPolling = (sourceId) => {
    if (pollingRef.current[sourceId]) return;
    
    // Poll progress every 2 seconds
    pollingRef.current[sourceId] = setInterval(async () => {
      try {
        const prog = await api.documents.getScrapeProgress(sourceId);
        setProgresses(prev => ({ ...prev, [sourceId]: prog }));
        
        if (prog.status !== "CRAWLING") {
          clearInterval(pollingRef.current[sourceId]);
          delete pollingRef.current[sourceId];
          // Refresh sources to sync state
          const res = await api.documents.getSources();
          setSources(res || []);
          if (onRefresh) onRefresh();
        }
      } catch (err) {
        console.error("Progress polling failed:", err);
      }
    }, 2000);
  };

  const handleToggleSource = async (id, currentEnabled) => {
    try {
      await api.documents.toggleSource(id, !currentEnabled);
      toast.success("Source status updated");
      fetchSources();
    } catch (err) {
      toast.error("Failed to update status: " + err.message);
    }
  };

  const handleTriggerScrape = async (id) => {
    toast.info("Triggering recursive crawlers for official bulletins...");
    try {
      await api.documents.triggerBulkScrape(id);
      toast.success("Web crawler started in background");
      startPolling(id);
      fetchSources();
    } catch (err) {
      toast.error("Failed to start crawler: " + err.message);
    }
  };

  const handleCancelScrape = async (id) => {
    toast.info("Sending cancellation request...");
    try {
      await api.documents.cancelScrape(id);
      toast.success("Cancellation request sent successfully");
      fetchSources();
    } catch (err) {
      toast.error("Failed to cancel crawler: " + err.message);
    }
  };

  const handleResumeScrape = async (id) => {
    toast.info("Resuming crawl from database checkpoints...");
    try {
      await api.documents.resumeScrape(id);
      toast.success("Web crawler resumed in background");
      startPolling(id);
      fetchSources();
    } catch (err) {
      toast.error("Failed to resume crawler: " + err.message);
    }
  };


  const handleManualScrape = async () => {
    if (!url.trim()) {
      toast.error("Please enter a URL.");
      return;
    }
    setManualLoading(true);
    toast.info("Scraping regulatory page for policies...");
    try {
      const res = await api.documents.scrape(url.trim());
      toast.success(res.message || "Scraping completed successfully! Documents ingested.");
      setUrl("");
      onOpenChange(false);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to scrape URL");
    } finally {
      setManualLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="shrink-0 mb-4">
          <DialogTitle className="font-display flex items-center justify-between w-full text-2xl font-bold text-foreground">
            <span className="flex items-center gap-2">
              <Globe className="h-6 w-6 text-primary animate-pulse" /> Policy Ingestion Portal
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                fetchSources();
                fetchStats();
              }}
              className="text-xs flex items-center gap-1 border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/40"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Registry
            </Button>
          </DialogTitle>
        </DialogHeader>

        {/* Tab Selector */}
        <div className="flex border-b border-border mb-4 shrink-0">
          <button
            onClick={() => setActiveTab("crawler")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${
              activeTab === "crawler"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Official Bulletins Crawler
          </button>
          <button
            onClick={() => setActiveTab("manual")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${
              activeTab === "manual"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Manual Web URL Ingest
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto pr-1">
          {activeTab === "crawler" ? (
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Trigger autonomous crawlers to run spider-traversals on official university/regulator bulletin boards. Crawlers recursively map listing indices, follow pagination levels, discover nested PDFs, deduplicate contents via checksum, and extract structured policies.
              </p>

              {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border border-border/60 bg-muted/20 rounded-xl p-3 text-card-foreground">
                  <div className="text-center p-2 border-r border-border/40 last:border-r-0">
                    <div className="text-lg font-bold text-foreground">{stats.sources}</div>
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Sources</div>
                  </div>
                  <div className="text-center p-2 border-r border-border/40 last:border-r-0">
                    <div className="text-lg font-bold text-primary">{stats.urlsDiscovered}</div>
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Discovered</div>
                  </div>
                  <div className="text-center p-2 border-r border-border/40 last:border-r-0">
                    <div className="text-lg font-bold text-emerald-500">{stats.documentsIndexed}</div>
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Indexed</div>
                  </div>
                  <div className="text-center p-2">
                    <div className="text-lg font-bold text-red-500">{stats.failures}</div>
                    <div className="text-[10px] text-muted-foreground uppercase font-semibold">Failures</div>
                  </div>
                </div>
              )}

              {loadingSources && sources.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Loading registry sources...</div>
              ) : (
                <div className="space-y-4">
                  {sources.map((src) => {
                    const prog = progresses[src.id] || { 
                      status: src.status, 
                      discovered: src.documentsDiscovered || 0, 
                      downloaded: src.documentsDownloaded || 0, 
                      processed: src.documentsProcessed || 0, 
                      duplicates: src.duplicates || 0, 
                      failed: src.failures || 0, 
                      percentage: src.percentage || 0.0,
                      currentDocument: src.currentDocument || "" 
                    };
                    const isCrawling = prog.status === "CRAWLING";
                    
                    return (
                      <div key={src.id} className="border border-border/80 rounded-xl p-4 bg-card hover:bg-card/80 transition-all flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-foreground text-sm font-display">{src.name}</span>
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/20 border-none font-medium px-2.5 py-0.5 text-[10px]">
                                {src.organization}
                              </Badge>
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-1 truncate max-w-[400px]">
                              Seed: <span className="text-foreground">{src.seedUrl}</span>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-3">
                            {/* Toggle Switch */}
                            <label className="relative inline-flex items-center cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={src.enabled}
                                onChange={() => handleToggleSource(src.id, src.enabled)}
                                disabled={isCrawling}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                              <span className="ml-2 text-xs font-medium text-muted-foreground">
                                {src.enabled ? "Enabled" : "Disabled"}
                              </span>
                            </label>

                            {/* Trigger / Cancel / Resume Actions */}
                            {isCrawling ? (
                              <Button
                                onClick={() => handleCancelScrape(src.id)}
                                size="sm"
                                variant="destructive"
                                className="font-semibold bg-red-600 hover:bg-red-700 text-white"
                              >
                                Cancel Scrape
                              </Button>
                            ) : (
                              <Button
                                onClick={() => (prog.status === "FAILED" || prog.status === "CANCELLED") ? handleResumeScrape(src.id) : handleTriggerScrape(src.id)}
                                disabled={!src.enabled}
                                size="sm"
                                className="gradient-primary-bg text-primary-foreground font-semibold"
                              >
                                {(prog.status === "FAILED" || prog.status === "CANCELLED") ? "Resume Scrape" : "Trigger Scrape"}
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Progress Status Bar */}
                        {prog.status && prog.status !== "IDLE" && (
                          <div className="mt-2 space-y-2 border-t border-border/40 pt-3">
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <span className={`${isCrawling ? "text-primary animate-pulse" : prog.status === "COMPLETED" ? "text-emerald-500" : "text-red-500"} flex items-center gap-1.5`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${isCrawling ? "bg-primary animate-ping" : prog.status === "COMPLETED" ? "bg-emerald-500" : "bg-red-500"}`}></span>
                                {isCrawling ? "Background Spider Running..." : `Execution ${prog.status}`}
                              </span>
                              <span className="text-muted-foreground">Discovered: {prog.discovered} docs</span>
                            </div>
                            
                            {/* Progress bar loader */}
                            <div className="w-full bg-muted rounded-full h-2 overflow-hidden relative">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${isCrawling ? "bg-primary animate-shimmer" : prog.status === "COMPLETED" ? "bg-emerald-500" : "bg-red-500"}`}
                                style={{ width: `${Math.max(10, Math.min(100, prog.percentage || (prog.processed / (prog.discovered || 1)) * 100))}%` }}
                              ></div>
                            </div>

                            <div className="grid grid-cols-4 gap-2 text-[10px] text-center text-muted-foreground font-medium mt-1">
                              <div className="bg-primary/5 rounded py-1 px-2 border border-primary/10">
                                <span className="font-bold text-primary block text-xs">{prog.downloaded}</span>
                                Ingested
                              </div>
                              <div className="bg-yellow-500/5 rounded py-1 px-2 border border-yellow-500/10">
                                <span className="font-bold text-yellow-500 block text-xs">{prog.duplicates}</span>
                                Duplicates
                              </div>
                              <div className="bg-red-500/5 rounded py-1 px-2 border border-red-500/10">
                                <span className="font-bold text-red-500 block text-xs">{prog.failed}</span>
                                Failed
                              </div>
                              <div className="bg-emerald-500/5 rounded py-1 px-2 border border-emerald-500/10">
                                <span className="font-bold text-emerald-500 block text-xs">{prog.processed}</span>
                                Pages Indexed
                              </div>
                            </div>

                            {prog.currentDocument && (
                              <div className="text-[10px] text-muted-foreground truncate italic mt-1.5">
                                {isCrawling ? "Current target: " : "Last targeted: "}<span className="text-foreground">{prog.currentDocument}</span>
                              </div>
                            )}

                            {prog.errorMessage && (
                              <div className="text-[10px] text-red-500 font-semibold mt-1 border-t border-border/10 pt-1">
                                Last Error: <span className="text-red-400 font-medium">{prog.errorMessage}</span>
                              </div>
                            )}

                            {!isCrawling && src.lastCrawledAt && (
                              <div className="text-[10px] text-muted-foreground text-right mt-1 border-t border-border/20 pt-1">
                                Execution Finished: {new Date(src.lastCrawledAt).toLocaleString()}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <p className="text-xs text-muted-foreground">
                Enter an official UGC or AICTE regulatory page URL. The scraper will extract PDF links, verify checksums to avoid duplicates, parse content, and auto-generate AI metadata using Gemini.
              </p>
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-foreground">Approved Source URL</Label>
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://www.ugc.gov.in/pdfnews/... or local test page"
                  className="bg-background border-border"
                />
                <span className="text-[10px] text-muted-foreground block">
                  Only approved regulatory domains (e.g. *.ugc.gov.in, *.aicte-india.org, localhost) are permitted.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-border">
                <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                <Button onClick={handleManualScrape} disabled={manualLoading} className="gradient-primary-bg text-primary-foreground font-semibold">
                  {manualLoading ? "Scraping..." : "Start Ingestion"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditMetadataDialog({ doc, open, onOpenChange, onRefresh }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [regulator, setRegulator] = useState("Others");
  const [category, setCategory] = useState("Others");
  const [subcategory, setSubcategory] = useState("");
  const [publicationYear, setPublicationYear] = useState("");
  const [documentType, setDocumentType] = useState("PDF");
  const [keywords, setKeywords] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [officialSource, setOfficialSource] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [version, setVersion] = useState("");
  const [status, setStatus] = useState("Active");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (doc) {
      setTitle(doc.title || "");
      setDescription(doc.description || "");
      setRegulator(doc.regulator || "Others");
      setCategory(doc.category || "Others");
      setSubcategory(doc.subcategory || "");
      setPublicationYear(doc.publicationYear || "");
      setDocumentType(doc.fileType || "PDF");
      setKeywords(Array.isArray(doc.keywords) ? doc.keywords.join(", ") : "");
      setSourceUrl(doc.sourceUrl || "");
      setOfficialSource(doc.officialSource || "");
      setEffectiveDate(doc.effectiveDate || "");
      setVersion(doc.version || "");
      setStatus(doc.status || "Active");
    }
  }, [doc]);

  const save = async () => {
    if (!title.trim()) {
      toast.error("Document Title is required.");
      return;
    }
    if (!documentType.trim()) {
      toast.error("Document Type is required.");
      return;
    }
    if (publicationYear && (Number(publicationYear) < 1800 || Number(publicationYear) > 2100)) {
      toast.error("Invalid publication year (1800-2100).");
      return;
    }

    setLoading(true);
    toast.info("Saving metadata changes...");

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        regulator,
        category,
        subcategory: subcategory.trim(),
        publicationYear: publicationYear ? Number(publicationYear) : null,
        documentType: documentType.trim(),
        keywords: keywords
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        sourceUrl: sourceUrl.trim(),
        officialSource: officialSource.trim(),
        effectiveDate: effectiveDate || null,
        version: version.trim(),
        status
      };

      await api.documents.updateMetadata(doc.id, payload);
      toast.success("Document metadata updated successfully!");
      onOpenChange(false);
      if (typeof onRefresh === "function") {
        onRefresh();
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to update metadata");
    } finally {
      setLoading(false);
    }
  };

  if (!doc) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="shrink-0 mb-2">
          <DialogTitle className="font-display text-xl font-bold flex items-center gap-2">
            <Pencil className="h-5 w-5 text-primary" /> Edit Document Metadata
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-2 space-y-4">
          {/* Read-Only File Info Section */}
          <div className="bg-muted/30 border rounded-xl p-3.5 space-y-2 text-xs">
            <h4 className="font-semibold text-foreground uppercase tracking-wider text-[10px]">Original File Information</h4>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-muted-foreground">
              <div><span className="font-medium text-foreground">Document ID:</span> <code className="bg-background px-1 py-0.5 rounded text-[10px] select-all">{doc.id}</code></div>
              <div><span className="font-medium text-foreground">Original Name:</span> <span className="truncate">{doc.originalFilename || doc.storageKey || "N/A"}</span></div>
              <div className="col-span-2 truncate"><span className="font-medium text-foreground">SHA-256 Checksum:</span> <code className="bg-background px-1 py-0.5 rounded text-[10px] select-all">{doc.checksum || "N/A"}</code></div>
              <div><span className="font-medium text-foreground">File Size:</span> {doc.size ? `${(doc.size / 1024).toFixed(1)} KB` : "N/A"}</div>
              <div><span className="font-medium text-foreground">Indexed Pages:</span> {doc.pages} pages</div>
            </div>
          </div>

          {/* Editable Fields Section */}
          <div className="space-y-3.5">
            <h4 className="font-semibold text-foreground uppercase tracking-wider text-[10px] border-b pb-1">Editable Metadata</h4>
            
            <div>
              <Label className="text-xs font-semibold">Document Title *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document Title"
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Regulator</Label>
                <select
                  value={regulator}
                  onChange={(e) => setRegulator(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
                >
                  {REGULATORS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-xs font-semibold">Category</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Subcategory</Label>
                <Input
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  placeholder="e.g. Affiliation, Syllabus"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Publication Year</Label>
                <Input
                  type="number"
                  value={publicationYear}
                  onChange={(e) => setPublicationYear(e.target.value)}
                  placeholder="e.g. 2026"
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Document Type *</Label>
                <Input
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  placeholder="e.g. PDF, Guideline"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Status</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
                >
                  {["Active", "Draft", "Superseded"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold">Version</Label>
                <Input
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="e.g. v1.0"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Effective Date</Label>
                <Input
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label className="text-xs font-semibold">Source URL</Label>
                <Input
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://example.edu/policy.pdf"
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label className="text-xs font-semibold">Official Source / Issuing Authority</Label>
                <Input
                  value={officialSource}
                  onChange={(e) => setOfficialSource(e.target.value)}
                  placeholder="e.g. UGC Secretariat"
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold">Description</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description of the policy document..."
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold">Keywords (comma separated)</Label>
              <Input
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="e.g. attendance, regulation, compliance"
                className="mt-1"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 pt-3 border-t mt-3 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={save}
            disabled={loading}
            className="gradient-primary-bg text-primary-foreground font-semibold"
          >
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
