import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { store, useStore } from "@/data/appStore";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BellRing, Check, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/alerts")({
  component: () => (
    <RoleGuard role="admin">
      <Alerts />
    </RoleGuard>
  ),
});

function Alerts() {
  const alerts = useStore(() => store.getAlerts());
  const markRead = (id) =>
    store.setAlerts(
      store.getAlerts().map((a) => (a.id === id ? { ...a, read: true } : a)),
    );
  const del = (id) => {
    store.setAlerts(store.getAlerts().filter((a) => a.id !== id));
    toast.success("Dismissed");
  };
  return (
    <AppShell role="admin">
      <BackButton to="/admin" />
      <h1 className="font-display text-3xl font-bold">Alerts</h1>
      <p className="mt-1 text-muted-foreground">
        Unanswered user questions are routed here automatically.
      </p>
      <div className="mt-4 grid gap-3">
        {alerts.length === 0 && (
          <Card className="p-10 text-center text-muted-foreground">
            No alerts.
          </Card>
        )}
        {alerts.map((a) => (
          <Card
            key={a.id}
            className={`p-4 ${!a.read ? "border-primary/50" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <BellRing className="h-4 w-4 text-warning" /> Unanswered
                  question
                </div>
                <div className="mt-1 text-sm">{a.question}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {a.userEmail ?? "anonymous"} ·{" "}
                  {new Date(a.at).toLocaleString()}
                </div>
              </div>
              <div className="flex gap-1">
                {!a.read && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => markRead(a.id)}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => del(a.id)}>
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
