import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RoleGuard, BackButton } from "@/components/app/AppShell";
import { useAuth } from "@/providers/AppProviders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useRef, useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Eye, EyeOff, Camera } from "lucide-react";

export const Route = createFileRoute("/app/profile")({
  component: () => (
    <RoleGuard role="user">
      <Profile role="user" />
    </RoleGuard>
  ),
});

export function Profile({ role }) {
  const { user, updateProfile, uploadAvatar, changePassword } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [bio, setBio] = useState(user?.designation ?? "");
  const fileRef = useRef(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
      setPhone(user.phone ?? "");
      setBio(user.designation ?? "");
    }
  }, [user]);

  const save = () => {
    updateProfile({ name, phone, bio });
  };
  
  const onAvatar = async (f) => {
    if (!f) return;
    
    if (!f.type.startsWith("image/")) {
      toast.error("Only image files are allowed");
      return;
    }
    
    if (f.size > 5 * 1024 * 1024) {
      toast.error("Image file size must not exceed 5MB");
      return;
    }
    
    setUploadingAvatar(true);
    toast.info("Uploading avatar...");
    const res = await uploadAvatar(f);
    setUploadingAvatar(false);
    
    if (res.ok) {
      toast.success("Avatar updated successfully!");
    } else {
      toast.error(res.error || "Failed to upload avatar");
    }
  };
  const initials = (user?.name ?? "P")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <AppShell role={role}>
      <BackButton to={role === "admin" ? "/admin" : "/app"} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center gap-4 p-6">
            <div className="relative">
              <Avatar className="h-24 w-24">
                {user?.avatar && (
                  <AvatarImage src={user.avatar} alt={user.name} />
                )}
                <AvatarFallback className="text-xl">{initials}</AvatarFallback>
              </Avatar>
              <button
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 rounded-full gradient-primary-bg p-1.5 text-primary-foreground shadow-glow"
                aria-label="Change avatar"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => onAvatar(e.target.files?.[0])}
              />
            </div>
            <div className="text-center">
              <div className="font-display text-lg font-semibold">
                {user?.name}
              </div>
              <div className="text-sm text-muted-foreground">{user?.email}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Role: {user?.role}
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setPwOpen(true)}
            >
              Change password
            </Button>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display">Account details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Full name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={user?.email ?? ""} disabled />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <Label>Bio / Designation</Label>
              <Input
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell us about yourself"
              />
            </div>
            <div className="flex justify-end">
              <Button
                onClick={save}
                className="gradient-primary-bg text-primary-foreground"
              >
                Save changes
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <ChangePasswordDialog
        open={pwOpen}
        onOpenChange={setPwOpen}
        onSubmit={changePassword}
      />
    </AppShell>
  );
}

function ChangePasswordDialog({ open, onOpenChange, onSubmit }) {
  const [oldP, setOldP] = useState("");
  const [newP, setNewP] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const submit = () => {
    if (newP.length < 8) {
      toast.error("Password too short");
      return;
    }
    if (newP !== confirm) {
      toast.error("Passwords don't match");
      return;
    }
    const r = onSubmit(oldP, newP);
    if (!r.ok) {
      toast.error(r.error || "Failed");
      return;
    }
    toast.success("Password updated");
    setOldP("");
    setNewP("");
    setConfirm("");
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Current password</Label>
            <Input
              type={show ? "text" : "password"}
              value={oldP}
              onChange={(e) => setOldP(e.target.value)}
            />
          </div>
          <div>
            <Label>New password</Label>
            <Input
              type={show ? "text" : "password"}
              value={newP}
              onChange={(e) => setNewP(e.target.value)}
            />
          </div>
          <div>
            <Label>Confirm new password</Label>
            <Input
              type={show ? "text" : "password"}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {show ? (
              <EyeOff className="h-3 w-3" />
            ) : (
              <Eye className="h-3 w-3" />
            )}{" "}
            {show ? "Hide" : "Show"} passwords
          </button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Update</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
