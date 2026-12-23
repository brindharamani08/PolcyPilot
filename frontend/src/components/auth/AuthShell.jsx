import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import authBg from "@/assets/auth-bg.jpg";
import { Logo } from "@/components/Logo";
import { LangToggle, ThemeToggle } from "@/components/ThemeLangControls";

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background image + gradient overlay */}
      <img
        src={authBg}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-background/85 via-background/70 to-background/90 dark:from-background/90 dark:via-background/75 dark:to-background/95" />

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between p-4">
        <Link to="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>

      {/* Centered card */}
      <div className="relative z-10 flex min-h-[calc(100vh-5rem)] items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border bg-card/95 p-8 shadow-elegant backdrop-blur-xl">
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 text-muted-foreground">{subtitle}</p>
          )}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-6 text-center text-sm">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

export function GoogleButton({ onSuccess }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const initGoogle = () => {
      if (!window.google) return;
      
      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "335198083833-28ebcrtr6495g4j8k3c8k4sh326g6qde.apps.googleusercontent.com";
      
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (onSuccess) {
            onSuccess(response.credential);
          }
        },
      });

      window.google.accounts.id.renderButton(containerRef.current, {
        theme: "outline",
        size: "large",
        width: 384, // matches card width
      });
    };

    if (window.google) {
      initGoogle();
    } else {
      const interval = setInterval(() => {
        if (window.google) {
          initGoogle();
          clearInterval(interval);
        }
      }, 500);
      return () => clearInterval(interval);
    }
  }, [onSuccess]);

  return (
    <div className="w-full flex justify-center py-1">
      <div ref={containerRef} className="w-full min-h-[40px] flex justify-center" />
    </div>
  );
}

export function Divider({ label }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
      <div className="h-px flex-1 bg-border" /> {label}{" "}
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}
