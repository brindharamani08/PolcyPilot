import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { api } from "@/lib/api";
import { useAuth } from "@/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Trash2, Pin, Search } from "lucide-react";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/app/chats")({
  component: () => (
    <RoleGuard role="user">
      <Chats />
    </RoleGuard>
  ),
});

function Chats() {
  const { user } = useAuth();
  const [chats, setChats] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const loadChats = async () => {
    setLoading(true);
    try {
      const res = await api.chats.list();
      setChats(res.content || []);
    } catch (err) {
      toast.error("Failed to load chats: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChats();
  }, []);

  const list = chats
    .filter((c) => c.title.toLowerCase().includes(q.toLowerCase()))
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.updatedAt.localeCompare(a.updatedAt)
    );

  const clearAll = async () => {
    try {
      for (const c of list) {
        await api.chats.delete(c.id);
      }
      toast.success("Cleared all chats");
      loadChats();
    } catch (err) {
      toast.error("Failed to clear chats: " + err.message);
    }
  };

  const deleteOne = async (id) => {
    try {
      await api.chats.delete(id);
      toast.success("Deleted chat");
      setChats(chats.filter((c) => c.id !== id));
    } catch (err) {
      toast.error("Failed to delete chat: " + err.message);
    }
  };

  const handleChatClick = (id) => {
    localStorage.setItem("pp.activeChatId", id);
  };

  return (
    <AppShell role="user">
      <BackButton to="/app" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Chat History</h1>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={list.length === 0}>
              <Trash2 className="mr-2 h-4 w-4" />
              Clear all chats
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clear all chats?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete all your chats.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={clearAll}>
                Clear all
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      <div className="relative mt-4 max-w-sm">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search chats"
          className="pl-8"
        />
      </div>
      <div className="mt-4 grid gap-3">
        {loading && chats.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">Loading...</div>
        ) : list.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            No chats yet.
          </Card>
        ) : (
          list.map((c) => (
            <Card key={c.id} className="flex items-center justify-between p-4">
              <Link 
                to="/app/ask" 
                onClick={() => handleChatClick(c.id)}
                className="flex-1 truncate"
              >
                <div className="flex items-center gap-2 truncate font-medium">
                  {c.pinned && <Pin className="h-3.5 w-3.5 text-primary" />}
                  {c.title}
                </div>
                <div className="text-xs text-muted-foreground">
                  {(c.messages || []).length} messages •{" "}
                  {new Date(c.updatedAt).toLocaleString()}
                </div>
              </Link>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => deleteOne(c.id)}
                aria-label="Delete"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}
