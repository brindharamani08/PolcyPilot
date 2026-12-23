import { createFileRoute, Link } from "@tanstack/react-router";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { LangToggle, ThemeToggle } from "@/components/ThemeLangControls";
import { useLang } from "@/providers/AppProviders";
import hero from "@/assets/hero-illustration.jpg";
import {
  Sparkles,
  ShieldCheck,
  FileSearch,
  MessagesSquare,
  BellRing,
  Languages,
  Lock,
  Building2,
  ArrowRight,
  Star,
  Globe2,
  UserPlus,
  KeyRound,
  LogIn,
  MessageCircleQuestion,
  CheckCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { store } from "@/data/appStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TERMS_TEXT } from "@/lib/terms";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title:
          "PolicyPilot — AI Regulatory Intelligence for UGC, AICTE, RBI, SEBI",
      },
      {
        name: "description",
        content:
          "Find answers, explore documents, stay updated — your all-in-one platform for regulatory intelligence.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const [fb, setFb] = useState(false);
  const [legal, setLegal] = useState(null);
  return (
    <div className="min-h-screen bg-background">
      <Nav />
      {/* spacer for fixed header */}
      <div className="h-16" />
      {/* spacer for fixed footer */}
      <div className="pb-24">
        <Hero />
        <About />
        <Features />
        <HowItWorks />
        <Authorities />
        <CTA />
      </div>
      <Footer onFeedback={() => setFb(true)} onLegal={setLegal} />
      <FeedbackDialog open={fb} onOpenChange={setFb} />
      <LegalDialog kind={legal} onClose={() => setLegal(null)} />
    </div>
  );
}

function Nav() {
  const { t } = useLang();
  const [active, setActive] = useState("");
  useEffect(() => {
    const ids = ["features", "how", "authorities"];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  const NavLink = ({ id, label }) => {
    const isActive = active === id;
    return (
      <a
        href={`#${id}`}
        className={`relative px-3 py-1.5 text-sm font-medium transition ${isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
      >
        {label}
        <span
          className={`pointer-events-none absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full transition-all ${isActive ? "gradient-primary-bg opacity-100" : "opacity-0"}`}
        />
      </a>
    );
  };
  return (
    <header className="fixed inset-x-0 top-0 z-40 glass-strong border-b">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Logo />
        <nav className="hidden gap-2 md:flex">
          <NavLink id="features" label={t("nav.features")} />
          <NavLink id="how" label={t("nav.how")} />
          <NavLink id="authorities" label={t("nav.authorities")} />
        </nav>
        <div className="flex items-center gap-1">
          <LangToggle />
          <ThemeToggle />
          <Link to="/login">
            <Button variant="ghost" size="sm">
              {t("nav.login")}
            </Button>
          </Link>
          <Link to="/register">
            <Button
              size="sm"
              className="gradient-primary-bg text-primary-foreground shadow-glow hover:opacity-90"
            >
              Get started
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const { t } = useLang();
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/20 blur-3xl animate-blob" />
        <div
          className="absolute top-20 right-0 h-96 w-96 rounded-full bg-primary-glow/20 blur-3xl animate-blob"
          style={{ animationDelay: "4s" }}
        />
        <div
          className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-accent/40 blur-3xl animate-blob"
          style={{ animationDelay: "8s" }}
        />
      </div>
      <div className="container mx-auto grid gap-12 px-4 py-20 md:grid-cols-2 md:py-28">
        <div className="flex flex-col justify-center">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border bg-card/60 px-3 py-1 text-xs backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> Find Answers ·
            Explore Documents · Stay Updated
          </div>
          <h1 className="mt-5 font-display text-5xl font-bold leading-tight tracking-tight md:text-6xl">
            <span className="gradient-text">{t("hero.title")}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Your all-in-one platform for regulatory intelligence. PolicyPilot
            turns thousands of pages of circulars and master directions into
            instant, cited answers in your language.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register">
              <Button
                size="lg"
                className="gradient-primary-bg text-primary-foreground shadow-glow"
              >
                Get started <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <a href="#features">
              <Button size="lg" variant="outline">
                See it in action
              </Button>
            </a>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Lock className="h-4 w-4" /> Enterprise-grade
            </div>
            <div className="flex items-center gap-1.5">
              <Globe2 className="h-4 w-4" /> 10 Indian languages
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" /> SOC2 ready
            </div>
          </div>
        </div>
        <div className="relative flex items-center justify-center">
          <div className="absolute inset-0 -z-10 rounded-3xl bg-gradient-to-br from-primary/20 to-primary-glow/10 blur-2xl" />
          <img
            src={hero}
            alt="PolicyPilot dashboard preview"
            width={1280}
            height={960}
            className="animate-float rounded-3xl shadow-elegant"
          />
        </div>
      </div>
    </section>
  );
}

function About() {
  return (
    <section className="container mx-auto px-4 py-16">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="font-display text-3xl font-bold md:text-4xl">
          Regulatory intelligence, reimagined
        </h2>
        <p className="mt-4 text-muted-foreground">
          From scattered PDFs to a single, searchable source of truth —
          PolicyPilot continuously ingests every circular, gazette, and master
          direction so your team can query, summarize, and track impact in
          seconds.
        </p>
      </div>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: "28+", v: "Regulatory authorities" },
          { k: "10", v: "Supported languages" },
          { k: "98.4%", v: "Citation accuracy" },
          { k: "<2s", v: "Average answer latency" },
        ].map((s) => (
          <Card
            key={s.v}
            className="glass p-6 text-center transition hover:shadow-glow"
          >
            <div className="font-display text-3xl font-bold gradient-text">
              {s.k}
            </div>
            <div className="mt-1 text-sm text-muted-foreground">{s.v}</div>
          </Card>
        ))}
      </div>
    </section>
  );
}

function Features() {
  const items = [
    {
      icon: MessagesSquare,
      title: "Ask Anything",
      body: "Natural-language Q&A over thousands of regulatory PDFs with verifiable citations and page numbers.",
    },
    {
      icon: FileSearch,
      title: "Document Repository",
      body: "Browse, filter and bookmark documents from UGC, AICTE, RBI, SEBI and more — with rich metadata.",
    },
    {
      icon: ShieldCheck,
      title: "AI Risk Predictor",
      body: "Flags potentially non-compliant clauses against the latest amendments and circulars.",
    },
    {
      icon: BellRing,
      title: "Smart Alerts",
      body: "Get notified the moment a new circular changes obligations relevant to your portfolio.",
    },
    {
      icon: Languages,
      title: "Multilingual",
      body: "English plus 9 Indian languages. UI, answers and summaries switch instantly.",
    },
    {
      icon: Sparkles,
      title: "Cited Answers",
      body: "Every answer ships with the document, page number and a direct link to the source.",
    },
  ];
  return (
    <section id="features" className="container mx-auto px-4 py-20">
      <div className="text-center">
        <h2 className="font-display text-3xl font-bold md:text-4xl">
          Everything You Need for Regulatory Intelligence
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Search verified government documents, get AI-powered answers with
          source citations, receive real-time regulatory updates, and explore
          regulations faster — all from one intelligent platform.
        </p>
      </div>
      <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <Card
            key={i.title}
            className="group relative overflow-hidden p-6 transition hover:-translate-y-1 hover:shadow-glow"
          >
            <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-2xl transition group-hover:bg-primary/20" />
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl gradient-primary-bg text-primary-foreground shadow-glow">
              <i.icon className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold">
              {i.title}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">{i.body}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      n: "01",
      t: "Ingest",
      b: "We continuously sync circulars, master directions and gazettes from authoritative sources.",
    },
    {
      n: "02",
      t: "Understand",
      b: "Our AI parses, classifies and indexes every clause with citation-grade precision.",
    },
    {
      n: "03",
      t: "Act",
      b: "Ask, summarize, compare, and receive alerts the moment your obligations change.",
    },
  ];
  return (
    <section id="how" className="bg-accent/30 py-20">
      <div className="container mx-auto px-4">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold md:text-4xl">
            How PolicyPilot works
          </h2>
          <p className="mt-3 text-muted-foreground">
            From raw regulatory chaos to actionable clarity in three steps.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <Card key={s.n} className="glass p-7">
              <div className="font-display text-4xl font-bold gradient-text">
                {s.n}
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold">{s.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.b}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function Authorities() {
  const a = [
    "UGC",
    "AICTE",
    "RBI",
    "SEBI",
    "CBDT",
    "CBIC",
    "MeitY",
    "Ministry of Education",
    "IRDAI",
    "TRAI",
  ];
  return (
    <section id="authorities" className="bg-accent/30 py-20">
      <div className="container mx-auto px-4">
        <h2 className="text-center font-display text-3xl font-bold md:text-4xl">
          Supported Regulatory Authorities
        </h2>
        <p className="mt-3 text-center text-muted-foreground">
          Coverage that grows every week.
        </p>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {a.map((x) => (
            <Card
              key={x}
              className="glass flex items-center justify-center p-5 text-center transition hover:shadow-glow"
            >
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <span className="font-medium">{x}</span>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTA() {
  const steps = [
    {
      icon: UserPlus,
      title: "Register",
      desc: "Create your PolicyPilot account in seconds.",
    },
    {
      icon: KeyRound,
      title: "Verify OTP",
      desc: "Confirm your email with a 6-digit code.",
    },
    {
      icon: LogIn,
      title: "Sign in",
      desc: "Securely access your compliance workspace.",
    },
    {
      icon: MessageCircleQuestion,
      title: "Ask anything",
      desc: "Query circulars, master directions & gazettes.",
    },
    {
      icon: CheckCheck,
      title: "Get cited answers",
      desc: "Every reply ships with document + page number.",
    },
  ];
  return (
    <section className="container mx-auto px-4 py-24">
      <div className="relative overflow-hidden rounded-3xl gradient-hero-bg p-10 shadow-elegant md:p-14">
        <div className="absolute inset-0 bg-grid-white/[0.05]" />
        <div className="relative text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white/90 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> How PolicyPilot works, end to
            end
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold text-white md:text-5xl">
            Ready to pilot your policies?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-white/80">
            From sign-up to your first cited answer — in under 60 seconds.
          </p>
        </div>
        <div className="relative mt-10 grid gap-4 md:grid-cols-5">
          {steps.map((s, i) => (
            <div
              key={s.title}
              className="group relative rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md transition hover:-translate-y-1 hover:bg-white/15"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-white">
                  <s.icon className="h-5 w-5" />
                </div>
                <span className="font-display text-2xl font-bold text-white/40">
                  0{i + 1}
                </span>
              </div>
              <div className="font-display text-base font-semibold text-white">
                {s.title}
              </div>
              <div className="mt-1 text-xs text-white/75">{s.desc}</div>
              {i < steps.length - 1 && (
                <ArrowRight className="absolute -right-3 top-1/2 hidden h-5 w-5 -translate-y-1/2 text-white/60 md:block" />
              )}
            </div>
          ))}
        </div>
        <div className="relative mt-8 flex justify-center">
          <Link to="/register">
            <Button
              size="lg"
              className="bg-white text-primary hover:bg-white/90"
            >
              Get started <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer({ onFeedback, onLegal }) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/90 backdrop-blur-xl">
      <div className="container mx-auto flex flex-col items-center gap-3 px-4 py-3 md:flex-row md:justify-between">
        <Logo />
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} PolicyPilot. All rights reserved.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onLegal("privacy")}
            className="text-xs text-muted-foreground hover:text-foreground transition"
          >
            Privacy
          </button>
          <span className="text-muted-foreground">·</span>
          <button
            onClick={() => onLegal("terms")}
            className="text-xs text-muted-foreground hover:text-foreground transition"
          >
            Terms & Conditions
          </button>
          <Button
            variant="outline"
            size="sm"
            onClick={onFeedback}
            className="ml-2"
          >
            Share feedback
          </Button>
        </div>
      </div>
    </footer>
  );
}

const PRIVACY_TEXT = `PolicyPilot Privacy Policy

We collect only the information necessary to provide regulatory intelligence services: your account details (name, email), usage activity (questions asked, documents viewed, bookmarks), and feedback you submit.

Data Storage & Security
- All personal data is encrypted in transit (TLS 1.3) and at rest (AES-256).
- Authentication uses industry-standard practices; passwords are never stored in plaintext.
- Access is governed by role-based permissions; admins can only see masked emails in feedback views.

How We Use Your Data
- To personalize your dashboard, chat history, and bookmarks.
- To improve AI answer quality and citation accuracy.
- To send regulatory alerts you opt into.
- We never sell your data. We do not share it with third parties except as required by law.

Your Rights
- Access, export, or delete your data at any time from Settings → Account.
- Withdraw consent for non-essential processing.
- Contact privacy@policypilot.example for any data request.

Cookies
We use only essential cookies for session management and theme/language preferences. No third-party tracking.

Updates
We will notify you in-app at least 14 days before any material change to this policy.`;

function LegalDialog({ kind, onClose }) {
  return (
    <Dialog open={kind !== null} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">
            {kind === "privacy" ? "Privacy Policy" : "Terms & Conditions"}
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[60vh] rounded-md border p-4">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
            {kind === "privacy" ? PRIVACY_TEXT : TERMS_TEXT}
          </pre>
        </ScrollArea>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function FeedbackDialog({ open, onOpenChange }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(5);
  const submit = async () => {
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Please fill all fields");
      return;
    }
    try {
      await api.profile.submitFeedback(rating, message);
      toast.success("Thanks for your feedback!");
      setName("");
      setEmail("");
      setMessage("");
      setRating(5);
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to submit feedback");
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">
            Share your feedback
          </DialogTitle>
          <DialogDescription>
            Help us make PolicyPilot better.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label>Feedback</Label>
            <Textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <div>
            <Label>Rating</Label>
            <div className="mt-1 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n} star`}
                >
                  <Star
                    className={`h-6 w-6 ${n <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            className="gradient-primary-bg text-primary-foreground"
          >
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
