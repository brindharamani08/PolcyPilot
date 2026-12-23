import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { api } from "@/lib/api";
import { useAuth } from "@/providers/AppProviders";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Pin, PinOff, Trash2, Users as UsersIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/admin/users")({
  component: () => (
    <RoleGuard role="admin">
      <UsersPage />
    </RoleGuard>
  ),
});

function UsersPage() {
  const { pinnedUsers, toggleUserPin } = useAuth();
  const [usersList, setUsersList] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  // Pagination states
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const PER = 10;

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.admin.users(q, page - 1, PER);
      setUsersList(res.content || []);
      setTotalPages(res.totalPages || 1);
      setTotalElements(res.totalElements || 0);
    } catch (err) {
      toast.error("Failed to load users: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      loadUsers();
    }, 300);
    return () => clearTimeout(t);
  }, [q, page]);

  const handleDeleteUser = async (id) => {
    try {
      await api.admin.disableUser(id);
      toast.success("User deleted successfully");
      loadUsers();
    } catch (err) {
      toast.error("Failed to delete user: " + err.message);
    }
  };

  // Sort list to put pinned users at top
  const sortedList = [...usersList].sort((a, b) => {
    const pinA = pinnedUsers.includes(a.id) ? 1 : 0;
    const pinB = pinnedUsers.includes(b.id) ? 1 : 0;
    return pinB - pinA;
  });

  return (
    <AppShell role="admin">
      <BackButton to="/admin" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Users</h1>
          <p className="mt-1 text-muted-foreground">
            Manage registered platform members.
          </p>
        </div>
        <Card className="flex items-center gap-3 px-4 py-3 shadow-glow">
          <div className="rounded-lg gradient-primary-bg p-2 text-primary-foreground">
            <UsersIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Total users
            </div>
            <div className="font-display text-2xl font-bold">
              {totalElements}
            </div>
          </div>
        </Card>
      </div>

      <div className="relative mt-4 max-w-sm">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1); // Reset page to 1 on search
          }}
          placeholder="Search by name or email"
          className="pl-8"
        />
      </div>

      <div className="mt-4 grid gap-3">
        {loading && usersList.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">Loading...</div>
        ) : sortedList.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            No users found.
          </Card>
        ) : (
          <>
            {sortedList.map((u) => {
              const initials = (u.name || u.email)
                .split(" ")
                .map((s) => s[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();
              const pinned = pinnedUsers.includes(u.id);
              return (
                <Card
                  key={u.id}
                  className={`flex items-center gap-4 p-4 transition ${pinned ? "border-primary/50 bg-primary/5" : ""}`}
                >
                  <Avatar>
                    {u.avatar ? (
                      <AvatarImage src={u.avatar} />
                    ) : (
                      <AvatarFallback>{initials}</AvatarFallback>
                    )}
                  </Avatar>
                  <div className="flex-1 truncate">
                    <div className="flex items-center gap-1.5 truncate font-medium">
                      {pinned && <Pin className="h-3.5 w-3.5 text-primary" />}
                      <span className="truncate">{u.name}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {u.email}
                    </div>
                  </div>
                  <Badge variant="secondary">
                    {(u.roles || []).join(", ")}
                  </Badge>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        toggleUserPin(u.id);
                        toast.success(pinned ? "Unpinned" : "Pinned to top");
                      }}
                      aria-label={pinned ? "Unpin" : "Pin"}
                    >
                      {pinned ? (
                        <PinOff className="h-4 w-4" />
                      ) : (
                        <Pin className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setConfirmId(u.id)}
                      aria-label="Disable User"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              );
            })}

            {/* Pagination toolbar */}
            <div className="flex items-center justify-between pt-4 border-t text-sm mt-2">
              <span className="text-muted-foreground">
                Showing Page {page} of {totalPages} ({totalElements} total users)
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

      <AlertDialog
        open={!!confirmId}
        onOpenChange={(v) => !v && setConfirmId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will completely delete this user and all their chats, messages, and feedback from the database. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirmId) {
                  handleDeleteUser(confirmId);
                }
                setConfirmId(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
