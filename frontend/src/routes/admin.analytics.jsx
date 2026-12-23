import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { store, useStore } from "@/data/appStore";
import { useState, useEffect, useMemo } from "react";
import { api } from "@/lib/api";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
  Line,
  LineChart,
  PieChart,
  Pie,
  Cell,
  Legend,
  Area,
  AreaChart,
  RadialBarChart,
  RadialBar,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Download,
  MessagesSquare,
  FileText,
  Users,
  AlertTriangle,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/analytics")({
  component: () => (
    <RoleGuard role="admin">
      <Analytics />
    </RoleGuard>
  ),
});

const COLORS = [
  "#6366f1",
  "#06b6d4",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
];

function Analytics() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const loadAnalyticsData = async () => {
    setLoading(true);
    try {
      const res = await api.admin.dashboard();
      setData(res || null);
    } catch (err) {
      console.error("Failed to load analytics data", err);
      toast.error("Failed to load live analytics dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalyticsData();
  }, []);

  const byCat = useMemo(() => data?.byCategory || [], [data]);
  const byReg = useMemo(() => data?.byRegulator || [], [data]);
  const trend = useMemo(() => data?.trend || [], [data]);
  const ratings = useMemo(() => data?.ratings || [], [data]);
  const unanswered = useMemo(() => data?.unansweredAlerts || 0, [data]);

  const answeredRate = useMemo(() => {
    if (!data || !data.totalQuestions) return 0;
    return Math.max(0, Math.min(100, Math.round(((data.totalQuestions - data.unansweredAlerts) / data.totalQuestions) * 100)));
  }, [data]);

  const accuracy = useMemo(() => [{ name: "Answered", value: answeredRate, fill: "#10b981" }], [answeredRate]);

  const kpis = useMemo(() => {
    if (!data) return [];
    return [
      {
        label: "Total Questions",
        value: data.totalQuestions,
        icon: MessagesSquare,
        tint: "from-indigo-500 to-purple-500",
      },
      {
        label: "Active Users",
        value: data.activeUsers,
        icon: Users,
        tint: "from-cyan-500 to-blue-500",
      },
      {
        label: "Documents Indexed",
        value: data.documentsIndexed,
        icon: FileText,
        tint: "from-emerald-500 to-teal-500",
      },
      {
        label: "Unanswered Alerts",
        value: data.unansweredAlerts,
        icon: AlertTriangle,
        tint: "from-amber-500 to-red-500",
      },
    ];
  }, [data]);

  const exportCsv = () => {
    const rows = [
      "day,questions,answers",
      ...trend.map((t) => `${t.day},${t.questions},${t.answers}`),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "policypilot-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded");
  };

  return (
    <AppShell role="admin">
      <BackButton to="/admin" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">
            Analytics & Reports
          </h1>
          <p className="mt-1 text-muted-foreground">
            Live insights — updates dynamically as users interact.
          </p>
        </div>
        <Button
          onClick={exportCsv}
          className="gradient-primary-bg text-primary-foreground shadow-glow"
        >
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* KPIs */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="relative overflow-hidden">
            <div
              className={`pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gradient-to-br ${k.tint} opacity-20 blur-2xl`}
            />
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">
                  {k.label}
                </div>
                <div className="mt-1 font-display text-3xl font-bold">
                  {k.value}
                </div>
              </div>
              <div
                className={`rounded-xl bg-gradient-to-br ${k.tint} p-3 text-white shadow-glow`}
              >
                <k.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> Questions vs
              Answers (14 days)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="gq" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="day" />
                <YAxis allowDecimals={false} />
                <RTooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="questions"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fill="url(#gq)"
                />
                <Area
                  type="monotone"
                  dataKey="answers"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#ga)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display">Answer success rate</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <RadialBarChart
                innerRadius="60%"
                outerRadius="100%"
                data={accuracy}
                startAngle={90}
                endAngle={-270}
              >
                <RadialBar dataKey="value" cornerRadius={12} background />
                <text
                  x="50%"
                  y="50%"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-foreground font-display"
                  style={{ fontSize: 32, fontWeight: 700 }}
                >
                  {answeredRate}%
                </text>
              </RadialBarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display">
              Documents by category
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={byCat}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={100}
                  paddingAngle={3}
                >
                  {byCat.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <RTooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display">
              Top regulators by coverage
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <BarChart data={byReg.slice(0, 8)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={140} />
                <RTooltip />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {byReg.slice(0, 8).map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display">
              User feedback ratings
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <BarChart data={ratings}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="rating" />
                <YAxis allowDecimals={false} />
                <RTooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-display">
              Daily question volume
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="day" />
                <YAxis allowDecimals={false} />
                <RTooltip />
                <Line
                  type="monotone"
                  dataKey="questions"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
