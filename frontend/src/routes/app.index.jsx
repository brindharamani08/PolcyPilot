import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, RoleGuard } from "@/components/app/AppShell";
import { useAuth, useLang } from "@/providers/AppProviders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  MessagesSquare,
  FolderOpenDot,
  Bookmark,
  MessageSquareHeart,
  Sparkles,
} from "lucide-react";
import { useStore, store } from "@/data/appStore";
import { useState, useEffect } from "react";
import { FeedbackDialog } from "@/routes/index";
import { api } from "@/lib/api";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip as RTooltip,
  CartesianGrid,
} from "recharts";
import { DOCUMENTS } from "@/data/documents";

export const Route = createFileRoute("/app/")({
  component: () => (
    <RoleGuard role="user">
      <DashboardWrapped />
    </RoleGuard>
  ),
});

function DashboardWrapped() {
  return (
    <AppShell role="user">
      <Dashboard />
    </AppShell>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const { t } = useLang();
  
  const [dbChats, setDbChats] = useState([]);
  const [docCount, setDocCount] = useState(0);
  const [fb, setFb] = useState(false);

  const bookmarks = useStore(() =>
    store.getBookmarks().filter((b) => b.userId === user?.id),
  );

  useEffect(() => {
    api.documents.search("", "", "", 0, 1)
      .then((res) => {
        setDocCount(res.totalElements || 0);
      })
      .catch((err) => console.error("Failed to fetch documents count", err));

    api.chats.list(0, 100)
      .then((res) => {
        setDbChats(res.content || []);
      })
      .catch((err) => console.error("Failed to fetch chats from DB", err));
  }, []);

  const totalQ = dbChats.reduce(
    (n, c) => n + (c.messages ? c.messages.filter((m) => m.role === "user").length : 0),
    0,
  );

  const recent = dbChats
    .slice()
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
    .slice(0, 5);

  const trend = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const count = dbChats
      .flatMap((c) => c.messages || [])
      .filter((m) => m.role === "user" && m.createdAt && m.createdAt.startsWith(key)).length;
    return {
      day: d.toLocaleDateString(undefined, { weekday: "short" }),
      questions: count,
    };
  });

  const stats = [
    {
      label: t("dash.activeChats"),
      value: dbChats.length,
      icon: MessagesSquare,
      to: "/app/ask",
    },
    {
      label: t("dash.questionsAsked"),
      value: totalQ,
      icon: Sparkles,
      to: "/app/ask",
    },
    {
      label: t("dash.bookmarks"),
      value: bookmarks.length,
      icon: Bookmark,
      to: "/app/bookmarks",
    },
    {
      label: "Documents",
      value: docCount,
      icon: FolderOpenDot,
      to: "/app/repository",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">
            {t("dash.welcome")}, {user?.name?.split(" ")[0]} 👋
          </h1>
          <p className="text-muted-foreground">
            Find answers, explore documents, stay updated.
          </p>
        </div>
        <Link to="/app/ask">
          <Button className="gradient-primary-bg text-primary-foreground shadow-glow">
            <MessagesSquare className="mr-2 h-4 w-4" />
            New question
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} to={s.to}>
            <Card className="group transition hover:-translate-y-0.5 hover:shadow-glow">
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    {s.label}
                  </div>
                  <div className="mt-1 font-display text-3xl font-bold">
                    {s.value}
                  </div>
                </div>
                <div className="rounded-xl gradient-primary-bg p-3 text-primary-foreground shadow-glow">
                  <s.icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display">Questions this week</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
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
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display">Recent activity</CardTitle>
            <Link
              to="/app/chats"
              className="text-xs text-primary hover:underline"
            >
              {t("common.viewAll")}
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {recent.length === 0 && (
              <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                No activity yet. Ask your first question.
              </div>
            )}
            {recent.map((c) => (
              <Link
                key={c.id}
                to="/app/ask"
                className="block rounded-md p-2 transition hover:bg-accent"
              >
                <div className="truncate text-sm font-medium">{c.title}</div>
                <div className="text-xs text-muted-foreground">
                  {new Date(c.updatedAt).toLocaleString()}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-center pt-2">
        <Button variant="outline" onClick={() => setFb(true)}>
          <MessageSquareHeart className="mr-2 h-4 w-4" />
          Share feedback
        </Button>
        <FeedbackDialog open={fb} onOpenChange={setFb} />
      </div>
    </div>
  );
}
