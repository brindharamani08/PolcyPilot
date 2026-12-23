import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Activity,
  AlertTriangle,
  TrendingUp,
  Filter,
} from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
  Legend,
  PieChart,
  Pie,
} from "recharts";

export const Route = createFileRoute("/admin/risk")({
  component: () => (
    <RoleGuard role="admin">
      <Risk />
    </RoleGuard>
  ),
});

function scoreFor(d) {
  const issueDateStr = d.issueDate || d.createdAt || new Date().toISOString();
  const age =
    (Date.now() - new Date(issueDateStr).getTime()) /
    (1000 * 60 * 60 * 24 * 365);
  const keywordsCount = Array.isArray(d.keywords) ? d.keywords.length : 0;
  let s =
    30 +
    keywordsCount * 7 +
    (d.status === "Draft" ? 25 : 0) -
    Math.max(0, isNaN(age) ? 0 : age * 4);
  if (d.regulator === "RBI" || d.regulator === "SEBI") s += 8;
  if (d.category === "Banking" || d.category === "Securities") s += 5;
  if (d.pages > 100) s += 4;
  
  if (d.workflowVulnerabilityScore != null) {
    s += d.workflowVulnerabilityScore * 0.25;
  }
  return Math.max(0, Math.min(100, Math.round(s)));
}

function level(score) {
  if (score >= 75)
    return {
      label: "Critical",
      color: "text-destructive",
      bg: "bg-destructive/10",
      chip: "destructive",
      fill: "#ef4444",
    };
  if (score >= 55)
    return {
      label: "High",
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10",
      chip: "secondary",
      fill: "#f59e0b",
    };
  if (score >= 35)
    return {
      label: "Medium",
      color: "text-yellow-600 dark:text-yellow-400",
      bg: "bg-yellow-500/10",
      chip: "outline",
      fill: "#eab308",
    };
  return {
    label: "Low",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
    chip: "outline",
    fill: "#10b981",
  };
}

function Risk() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.documents.search("", "", "", 0, 1000)
      .then((res) => {
        setDocuments(res.content || []);
      })
      .catch((err) => {
        console.error(err);
        toast.error("Failed to load documents for risk calculation");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleAnalyzeWorkflow = (e, id, force = false) => {
    e.stopPropagation();
    toast.promise(
      api.documents.analyzeWorkflow(id, force)
        .then((res) => {
          // Check if API wraps with standard ApiResponse structure
          const updatedDoc = res.data || res;
          setDocuments((prev) =>
            prev.map((doc) => (doc.id === id ? updatedDoc : doc))
          );
          return updatedDoc;
        }),
      {
        loading: force ? "Re-analyzing workflow vulnerability..." : "Analyzing workflow vulnerability...",
        success: "Workflow vulnerability analysis completed!",
        error: "Failed to analyze workflow vulnerability.",
      }
    );
  };

  const handleBulkAnalyze = () => {
    toast.promise(
      api.documents.bulkAnalyzeWorkflows()
        .then(() => {
          return api.documents.search("", "", "", 0, 1000);
        })
        .then((res) => {
          setDocuments(res.content || []);
        }),
      {
        loading: "Running bulk workflow compliance analysis...",
        success: "Bulk workflow analysis completed successfully!",
        error: "Failed to execute bulk workflow analysis.",
      }
    );
  };

  const all = useMemo(
    () =>
      documents.map((d) => ({
        d,
        score: scoreFor(d),
        lv: level(scoreFor(d)),
      })).sort((a, b) => b.score - a.score),
    [documents],
  );
  const [q, setQ] = useState("");
  const [reg, setReg] = useState("all");
  const [lvFilter, setLvFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);
  
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [q, reg, lvFilter]);

  const filtered = all.filter((x) => {
    if (reg !== "all" && x.d.regulator !== reg) return false;
    if (lvFilter !== "all" && x.lv.label !== lvFilter) return false;
    if (q && !x.d.title.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const paginated = useMemo(() => {
    const start = (page - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
  }, [filtered, page]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;

  const regs = useMemo(() => Array.from(new Set(documents.map((d) => d.regulator))), [documents]);
  
  const buckets = useMemo(() => {
    const b = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    all.forEach((x) => {
      b[x.lv.label]++;
    });
    return b;
  }, [all]);

  const bucketsData = useMemo(() => {
    return Object.entries(buckets).map(([name, value]) => ({
      name,
      value,
      fill: level(
        name === "Critical"
          ? 90
          : name === "High"
            ? 65
            : name === "Medium"
              ? 45
              : 20,
      ).fill,
    }));
  }, [buckets]);
  
  const avg = useMemo(() => {
    if (all.length === 0) return 0;
    return Math.round(all.reduce((s, x) => s + x.score, 0) / all.length);
  }, [all]);

  const byReg = useMemo(() => {
    return Array.from(new Set(documents.map((d) => d.regulator)))
      .map((r) => {
        const xs = all.filter((x) => x.d.regulator === r);
        return {
          name: r,
          avg: Math.round(
            xs.reduce((s, x) => s + x.score, 0) / Math.max(1, xs.length),
          ),
        };
      })
      .sort((a, b) => b.avg - a.avg);
  }, [documents, all]);

  const summary = [
    {
      label: "Avg risk score",
      value: avg,
      icon: Activity,
      tint: "from-indigo-500 to-purple-500",
    },
    {
      label: "Critical items",
      value: buckets.Critical,
      icon: AlertTriangle,
      tint: "from-red-500 to-rose-500",
    },
    {
      label: "High risk",
      value: buckets.High,
      icon: ShieldAlert,
      tint: "from-amber-500 to-orange-500",
    },
    {
      label: "Tracked obligations",
      value: all.length,
      icon: TrendingUp,
      tint: "from-emerald-500 to-teal-500",
    },
  ];

  return (
    <AppShell role="admin">
      <BackButton to="/admin" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">AI Risk Predictor</h1>
          <p className="mt-1 text-muted-foreground">
            Dynamic risk scoring across recency, scope, regulator, and status.
          </p>
        </div>
        <Button onClick={handleBulkAnalyze} className="shadow-glow gradient-primary-bg text-white">
          Bulk Analyze Workflows
        </Button>
      </div>

      {/* KPI cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map((s) => (
          <Card key={s.label} className="relative overflow-hidden">
            <div
              className={`pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gradient-to-br ${s.tint} opacity-20 blur-2xl`}
            />
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">
                  {s.label}
                </div>
                <div className="mt-1 font-display text-3xl font-bold">
                  {s.value}
                </div>
              </div>
              <div
                className={`rounded-xl bg-gradient-to-br ${s.tint} p-3 text-white shadow-glow`}
              >
                <s.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="font-display">Risk distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={bucketsData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {bucketsData.map((b, i) => (
                    <Cell key={i} fill={b.fill} />
                  ))}
                </Pie>
                <RTooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display">
              Average risk by regulator
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <BarChart data={byReg}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={70}
                />
                <YAxis domain={[0, 100]} />
                <RTooltip />
                <Bar dataKey="avg" radius={[6, 6, 0, 0]}>
                  {byReg.map((r, i) => (
                    <Cell key={i} fill={level(r.avg).fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="mt-6">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="h-4 w-4" /> Filter
          </div>
          <Input
            placeholder="Search title…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-xs"
          />
          <Select value={reg} onValueChange={setReg}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Regulator" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All regulators</SelectItem>
              {regs.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={lvFilter} onValueChange={setLvFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Risk level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All levels</SelectItem>
              {["Critical", "High", "Medium", "Low"].map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ml-auto text-sm text-muted-foreground">
            {filtered.length} of {all.length}
          </div>
        </CardContent>
      </Card>

      {/* Risk list */}
      <div className="mt-4 grid gap-3">
        {paginated.map(({ d, score, lv }) => {
          const isExpanded = expandedId === d.id;
          return (
            <Card
              key={d.id}
              className={`overflow-hidden transition hover:shadow-glow cursor-pointer ${isExpanded ? "border-primary/50 ring-1 ring-primary/20" : ""}`}
              onClick={() => setExpandedId(isExpanded ? null : d.id)}
            >
              <CardContent className="p-4 flex flex-col gap-3">
                <div className="grid gap-3 md:grid-cols-[1fr_240px_140px] md:items-center w-full">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{d.regulator}</Badge>
                      <Badge variant="outline">{d.category}</Badge>
                      <Badge
                        variant={lv.chip}
                        className={lv.bg + " " + lv.color + " border-0"}
                      >
                        {lv.label}
                      </Badge>
                      {d.status === "Draft" && (
                        <Badge variant="outline">Draft</Badge>
                      )}
                    </div>
                    <div className="mt-1.5 line-clamp-1 font-display font-semibold text-foreground">
                      {d.title}
                    </div>
                    <div className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {d.description || "No description available."}
                    </div>
                  </div>
                  <div>
                    <Progress value={score} className="h-2" />
                    <div className="mt-1 text-xs text-muted-foreground">
                      Effective {d.effectiveDate} • {d.pages}p
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 text-sm">
                    {score >= 75 ? (
                      <ShieldAlert className={"h-4 w-4 " + lv.color} />
                    ) : score >= 35 ? (
                      <ShieldQuestion className={"h-4 w-4 " + lv.color} />
                    ) : (
                      <ShieldCheck className={"h-4 w-4 " + lv.color} />
                    )}
                    <span className={"font-medium " + lv.color}>Risk: {score}</span>
                  </div>
                </div>

                {/* Expandable obligation details */}
                {isExpanded && (() => {
                  let analysis = null;
                  if (d.workflowAnalysisJson) {
                    try {
                      analysis = JSON.parse(d.workflowAnalysisJson);
                    } catch (e) {
                      console.error("Failed to parse analysis JSON", e);
                    }
                  }
                  return (
                    <div className="mt-3 border-t pt-4 text-xs grid gap-5 md:grid-cols-2 bg-muted/30 p-4 rounded-lg animate-in fade-in slide-in-from-top-1 duration-200" onClick={(e) => e.stopPropagation()}>
                      <div className="space-y-3">
                        <h4 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                          Risk Factors Breakdown
                        </h4>
                        <ul className="list-disc pl-4 space-y-1.5 text-muted-foreground">
                          <li><strong>Regulator Risk:</strong> {d.regulator === "RBI" || d.regulator === "SEBI" ? "High oversight regulator (+8)" : "Standard oversight regulator"}</li>
                          <li><strong>Status Factor:</strong> {d.status === "Draft" ? "Unpublished draft increases compliance risk (+25)" : "Active status"}</li>
                          <li><strong>Recency Factor:</strong> {Math.round((Date.now() - new Date(d.issueDate || d.createdAt || new Date()).getTime()) / (1000 * 60 * 60 * 24 * 365))} years since issue date. Older policies pose lower active risk.</li>
                          <li><strong>Keywords Density:</strong> {d.keywords?.length || 0} compliance tags found. Higher density suggests higher complexity.</li>
                          {d.workflowVulnerabilityScore != null && (
                            <li><strong>Workflow Vulnerability Contribution:</strong> +{(d.workflowVulnerabilityScore * 0.25).toFixed(1)} (Based on Workflow Score: {d.workflowVulnerabilityScore}/100)</li>
                          )}
                        </ul>

                        {d.workflowVulnerabilityScore != null ? (
                          <div className="mt-4 p-3 rounded-lg border border-primary/10 bg-primary/5">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-semibold text-foreground text-xs">Workflow Vulnerability</span>
                              <Badge className={
                                d.workflowVulnerabilityLevel === "CRITICAL" ? "bg-red-500 text-white border-0" :
                                d.workflowVulnerabilityLevel === "HIGH" ? "bg-orange-500 text-white border-0" :
                                d.workflowVulnerabilityLevel === "MEDIUM" ? "bg-yellow-500 text-black border-0" : "bg-green-500 text-white border-0"
                              }>{d.workflowVulnerabilityLevel} ({d.workflowVulnerabilityScore})</Badge>
                            </div>
                            {analysis && (
                              <div className="space-y-2">
                                <div>
                                  <strong className="text-foreground">Key Reasons:</strong>
                                  <ul className="list-disc pl-4 mt-1 space-y-1 text-muted-foreground">
                                    {analysis.reasons?.slice(0, 4).map((r, idx) => <li key={idx}>{r}</li>)}
                                  </ul>
                                </div>
                                {analysis.complexityIndicators && analysis.complexityIndicators.length > 0 && (
                                  <div>
                                    <strong className="text-foreground">Complexity Indicators:</strong>
                                    <ul className="list-disc pl-4 mt-1 space-y-1 text-muted-foreground">
                                      {analysis.complexityIndicators.slice(0, 3).map((c, idx) => <li key={idx}>{c}</li>)}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="mt-4 p-3 rounded-lg border border-dashed border-muted-foreground/30 text-center">
                            <p className="text-muted-foreground mb-2">Workflow vulnerability compliance analysis has not been performed yet.</p>
                            <Button size="xs" className="gradient-primary-bg text-white shadow-glow" onClick={(e) => handleAnalyzeWorkflow(e, d.id)}>
                              Analyze Workflow Risk
                            </Button>
                          </div>
                        )}
                        
                        <div className="mt-2 text-[10px] italic text-muted-foreground bg-accent/40 p-2.5 rounded border border-primary/10">
                          ⚠️ <strong>Disclaimer:</strong> AI-generated risk assessment. Verify with compliance teams.
                        </div>
                      </div>

                      <div className="space-y-3">
                        <h4 className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                          <Activity className="h-4 w-4 text-primary" />
                          Recommended Actions & Evidence
                        </h4>

                        {d.workflowVulnerabilityScore != null && analysis ? (
                          <div className="space-y-3">
                            <div>
                              <strong className="text-foreground text-xs block mb-1">Recommended Actions:</strong>
                              <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                                {analysis.recommendedActions?.slice(0, 4).map((a, idx) => <li key={idx}>{a}</li>)}
                              </ul>
                            </div>
                            
                            {analysis.criticalClauses && analysis.criticalClauses.length > 0 && (
                              <div>
                                <strong className="text-foreground text-xs block mb-1">Critical Clauses:</strong>
                                <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                                  {analysis.criticalClauses.slice(0, 3).map((cc, idx) => <li key={idx}>{cc}</li>)}
                                </ul>
                              </div>
                            )}

                            <div>
                              <strong className="text-foreground text-xs block mb-1">Evidence & Excerpts:</strong>
                              <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                                {analysis.evidence?.slice(0, 5).map((ev, idx) => (
                                  <div key={idx} className="p-2 rounded bg-card border border-muted">
                                    <div className="flex justify-between font-semibold text-[9px] text-primary">
                                      <span>Page {ev.page}</span>
                                      <span>{ev.reason}</span>
                                    </div>
                                    <p className="mt-1 italic text-muted-foreground text-[10px]">"{ev.excerpt}"</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                            
                            <div className="flex items-center justify-between pt-2 border-t text-[10px] text-muted-foreground">
                              <span>Source: {d.workflowAnalysisProvider || "Local"} • {new Date(d.workflowAnalyzedAt).toLocaleString()}</span>
                              <Button size="xs" variant="outline" onClick={(e) => handleAnalyzeWorkflow(e, d.id, true)}>
                                Re-analyze
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="text-muted-foreground space-y-2">
                              <p><strong>Action 1:</strong> {score >= 75 ? "🔴 Perform immediate compliance audit. Restructure associated institutional workflows." : score >= 55 ? "🟡 Review policy details and schedule compliance checks within 15 days." : "🟢 Schedule periodic review. Standard monitoring is sufficient."}</p>
                              <p><strong>Action 2:</strong> Ensure all relevant personnel are briefed on the policy's {d.category} requirements.</p>
                            </div>
                            <div className="mt-2 pt-2 border-t">
                              <span className="font-semibold text-foreground block mb-1">Risk Level Explanation:</span>
                              <p className="text-muted-foreground text-[11px]">
                                {score >= 75 ? "Critical level policies require urgent senior management review and immediate action." :
                                 score >= 55 ? "High level policies contain key regulatory rules requiring structured compliance frameworks." :
                                 score >= 35 ? "Medium level policies have minor regulatory impact and standard compliance workflows." :
                                 "Low level policies present minimal compliance impact."}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          );
        })}

        {filtered.length > 0 && (
          <div className="flex items-center justify-between pt-4 border-t text-sm">
            <span className="text-muted-foreground">
              Showing Page {page} of {totalPages} ({filtered.length} total items)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={(e) => {
                  e.stopPropagation();
                  setPage((p) => Math.max(1, p - 1));
                }}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page === totalPages}
                onClick={(e) => {
                  e.stopPropagation();
                  setPage((p) => Math.min(totalPages, p + 1));
                }}
              >
                Next
              </Button>
            </div>
          </div>
        )}

        {filtered.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No items match the current filters.
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
