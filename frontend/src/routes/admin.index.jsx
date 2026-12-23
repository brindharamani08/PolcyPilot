import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, RoleGuard } from "@/components/app/AppShell";
import { useAuth } from "@/providers/AppProviders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Users,
  FolderOpenDot,
  MessagesSquare,
  BellRing,
  ShieldAlert,
  MessageSquareHeart,
  Sparkles,
} from "lucide-react";
import { store, useStore } from "@/data/appStore";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

export const Route = createFileRoute("/admin/")({
  component: () => (
    <RoleGuard role="admin">
      <AdminDash />
    </RoleGuard>
  ),
});

function AdminDash() {
  const { lastLogins } = useAuth();
  const fb = useStore(() => store.getFeedback());
  const alerts = useStore(() => store.getAlerts());

  const [loading, setLoading] = useState(true);
  const [realUsersCount, setRealUsersCount] = useState(0);
  const [realDocsCount, setRealDocsCount] = useState(0);
  const [activeChatsCount, setActiveChatsCount] = useState(0);
  const [totalQuestionsCount, setTotalQuestionsCount] = useState(0);
  const [realFeedbackCount, setRealFeedbackCount] = useState(0);
  const [byRegData, setByRegData] = useState([]);
  const [last7Data, setLast7Data] = useState([]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const usersRes = await api.admin.users("", 0, 1);
      setRealUsersCount(usersRes.totalElements ?? 0);

      const docsRes = await api.documents.search("", "", "", 0, 100);
      const docsList = docsRes.content || [];
      setRealDocsCount(docsRes.totalElements ?? docsList.length);

      const feedbacksRes = await api.admin.feedback();
      setRealFeedbackCount(feedbacksRes.length ?? 0);

      const regCounts = docsList.reduce((acc, doc) => {
        const regulator = doc.regulator || "Others";
        acc[regulator] = (acc[regulator] || 0) + 1;
        return acc;
      }, {});
      setByRegData(
        Object.entries(regCounts).map(([name, value]) => ({ name, value }))
      );

      const chatsRes = await api.chats.list(0, 100);
      const chatsList = chatsRes.content || [];
      setActiveChatsCount(chatsRes.totalElements ?? chatsList.length);

      const questionsCount = chatsList.reduce(
        (n, c) => n + (c.messages || []).filter((m) => m.role === "user").length,
        0
      );
      setTotalQuestionsCount(questionsCount);

      const sevenDays = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        const key = d.toISOString().slice(0, 10);
        const count = chatsList
          .flatMap((c) => c.messages || [])
          .filter((m) => m.role === "user" && m.createdAt && m.createdAt.startsWith(key)).length;
        return {
          day: d.toLocaleDateString(undefined, { weekday: "short" }),
          questions: count,
        };
      });
      setLast7Data(sevenDays);
    } catch (err) {
      console.error("Failed to load dashboard stats", err);
      toast.error("Failed to load dashboard stats: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const stats = [
    { label: "Users", value: realUsersCount, icon: Users, to: "/admin/users" },
    {
      label: "Documents",
      value: realDocsCount,
      icon: FolderOpenDot,
      to: "/admin/repository",
    },
    {
      label: "Total questions",
      value: totalQuestionsCount,
      icon: Sparkles,
      to: "/admin/analytics",
    },
    {
      label: "Open alerts",
      value: alerts.filter((a) => !a.read).length,
      icon: BellRing,
      to: "/admin/alerts",
    },
    {
      label: "Active chats",
      value: activeChatsCount,
      icon: MessagesSquare,
      to: "/admin/analytics",
    },
    {
      label: "Feedback",
      value: realFeedbackCount,
      icon: MessageSquareHeart,
      to: "/admin/feedback",
    },
  ];

  const byReg = byRegData;
  const palette = [
    "var(--color-chart-1)",
    "var(--color-chart-2)",
    "var(--color-chart-3)",
    "var(--color-chart-4)",
    "var(--color-chart-5)",
  ];

  const last7 = last7Data;

  return (
    <AppShell role="admin">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Live overview of users, documents and AI activity.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <Link key={s.label} to={s.to}>
            <Card className="transition hover:-translate-y-0.5 hover:shadow-glow">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {s.label}
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {loading ? "..." : s.value}
                  </div>
                </div>
                <div className="rounded-lg gradient-primary-bg p-2 text-primary-foreground">
                  <s.icon className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display">
              Questions — last 7 days
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="day" />
                <YAxis allowDecimals={false} />
                <RTooltip />
                <Bar
                  dataKey="questions"
                  fill="var(--color-primary)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display">
              Documents by regulator
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={byReg}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={80}
                  innerRadius={40}
                >
                  {byReg.map((_, i) => (
                    <Cell key={i} fill={palette[i % palette.length]} />
                  ))}
                </Pie>
                <RTooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display">
              Recently logged-in users
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lastLogins.length === 0 ? (
              <p className="text-sm text-muted-foreground">No logins yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {lastLogins.slice(0, 8).map((l, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between rounded-md border bg-card p-2.5"
                  >
                    <div>
                      <div className="font-medium">{l.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {l.email}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(l.at).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-display">
              Most recent unanswered alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {alerts.length === 0 && (
              <p className="text-sm text-muted-foreground">No alerts yet.</p>
            )}
            {alerts.slice(0, 5).map((a) => (
              <div
                key={a.id}
                className="rounded-md border bg-card p-2.5 text-sm"
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-3.5 w-3.5 text-warning" />
                  <span className="font-medium">Unanswered</span>
                </div>
                <div className="mt-0.5 line-clamp-2">{a.question}</div>
                <div className="text-xs text-muted-foreground">
                  {a.userEmail} · {new Date(a.at).toLocaleString()}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
