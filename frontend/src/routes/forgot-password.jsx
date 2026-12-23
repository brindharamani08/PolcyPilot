import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/AuthShell";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPage,
});

function ForgotPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.auth.forgotPassword(email.toLowerCase().trim());
      sessionStorage.setItem("pp.resetEmail", email.toLowerCase().trim());
      toast.success("OTP has been sent to your account if the email has already registered.");
      navigate({ to: "/reset-password" });
    } catch (err) {
      toast.error(err.message || "An error occurred.");
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your account email to reset your password."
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
        to="/login"
        className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-4 w-4" /> Back
      </Link>
      <form onSubmit={submit} className="space-y-4">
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
        <Button 
          type="submit" 
          disabled={loading} 
          className="w-full gradient-primary-bg text-primary-foreground shadow-glow"
        >
          {loading ? "Sending..." : "Send reset link"}
        </Button>
      </form>
    </AuthShell>
  );
}
