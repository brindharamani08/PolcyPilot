import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { store, useStore } from "@/data/appStore";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Star, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/feedback")({
  component: () => (
    <RoleGuard role="admin">
      <FB />
    </RoleGuard>
  ),
});

function maskEmail(e) {
  const [u, d] = e.split("@");
  if (!d) return e;
  return `${u[0] ?? "*"}${"*".repeat(Math.max(0, u.length - 1))}@${d}`;
}

function FB() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("new");

  useEffect(() => {
    api.admin.feedback()
      .then((res) => {
        setList(res || []);
      })
      .catch((err) => {
        console.error(err);
        toast.error("Failed to load feedback from database: " + err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const view = useMemo(() => {
    const filtered = list.filter((f) =>
      ((f.name || "") + (f.message || "")).toLowerCase().includes(q.toLowerCase()),
    );
    const cmp = {
      new: (a, b) => (b.at || "").localeCompare(a.at || ""),
      old: (a, b) => (a.at || "").localeCompare(b.at || ""),
      top: (a, b) => b.rating - a.rating,
      low: (a, b) => a.rating - b.rating,
    };
    return [...filtered].sort(cmp[sort]);
  }, [list, q, sort]);
  return (
    <AppShell role="admin">
      <BackButton to="/admin" />
      <h1 className="font-display text-3xl font-bold">Feedback</h1>
      <p className="mt-1 text-muted-foreground">
        {list.length} feedback submission{list.length !== 1 && "s"}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or keyword"
            className="pl-8"
          />
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v)}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="new">Newest first</SelectItem>
            <SelectItem value="old">Oldest first</SelectItem>
            <SelectItem value="top">Highest rated</SelectItem>
            <SelectItem value="low">Lowest rated</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="mt-4 grid gap-3">
        {loading ? (
          <Card className="p-10 text-center text-muted-foreground">
            Loading feedback...
          </Card>
        ) : view.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            No feedback yet.
          </Card>
        ) : (
          view.map((f) => (
            <Card key={f.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <div className="font-medium">{f.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {maskEmail(f.email)} · {new Date(f.at).toLocaleString()}
                  </div>
                </div>
                <div className="flex">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${i < f.rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`}
                    />
                  ))}
                </div>
              </div>
              <p className="mt-2 text-sm">{f.message}</p>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}
