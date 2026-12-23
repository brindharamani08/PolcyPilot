import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { useAuth, useLang } from "@/providers/AppProviders";
import { store, useStore } from "@/data/appStore";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  Search,
  Send,
  Camera,
  ImageUp,
  X,
  BookOpen,
  Share2,
  Copy,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { DOCUMENTS } from "@/data/documents";
import { DocumentViewer } from "@/components/DocumentViewer";

export const Route = createFileRoute("/app/ask")({
  component: () => (
    <RoleGuard role="user">
      <AskPage />
    </RoleGuard>
  ),
});

function AskPage() {
  const { user } = useAuth();
  const { t } = useLang();
  
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeChat, setActiveChat] = useState(null);
  const [filter, setFilter] = useState("");
  const [renameId, setRenameId] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [deleteId, setDeleteId] = useState(null);
  const [loadingChats, setLoadingChats] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  const loadChats = async () => {
    setLoadingChats(true);
    try {
      const res = await api.chats.list();
      const list = res.content || [];
      setChats(list);
      if (list.length > 0 && !activeId) {
        setActiveId(list[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingChats(false);
    }
  };

  useEffect(() => {
    loadChats().then(() => {
      const storedActive = localStorage.getItem("pp.activeChatId");
      if (storedActive) {
        setActiveId(storedActive);
        localStorage.removeItem("pp.activeChatId");
      }
    });
  }, []);

  useEffect(() => {
    if (activeId) {
      api.chats.get(activeId)
        .then(res => {
          setActiveChat(res);
        })
        .catch(err => {
          console.error("Failed to load chat details", err);
        });
    } else {
      setActiveChat(null);
    }
  }, [activeId]);

  const newChat = async () => {
    if (!user) return;
    try {
      const c = await api.chats.create("New chat");
      setChats([c, ...chats]);
      setActiveId(c.id);
    } catch (err) {
      toast.error("Failed to create chat: " + err.message);
    }
  };

  const togglePin = async (id) => {
    const c = chats.find(x => x.id === id);
    if (!c) return;
    try {
      const updated = await api.chats.pin(id, !c.pinned);
      setChats(chats.map(x => x.id === id ? updated : x));
    } catch (err) {
      toast.error("Failed to pin/unpin chat: " + err.message);
    }
  };

  const rename = (id) => {
    const c = chats.find((x) => x.id === id);
    if (c) {
      setRenameId(id);
      setRenameVal(c.title);
    }
  };

  const doRename = async () => {
    if (!renameId) return;
    try {
      const updated = await api.chats.rename(renameId, renameVal);
      setChats(chats.map(c => c.id === renameId ? updated : c));
      if (activeId === renameId) {
        setActiveChat(updated);
      }
      setRenameId(null);
    } catch (err) {
      toast.error("Failed to rename chat: " + err.message);
    }
  };

  const doDelete = async () => {
    if (!deleteId) return;
    try {
      await api.chats.delete(deleteId);
      setChats(chats.filter((c) => c.id !== deleteId));
      if (activeId === deleteId) {
        setActiveId(null);
        setActiveChat(null);
      }
      setDeleteId(null);
      toast.success("Chat deleted");
    } catch (err) {
      toast.error("Failed to delete chat: " + err.message);
    }
  };

  const myChats = useMemo(() => {
    return [...chats].sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)
    );
  }, [chats]);

  const filtered = myChats.filter((c) =>
    c.title.toLowerCase().includes(filter.toLowerCase())
  );

  const handleSendMessage = async (content, imageUrl = null) => {
    if (!activeId) return;
    setSendingMessage(true);
    try {
      const updatedLocalChat = {
        ...activeChat,
        messages: [
          ...activeChat.messages,
          { id: "opt-u-" + Date.now(), role: "user", content, imageUrl, createdAt: new Date().toISOString() }
        ]
      };
      setActiveChat(updatedLocalChat);

      await api.chats.addMessage(activeId, content, imageUrl);
      
      const updated = await api.chats.get(activeId);
      setActiveChat(updated);

      const listRes = await api.chats.list();
      setChats(listRes.content || []);
    } catch (err) {
      toast.error("Failed to get response: " + err.message);
    } finally {
      setSendingMessage(false);
    }
  };

  return (
    <AppShell role="user">
      <BackButton to="/app" />
      <div className="grid h-[calc(100vh-9rem)] gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="flex min-h-0 flex-col">
          <div className="border-b p-3">
            <Button
              onClick={newChat}
              className="w-full gradient-primary-bg text-primary-foreground shadow-glow"
            >
              <Plus className="mr-2 h-4 w-4" />
              New chat
            </Button>
            <div className="relative mt-3">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search chats"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          <ScrollArea className="flex-1">
            <div className="space-y-1 p-2">
              {filtered.length === 0 && (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  No chats yet
                </div>
              )}
              {filtered.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between rounded-md p-2 transition ${activeId === c.id ? "bg-accent" : "hover:bg-accent/50"}`}
                >
                  <button
                    onClick={() => setActiveId(c.id)}
                    className="flex-1 text-left min-w-0 pr-2"
                  >
                    <div className="flex items-center gap-1.5 truncate text-sm font-medium">
                      {c.pinned && <Pin className="h-3 w-3 text-primary shrink-0" />}{" "}
                      <span className="truncate">{c.title}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {c.messages.at(-1)?.content?.slice(0, 50) || "Empty chat"}
                    </div>
                  </button>
                  <div className="flex gap-0.5 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 hover:bg-background/80"
                      onClick={() => togglePin(c.id)}
                      aria-label="Pin"
                    >
                      {c.pinned ? (
                        <PinOff className="h-3.5 w-3.5" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 hover:bg-background/80"
                      onClick={() => rename(c.id)}
                      aria-label="Rename"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive hover:bg-destructive/10"
                      onClick={() => setDeleteId(c.id)}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </Card>

        <Card className="flex min-h-0 flex-col">
          {activeChat ? (
            <ChatView
              thread={activeChat}
              onSend={handleSendMessage}
              onDelete={(id) => setDeleteId(id)}
              onPin={togglePin}
              onRename={rename}
              thinking={sendingMessage}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
              <div className="rounded-2xl gradient-primary-bg p-4 text-primary-foreground shadow-glow">
                <BookOpen className="h-6 w-6" />
              </div>
              <h2 className="font-display text-xl font-bold">
                Ask anything about regulations
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Start a new chat to query thousands of regulatory documents with
                cited answers.
              </p>
              <Button
                onClick={newChat}
                className="gradient-primary-bg text-primary-foreground"
              >
                <Plus className="mr-2 h-4 w-4" />
                Start chatting
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Dialog open={!!renameId} onOpenChange={() => setRenameId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename chat</DialogTitle>
          </DialogHeader>
          <Input
            value={renameVal}
            onChange={(e) => setRenameVal(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameId(null)}>
              Cancel
            </Button>
            <Button onClick={doRename}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this chat?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={doDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function ChatView({ thread, onSend, onDelete, onPin, onRename, thinking }) {
  const { user } = useAuth();
  const [input, setInput] = useState("");
  const [image, setImage] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [viewerDoc, setViewerDoc] = useState(null);
  const [shareUrl, setShareUrl] = useState("");

  const handleShare = async (mid) => {
    try {
      const res = await api.chats.shareMessage(thread.id, mid);
      if (res && res.token) {
        setShareUrl(`http://localhost:8080/shared/${res.token}`);
      } else {
        toast.error("Failed to share answer");
      }
    } catch (err) {
      toast.error("Failed to generate share link: " + err.message);
    }
  };

  useEffect(() => {
    if (viewer) {
      api.documents.get(viewer.docId)
        .then(res => setViewerDoc(res))
        .catch(() => {
          const local = DOCUMENTS.find(d => d.id === viewer.docId);
          setViewerDoc(local || null);
        });
    } else {
      setViewerDoc(null);
    }
  }, [viewer]);

  const scrollRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread.messages.length, thinking]);

  const send = async () => {
    if (!input.trim() && !image) return;
    const content = input.trim();
    const currentImg = image;
    setInput("");
    setImage(null);
    await onSend(content, currentImg);
  };

  const handleSuggestionClick = async (s) => {
    await onSend(s, null);
  };



  const onUpload = (f) => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.readAsDataURL(f);
  };

  return (
    <>
      <div className="flex items-center justify-between border-b p-3 bg-card/60 backdrop-blur-md">
        <div className="min-w-0 flex-1 pr-4">
          <div className="font-medium flex items-center gap-1.5 min-w-0">
            {thread.pinned && <Pin className="h-4 w-4 text-primary shrink-0 animate-pulse" />}
            <span className="truncate block font-display text-base font-bold text-foreground">{thread.title}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {thread.messages.length} messages
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-muted-foreground hover:bg-accent"
            onClick={() => onPin(thread.id)}
            aria-label="Pin chat"
          >
            {thread.pinned ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-muted-foreground hover:bg-accent"
            onClick={() => onRename(thread.id)}
            aria-label="Rename chat"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-destructive hover:bg-destructive/10"
            onClick={() => onDelete(thread.id)}
            aria-label="Delete chat"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <ScrollArea className="flex-1">
        <div className="space-y-4 p-4">
          {thread.messages.length === 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                "Summarize the latest RBI KYC master direction.",
                "What are AICTE 2024 internship norms?",
                "Explain BRSR Core ESG requirements.",
                "Clarify CBDT 194S TDS for crypto.",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="rounded-lg border bg-accent/30 p-3 text-left text-sm transition hover:bg-accent"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {thread.messages.map((m) => (
            <Message
              key={m.id}
              m={m}
              onOpenCitation={(docId, page, query) =>
                setViewer({ docId, page, query })
              }
              onShare={handleShare}
            />
          ))}
          {thread.messages.length > 0 &&
            thread.messages[thread.messages.length - 1].role === "assistant" &&
            thread.messages[thread.messages.length - 1].suggestions &&
            thread.messages[thread.messages.length - 1].suggestions.length > 0 &&
            !thinking && (
              <div className="flex flex-wrap gap-2 mt-3 pl-1 pb-1">
                {thread.messages[thread.messages.length - 1].suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSuggestionClick(s)}
                    className="rounded-full border border-primary/20 bg-primary/5 hover:bg-primary/10 px-3.5 py-1.5 text-xs text-primary transition font-medium cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          {thinking && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />{" "}
              Thinking…
            </div>
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>
      <div className="border-t p-3">
        {image && (
          <div className="mb-2 inline-flex items-center gap-2 rounded-md border bg-accent/30 p-1.5 text-xs">
            <img
              src={image}
              alt="upload"
              className="h-10 w-10 rounded object-cover"
            />
            <span>Image attached</span>
            <button
              onClick={() => setImage(null)}
              className="rounded p-0.5 hover:bg-accent"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => onUpload(e.target.files?.[0])}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => fileRef.current?.click()}
            aria-label="Upload image"
          >
            <ImageUp className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCameraOpen(true)}
            aria-label="Camera"
          >
            <Camera className="h-4 w-4" />
          </Button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything…"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button
            onClick={send}
            disabled={thinking || (!input.trim() && !image)}
            className="gradient-primary-bg text-primary-foreground shadow-glow"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <CameraDialog
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        onCapture={(img) => {
          setImage(img);
          setCameraOpen(false);
        }}
      />
      <DocumentViewer
        doc={viewerDoc}
        open={!!viewer}
        onOpenChange={(v) => !v && setViewer(null)}
        initialPage={viewer?.page ?? 1}
        query={viewer?.query}
      />
      <Dialog open={!!shareUrl} onOpenChange={() => setShareUrl("")}>
        <DialogContent className="max-w-md bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-white">Share Answer</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-xs text-slate-400">
              Anyone with this link can view this grounded query answer and its source citations without logging in.
            </p>
            <div className="flex gap-2">
              <Input
                readOnly
                value={shareUrl}
                className="bg-slate-950 border-slate-800 text-slate-200 text-xs flex-1"
              />
              <Button
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  toast.success("Link copied to clipboard");
                }}
                className="gradient-primary-bg text-primary-foreground font-semibold"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="border-slate-800 text-slate-400 hover:text-white" onClick={() => setShareUrl("")}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Message({ m, onOpenCitation, onShare }) {
  const isUser = m.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${isUser ? "gradient-primary-bg text-primary-foreground" : "bg-accent"} relative`}
      >
        {m.imageUrl && (
          <img src={m.imageUrl} alt="" className="mb-2 max-h-48 rounded-md" />
        )}
        <div className="whitespace-pre-wrap">{m.content}</div>
        {!isUser && (
          <div className="mt-2 flex justify-end">
            <button
              onClick={() => onShare(m.id)}
              className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-primary transition bg-background/40 hover:bg-background/80 px-2 py-0.5 rounded"
            >
              <Share2 className="h-2.5 w-2.5" /> Share Answer
            </button>
          </div>
        )}
        {!isUser && m.citations && m.citations.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-foreground/10 pt-2 text-xs">
            <div className="font-semibold">Sources</div>
            {m.citations.map((c, i) => (
              <button
                key={i}
                onClick={() => onOpenCitation(c.documentId || c.docId, c.page || 1, m.content)}
                className="flex w-full items-start gap-1.5 rounded-md border border-transparent bg-background/60 px-2 py-1 text-left transition hover:border-primary/40 hover:bg-primary/10"
              >
                <BookOpen className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                <span>
                  <span className="font-medium">{c.documentTitle || c.docTitle}</span>
                  {(c.sectionHeading || c.clauseNumber) && (
                    <span className="text-foreground font-semibold ml-1.5">
                      ({c.sectionHeading ? c.sectionHeading : ""}{c.sectionHeading && c.clauseNumber ? ", " : ""}{c.clauseNumber ? `Clause ${c.clauseNumber}` : ""})
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {" "}
                    — page {c.page || 1} of {c.totalPages || 1}
                  </span>
                  <span className="ml-1 text-primary underline">
                    Open source
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CameraDialog({ open, onOpenChange, onCapture }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [stream, setStream] = useState(null);
  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        setStream(s);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          await videoRef.current.play();
        }
      } catch (e) {
        toast.error("Camera unavailable. Please allow permissions.");
        onOpenChange(false);
      }
    })();
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const capture = () => {
    const v = videoRef.current,
      c = canvasRef.current;
    if (!v || !c) return;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    onCapture(c.toDataURL("image/jpeg", 0.85));
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Take a photo</DialogTitle>
        </DialogHeader>
        <video
          ref={videoRef}
          className="w-full rounded-md bg-black"
          muted
          playsInline
        />
        <canvas ref={canvasRef} hidden />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={capture}
            className="gradient-primary-bg text-primary-foreground"
          >
            Capture
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
