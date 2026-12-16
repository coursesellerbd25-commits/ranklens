import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AppShell } from "@/components/app/AppShell";
import { VerifiedBusinessPicker, useVerifications } from "@/components/verification/VerifiedBusinessPicker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { createWebsiteAudit } from "@/lib/api/website-audits.functions";

export const Route = createFileRoute("/_authenticated/website-audit/new")({
  validateSearch: z.object({ verification: z.string().uuid().optional() }),
  head: () => ({
    meta: [{ title: "New website audit — RankLens" }, { name: "robots", content: "noindex" }],
  }),
  component: NewWebsiteAuditPage,
});

function NewWebsiteAuditPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { verification } = Route.useSearch();
  const verifications = useVerifications();
  const [verificationId, setVerificationId] = useState<string | null>(verification ?? null);
  useEffect(() => {
    if (verificationId || !verifications.data) return;
    const first = verifications.data.find((v) =>
      (v.business_sources ?? []).some((s) => s.source_type === "website" && s.retrieval_status === "retrieved"),
    );
    if (first) setVerificationId(first.id);
  }, [verificationId, verifications.data]);

  const mutation = useMutation({
    mutationFn: (id: string) => createWebsiteAudit({ data: { verificationId: id } }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["website-audits"] });
      toast.success(`Website audit complete — SEO score ${result.score}, local readiness ${result.localScore}`);
      navigate({ to: "/website-audits/$auditId", params: { auditId: result.auditId } });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "The website could not be analyzed");
    },
  });


  return (
    <AppShell
      title="New website audit"
      description="We fetch the real page, measure it with Google PageSpeed and score 26 checks across technical SEO, on-page, performance, mobile and accessibility."
    >
      <div className="mx-auto max-w-4xl space-y-6">

        {mutation.isPending ? (
          <Alert>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            <AlertTitle>Analyzing your website</AlertTitle>
            <AlertDescription>
              Validating the URL, fetching the page, robots.txt and sitemap, then requesting mobile
              and desktop measurements from Google PageSpeed Insights. This can take up to a minute —
              please keep this page open.
            </AlertDescription>
          </Alert>
        ) : null}

        <VerifiedBusinessPicker value={verificationId} onChange={setVerificationId} requireWebsite />

        <Button
          size="lg"
          className="w-full sm:w-auto"
          disabled={mutation.isPending || !verificationId}
          onClick={() => {
            if (verificationId) mutation.mutate(verificationId);
          }}
        >
          {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
          {mutation.isPending ? "Analyzing…" : "Analyze Website"}
        </Button>
      </div>
    </AppShell>
  );
}
