import { createFileRoute } from "@tanstack/react-router";
import { RoleGuard } from "@/components/app/AppShell";
import { Settings } from "@/routes/app.settings";

export const Route = createFileRoute("/admin/settings")({
  component: () => (
    <RoleGuard role="admin">
      <Settings role="admin" />
    </RoleGuard>
  ),
});
