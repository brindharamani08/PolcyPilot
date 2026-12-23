import { createFileRoute } from "@tanstack/react-router";
import { RoleGuard } from "@/components/app/AppShell";
import { Profile } from "@/routes/app.profile";

export const Route = createFileRoute("/admin/profile")({
  component: () => (
    <RoleGuard role="admin">
      <Profile role="admin" />
    </RoleGuard>
  ),
});
