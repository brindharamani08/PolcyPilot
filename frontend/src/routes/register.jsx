import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Eye, EyeOff, ArrowLeft } from "lucide-react";
import { AuthShell, GoogleButton, Divider } from "@/components/auth/AuthShell";
import { useAuth, useLang, ADMIN_EMAILS } from "@/providers/AppProviders";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { TERMS_TEXT } from "@/lib/terms";
import { ScrollArea } from "@/components/ui/scroll-area";

export const Route = createFileRoute("/register")({ component: RegisterPage });

function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const { t } = useLang();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show1, setShow1] = useState(false);
  const [show2, setShow2] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const strong = (p) =>
    p.length >= 8 &&
    /[A-Z]/.test(p) &&
    /[a-z]/.test(p) &&
    /\d/.test(p) &&
    /[^A-Za-z0-9]/.test(p);

  const canSubmit =
    name.trim() && email.trim() && password && confirm && agreed && !loading;

  const submit = (e) => {
    e.preventDefault();
    const e2 = email.toLowerCase().trim();
    if (ADMIN_EMAILS.includes(e2)) {
      toast.error("Enter a valid email.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(e2)) {
      toast.error("Enter a valid email.");
      return;
    }
    if (!strong(password)) {
      toast.error(
        "Password must be 8+ chars with upper, lower, number & symbol.",
      );
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords don't match.");
      return;
    }
    setLoading(true);
    register({ name, email: e2, password }).then((res) => {
      setLoading(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("OTP has been sent to your registered email.");
      navigate({ to: "/verify-otp", search: { email: e2 } });
    });
  };

  const handleGoogleLoginSuccess = async (credential) => {
    setLoading(true);
    const res = await loginWithGoogle(credential);
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error || "Google login failed");
      return;
    }
    toast.success(`Signed in as ${res.user.name}`);
    navigate({ to: "/app" });
  };

  return (
    <AuthShell
      title={t("auth.signup")}
      subtitle="Your all-in-one platform for regulatory intelligence."
      footer={
        <>
          {t("auth.haveAccount")}{" "}
          <Link
            to="/login"
            className="font-medium text-primary hover:underline"
          >
            {t("auth.signin")}
          </Link>
        </>
      }
    >
      <Link
        to="/"
        className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-4 w-4" /> Back
      </Link>
      <GoogleButton onSuccess={handleGoogleLoginSuccess} />
      <Divider label={t("auth.or")} />
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <Label>{t("auth.name")}</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <Label>{t("auth.email")}</Label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <Label>{t("auth.password")}</Label>
          <div className="relative">
            <Input
              type={show1 ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShow1((v) => !v)}
              className="absolute inset-y-0 right-2 inline-flex items-center text-muted-foreground hover:text-foreground"
              aria-label="Show password"
            >
              {show1 ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            8+ chars, upper & lowercase, number, symbol.
          </p>
        </div>
        <div>
          <Label>{t("auth.confirm")}</Label>
          <div className="relative">
            <Input
              type={show2 ? "text" : "password"}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShow2((v) => !v)}
              className="absolute inset-y-0 right-2 inline-flex items-center text-muted-foreground hover:text-foreground"
              aria-label="Show password"
            >
              {show2 ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
        <div className="flex items-start gap-2 pt-1">
          <Checkbox
            id="terms"
            checked={agreed}
            onCheckedChange={(v) => setAgreed(Boolean(v))}
            className="mt-0.5"
          />
          <Label htmlFor="terms" className="cursor-pointer text-sm font-normal">
            I have read and agree to the{" "}
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="font-medium text-primary hover:underline"
            >
              Terms & Conditions
            </button>
            .
          </Label>
        </div>
        <Button
          type="submit"
          disabled={!canSubmit}
          className="w-full gradient-primary-bg text-primary-foreground shadow-glow"
        >
          {loading ? "Creating account…" : t("auth.createSend")}
        </Button>
      </form>

      {/* Mock GoogleChooser removed */}

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">
              Terms & Conditions
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[55vh] rounded-md border p-4">
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
              {TERMS_TEXT}
            </pre>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTermsOpen(false)}>
              Close
            </Button>
            <Button
              className="gradient-primary-bg text-primary-foreground"
              onClick={() => {
                setAgreed(true);
                setTermsOpen(false);
                toast.success("Terms accepted");
              }}
            >
              I agree
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AuthShell>
  );
}
