import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

import { AUDIT_TRIAL_LIMIT, AUDIT_TRIAL_LIMIT_MESSAGE } from "./audit-trial.constants";
export { AUDIT_TRIAL_LIMIT, AUDIT_TRIAL_LIMIT_MESSAGE } from "./audit-trial.constants";

export async function getAuditTrialUsageForUser(
  supabaseAdmin: SupabaseClient<Database>,
  userId: string,
) {
  const { data, error } = await supabaseAdmin
    .from("audit_trial_usage")
    .select("audits_used")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(`Could not check audit trial usage: ${error.message}`);

  const used = data?.audits_used ?? 0;
  return { used, limit: AUDIT_TRIAL_LIMIT, remaining: Math.max(0, AUDIT_TRIAL_LIMIT - used), exhausted: used >= AUDIT_TRIAL_LIMIT };
}

export async function assertAuditTrialAvailable(
  supabaseAdmin: SupabaseClient<Database>,
  userId: string,
) {
  const usage = await getAuditTrialUsageForUser(supabaseAdmin, userId);
  if (usage.exhausted) throw new Error(AUDIT_TRIAL_LIMIT_MESSAGE);
  return usage;
}
