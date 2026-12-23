import {
  createFileRoute,
  Link,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { z } from "zod";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { AuthShell } from "@/components/auth/AuthShell";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/providers/AppProviders";
import { api } from "@/lib/api";

export const Route = createFileRoute("/verify-otp")({
  validateSearch: z.object({ email: z.string().email(), flow: z.string().optional() }),
  component: VerifyOTPPage,
});

const ATTEMPT_SECONDS = 180; // 3 minutes
const RESEND_SECONDS = 30;
const MAX_ATTEMPTS = 5;

function VerifyOTPPage() {
  const { email, flow } = useSearch({ from: "/verify-otp" });
  const navigate = useNavigate();
  const { verifyLogin, resendOtp } = useAuth();
  const [code, setCode] = useState("");
  const [timer, setTimer] = useState(ATTEMPT_SECONDS);
  const [resendIn, setResendIn] = useState(RESEND_SECONDS);
  const [attempts, setAttempts] = useState(0);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const i = setInterval(() => {
      setTimer((t) => Math.max(0, t - 1));
      setResendIn((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    if (timer === 0 && !locked) {
      setLocked(true);
      toast.error("OTP expired. Please resend.");
    }
  }, [timer, locked]);

  const fmt = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const verify = async () => {
    const next = attempts + 1;
    setAttempts(next);
    try {
      if (flow === "login") {
        const res = await verifyLogin(email, code);
        if (!res.ok) {
          throw new Error(res.error);
        }
        toast.success("Welcome back!");
        navigate({ to: res.user.role === "admin" ? "/admin" : "/app" });
      } else {
        try {
          await api.auth.verifyEmail(email, code);
          toast.success("Email verified! Please sign in.");
          navigate({ to: "/login" });
        } catch (emailErr) {
          // Fallback to login verification if registration verification failed
          const res = await verifyLogin(email, code);
          if (res.ok) {
            toast.success("Welcome back!");
            navigate({ to: res.user.role === "admin" ? "/admin" : "/app" });
          } else {
            throw emailErr;
          }
        }
      }
    } catch (err) {
      if (next >= MAX_ATTEMPTS) {
        setLocked(true);
        toast.error("Max attempts reached. Please resend OTP.");
        return;
      }
      toast.error(err.message || "Incorrect OTP.");
    }
  };

  const resend = async () => {
    try {
      await resendOtp(email);
      setCode("");
      setAttempts(0);
      setLocked(false);
      setTimer(ATTEMPT_SECONDS);
      setResendIn(RESEND_SECONDS);
      toast.success("New OTP has been sent to your registered email.");
    } catch (err) {
      toast.error(err.message || "Failed to resend OTP.");
    }
  };


  const inputDisabled = locked || timer === 0;

  return (
    <AuthShell
      title="Verify your email"
      subtitle={`We sent a 6-digit code to ${email}.`}
      footer={
        <Link
          to="/register"
          className="text-muted-foreground hover:text-foreground"
        >
          Change email
        </Link>
      }
    >
      <Link
        to="/register"
        className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-4 w-4" /> Back
      </Link>
      <div className="flex flex-col items-center gap-4">
        <InputOTP
          maxLength={6}
          value={code}
          onChange={setCode}
          disabled={inputDisabled}
        >
          <InputOTPGroup>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <InputOTPSlot key={i} index={i} />
            ))}
          </InputOTPGroup>
        </InputOTP>
        <div className="flex w-full items-center justify-between text-sm text-muted-foreground">
          <span>
            Time left:{" "}
            <span className="font-mono font-medium text-foreground">
              {fmt(timer)}
            </span>
          </span>
          <span>
            Attempts:{" "}
            <span className="font-medium text-foreground">
              {attempts}/{MAX_ATTEMPTS}
            </span>
          </span>
        </div>
        <Button
          onClick={verify}
          disabled={code.length !== 6 || inputDisabled}
          className="w-full gradient-primary-bg text-primary-foreground shadow-glow"
        >
          Verify OTP
        </Button>
        <Button
          variant="ghost"
          onClick={resend}
          disabled={resendIn > 0 && !locked}
          className="w-full"
        >
          {resendIn > 0 && !locked
            ? `Resend OTP in ${resendIn}s`
            : "Resend OTP"}
        </Button>
      </div>
    </AuthShell>
  );
}
