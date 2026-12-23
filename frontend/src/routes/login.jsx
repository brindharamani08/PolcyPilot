import {
  createFileRoute,
  Link,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { z } from "zod";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, ArrowLeft } from "lucide-react";
import { AuthShell, GoogleButton, Divider } from "@/components/auth/AuthShell";
import { useAuth, useLang, ADMIN_EMAILS } from "@/providers/AppProviders";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  component: LoginPage,
});

function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ from: "/login" });
  const { t } = useLang();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("OTP has been sent to your registered email.");
    navigate({ to: "/verify-otp", search: { email: email.toLowerCase().trim() } });
  };

  const handleGoogleLoginSuccess = async (credential) => {
    setLoading(true);
    const res = await loginWithGoogle(credential);
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error || "Google login failed");
      return;
    }
    toast.success(`Welcome, ${res.user.name}`);
    navigate({ to: search.redirect ?? "/app" });
  };

  return (
    <AuthShell
      title={t("auth.signin")}
      subtitle="Welcome back to PolicyPilot."
      footer={
        <>
          Don't have an account?{" "}
          <Link
            to="/register"
            className="font-medium text-primary hover:underline"
          >
            {t("nav.signup")}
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
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="pw">{t("auth.password")}</Label>
            <Link
              to="/forgot-password"
              className="text-xs text-primary hover:underline"
            >
              {t("auth.forgot")}
            </Link>
          </div>
          <div className="relative">
            <Input
              id="pw"
              type={showPw ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute inset-y-0 right-2 inline-flex items-center text-muted-foreground hover:text-foreground"
              aria-label="Toggle password visibility"
            >
              {showPw ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
        <Button
          type="submit"
          disabled={loading}
          className="w-full gradient-primary-bg text-primary-foreground shadow-glow"
        >
          {loading ? "Signing in…" : t("auth.signin")}
        </Button>
      </form>
    </AuthShell>
  );
}
