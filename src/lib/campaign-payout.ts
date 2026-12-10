import { createServerClient } from "@/lib/supabase";

// Per-campaign payout model (campaigns.payout_model).
//
//   'cycle'    → 30-day cycles, monthly base_fee + view bonus (Roll).
//   'per_post' → flat fee per post, no cycles, no view bonus (UGC Club). The fee is
//                per creator, stored in creators.base_fee (repurposed as "$ per post"
//                for per-post creators) — payout = tracked posts × base_fee.
//
// Loading is DEFENSIVE, mirroring campaign-caps.ts: the payout_model column is added
// by a migration (006_per_post_payout.sql) that must be run in the DB separately. If
// it doesn't exist yet (or any query fails) we fall back to the CYCLE model, which is
// exactly today's behaviour — so the app is safe to deploy before the migration lands.

export type PayoutModel = "cycle" | "per_post";

function normalize(v: unknown): PayoutModel {
  return v === "per_post" ? "per_post" : "cycle";
}

// Payout model for a single campaign. Returns 'cycle' if unknown/unavailable.
export async function getCampaignPayoutModel(
  db: ReturnType<typeof createServerClient>,
  campaignId: string | null | undefined
): Promise<PayoutModel> {
  if (!campaignId) return "cycle";
  try {
    const { data, error } = await db
      .from("campaigns")
      .select("payout_model")
      .eq("id", campaignId)
      .single();
    if (error) return "cycle";
    return normalize(data?.payout_model);
  } catch {
    return "cycle";
  }
}

// Payout model for every campaign, keyed by id. Missing column → all 'cycle'.
export async function loadCampaignPayoutModels(
  db: ReturnType<typeof createServerClient>
): Promise<Map<string, PayoutModel>> {
  const out = new Map<string, PayoutModel>();
  try {
    const { data, error } = await db.from("campaigns").select("id, payout_model");
    if (error) return out;
    for (const c of data ?? []) out.set(c.id as string, normalize(c.payout_model));
  } catch {
    // swallow — callers treat a missing entry as the cycle default
  }
  return out;
}
