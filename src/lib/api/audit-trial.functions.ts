import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getAuditTrialUsageForUser } from "./audit-trial.server";

/** Returns the signed-in account's lifetime trial-audit allowance. */
export const getAuditTrialUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return getAuditTrialUsageForUser(supabaseAdmin, context.userId);
  });
