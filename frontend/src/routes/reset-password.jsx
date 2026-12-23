import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/AuthShell";
import { toast } from "sonner";
import { Eye, EyeOff, ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";

export const Route = createFileRoute("/reset-password")({
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setEmail(sessionStorage.getItem("pp.resetEmail") || "");
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Email is required.");
      return;
    }
    if (code.length !== 6) {
      toast.error("OTP must be 6 digits.");
      return;
    }
    if (pw.length < 8) {
      toast.error("Password too short.");
      return;
    }
    if (pw !== confirm) {
      toast.error("Passwords don't match.");
      return;
    }
    
    setLoading(true);
    try {
      await api.auth.resetPassword(email.toLowerCase().trim(), code, pw);
      sessionStorage.removeItem("pp.resetEmail");
      toast.success("Password updated successfully. Please sign in.");
      navigate({ to: "/login" });
    } catch (err) {
      toast.error(err.message || "Invalid verification code or email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset password"
      subtitle={
        email
          ? `Setting a new password for ${email}`
          : "Set a new password for your account."
      }
      footer={
        <Link
          to="/login"
          className="text-muted-foreground hover:text-foreground"
        >
          Back to sign in
        </Link>
      }
    >
      <Link
        to="/forgot-password"
        className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-4 w-4" /> Back
      </Link>
      <form onSubmit={submit} className="space-y-4">
        {!sessionStorage.getItem("pp.resetEmail") && (
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
            />
          </div>
        )}
        <div>
          <Label>6-Digit Verification Code (OTP)</Label>
          <Input
            type="text"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            required
            placeholder="000000"
            className="text-center font-mono text-lg tracking-widest font-semibold"
          />
        </div>
        <div>
          <Label>New password</Label>
          <div className="relative">
            <Input
              type={show ? "text" : "password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute inset-y-0 right-2 inline-flex items-center text-muted-foreground"
              aria-label="Show password"
            >
              {show ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
        <div>
          <Label>Confirm new password</Label>
          <Input
            type={show ? "text" : "password"}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            placeholder="••••••••"
          />
        </div>
        <Button 
          type="submit" 
          disabled={loading} 
          className="w-full gradient-primary-bg text-primary-foreground shadow-glow"
        >
          {loading ? "Updating..." : "Update password"}
        </Button>
      </form>
    </AuthShell>
  );
}
