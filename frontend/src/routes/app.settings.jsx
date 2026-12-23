import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { useLang, useTheme } from "@/providers/AppProviders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LANGUAGES } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/app/settings")({
  component: () => (
    <RoleGuard role="user">
      <Settings role="user" />
    </RoleGuard>
  ),
});

export function Settings({ role }) {
  const { theme, setTheme } = useTheme();
  const { lang, setLang } = useLang();
  return (
    <AppShell role={role}>
      <BackButton to={role === "admin" ? "/admin" : "/app"} />
      <h1 className="font-display text-3xl font-bold">Settings</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display">Appearance</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-2">
            {["light", "dark", "system"].map((t) => (
              <Button
                key={t}
                variant={theme === t ? "default" : "outline"}
                onClick={() => setTheme(t)}
                className="capitalize flex-1"
              >
                {t}
              </Button>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-display">Language</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {LANGUAGES.map((l) => (
              <Button
                key={l.code}
                variant={lang === l.code ? "default" : "outline"}
                onClick={() => setLang(l.code)}
              >
                {l.label}
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
