import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Download, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/shared/$token")({
  component: SharedAnswerPage,
});

function SharedAnswerPage() {
  const { token } = Route.useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchShared = async () => {
      try {
        const res = await requestSharedAnswer(token);
        setData(res || null);
      } catch (err) {
        console.error(err);
        toast.error("Shared answer not found or expired");
      } finally {
        setLoading(false);
      }
    };
    fetchShared();
  }, [token]);

  const downloadPdf = () => {
    const url = `http://localhost:8090/api/v1/conversations/shared/${token}/export`;
    window.open(url, "_blank");
  };

  const requestSharedAnswer = async (t) => {
    const response = await fetch(`http://localhost:8090/api/v1/conversations/shared/${t}`);
    if (!response.ok) {
      throw new Error("Not found");
    }
    const json = await response.json();
    return json.data;
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Loading shared answer...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-slate-200 text-center p-6">
        <div className="rounded-full bg-red-500/10 p-3 text-red-500">
          <BookOpen className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-bold">Link Not Found</h1>
        <p className="text-slate-400 max-w-sm text-sm">
          This shared answer link may have expired, been deleted, or does not exist.
        </p>
        <Link to="/login">
          <Button className="gradient-primary-bg text-primary-foreground font-semibold">
            Go to Login
          </Button>
        </Link>
      </div>
    );
  }

  let citations = [];
  try {
    if (data.citationsJson) {
      citations = JSON.parse(data.citationsJson);
    }
  } catch (e) {}

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col p-6 sm:p-12 items-center">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2">
            <div className="rounded-lg gradient-primary-bg p-2 text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">PolicyPilot Shared QA</span>
          </div>
          <Button onClick={downloadPdf} size="sm" className="gradient-primary-bg text-primary-foreground font-semibold">
            <Download className="mr-1.5 h-4 w-4" /> Download PDF
          </Button>
        </div>

        <Card className="border-slate-800 bg-slate-900/50 shadow-glow mb-6">
          <CardHeader className="border-b border-slate-800/60 pb-4">
            <span className="text-[10px] uppercase font-bold text-primary tracking-widest block mb-1">User Query</span>
            <CardTitle className="font-display text-xl font-bold text-white leading-relaxed">
              {data.question}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 text-slate-300 leading-relaxed text-sm whitespace-pre-line space-y-4">
            <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-widest block mb-1">Grounded Policy Answer</span>
            <div className="text-slate-200">
              {data.answer}
            </div>
          </CardContent>
        </Card>

        {citations.length > 0 && (
          <div className="space-y-3 mt-6">
            <h3 className="font-display text-xs uppercase font-bold text-slate-400 tracking-wider">Verifiable Grounding Sources</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {citations.map((c, i) => (
                <div key={i} className="border border-slate-800/80 rounded-xl p-3 bg-slate-900/30 flex flex-col gap-1.5">
                  <div className="font-medium text-xs text-slate-200 truncate">
                    {c.title}
                    {(c.sectionHeading || c.clauseNumber) && (
                      <span className="text-primary font-semibold block text-[10px] mt-0.5">
                        {c.sectionHeading ? c.sectionHeading : ""}{c.sectionHeading && c.clauseNumber ? ", " : ""}{c.clauseNumber ? `Clause ${c.clauseNumber}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-slate-700 text-slate-400 text-[9px] px-1.5 py-0">
                      Page {c.page} of {c.totalPages}
                    </Badge>
                    <span className="text-[9px] text-slate-400 flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3 text-emerald-500" /> Grounded source
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        <div className="mt-12 text-center text-xs text-slate-500">
          This policy QA report was shared publicly from PolicyPilot. 
          <Link to="/login" className="text-primary hover:underline ml-1">Create an account</Link> to search official education circulars.
        </div>
      </div>
    </div>
  );
}
