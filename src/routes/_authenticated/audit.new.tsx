import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AppShell } from "@/components/app/AppShell";
import { AuditForm } from "@/components/audit/AuditForm";
import { AuditTrialLimitDialog } from "@/components/audit/AuditTrialLimitDialog";
import { VerifiedBusinessPicker, useVerifications } from "@/components/verification/VerifiedBusinessPicker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { createAudit } from "@/lib/api/audits.functions";
import { getAuditTrialUsage } from "@/lib/api/audit-trial.functions";
import { AUDIT_TRIAL_LIMIT_MESSAGE } from "@/lib/api/audit-trial.constants";
import { listLocations } from "@/lib/api/locations.functions";

export const Route = createFileRoute("/_authenticated/audit/new")({
  validateSearch: z.object({ verification: z.string().uuid().optional() }),
  head: () => ({
    meta: [{ title: "New audit — RankLens" }, { name: "robots", content: "noindex" }],
  }),
  component: NewAuditPage,
});

function NewAuditPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { verification } = Route.useSearch();
  const verifications = useVerifications();
  const [verificationId, setVerificationId] = useState<string | null>(verification ?? null);
  useEffect(() => {
    if (!verificationId && verifications.data?.[0]) setVerificationId(verifications.data[0].id);
  }, [verificationId, verifications.data]);
  const locations = useQuery({ queryKey: ["locations"], queryFn: () => listLocations() });
  const trialUsage = useQuery({ queryKey: ["audit-trial-usage"], queryFn: () => getAuditTrialUsage() });
  const [limitDialogOpen, setLimitDialogOpen] = useState(false);
  useEffect(() => {
    if (trialUsage.data?.exhausted) setLimitDialogOpen(true);
  }, [trialUsage.data?.exhausted]);

  const mutation = useMutation({
    mutationFn: (values: Parameters<typeof createAudit>[0] extends never ? never : object) =>
      createAudit({ data: { ...(values as object), verificationId } as never }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["audits"] });
      queryClient.invalidateQueries({ queryKey: ["audit-trial-usage"] });
      toast.success(`Audit complete — score ${result.score} (grade ${result.grade})`);
      navigate({ to: "/audits/$auditId", params: { auditId: result.auditId } });
    },
    onError: (error) => {
      if (error instanceof Error && error.message.includes(AUDIT_TRIAL_LIMIT_MESSAGE)) {
        queryClient.invalidateQueries({ queryKey: ["audit-trial-usage"] });
        setLimitDialogOpen(true);
        return;
      }
      toast.error(error instanceof Error ? error.message : "The audit could not be saved");
    },
  });


  return (
    <AppShell
      title="New audit"
      description="Choose a verified business, then record what you can see on its Google Business Profile — we score it against 26 ranking checks."
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {trialUsage.data && !trialUsage.data.exhausted ? (
          <Alert>
            <AlertTitle>{trialUsage.data.remaining} of {trialUsage.data.limit} trial audits remaining</AlertTitle>
            <AlertDescription>Your three trial audits are shared between Business Profile and Website SEO audits.</AlertDescription>
          </Alert>
        ) : null}

        <VerifiedBusinessPicker value={verificationId} onChange={setVerificationId} />

        <Alert>
          <AlertTitle>Profile answers are self-reported in this version</AlertTitle>
          <AlertDescription>
            The business name, category, town and website are locked to your verified links. The
            profile answers below (reviews, photos, posts…) can't be read automatically yet without
            Google's permission, so they are recorded as reported by you.
          </AlertDescription>
        </Alert>

        <AuditForm
          disabled={!verificationId || Boolean(trialUsage.data?.exhausted)}
          locations={locations.data ?? []}
          submitting={mutation.isPending}
          submitLabel={mutation.isPending ? "Scoring…" : trialUsage.data?.exhausted ? "Trial limit reached" : "Run audit"}
          onSubmit={async (values) => {
            if (!verificationId) {
              toast.error("Verify the business with at least one official link first.");
              return;
            }
            await mutation.mutateAsync(values as never);
          }}
        />
      </div>
      <AuditTrialLimitDialog open={limitDialogOpen} onOpenChange={setLimitDialogOpen} used={trialUsage.data?.used ?? 3} limit={trialUsage.data?.limit ?? 3} />
    </AppShell>
  );
}
