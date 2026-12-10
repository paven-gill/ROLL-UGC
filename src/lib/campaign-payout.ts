import { createServerClient } from "@/lib/supabase";

// Per-campaign payout model (campaigns.payout_model + campaigns.fee_per_post).
//
//   'cycle'    → 30-day cycles, monthly base_fee + view bonus (Roll).
//   'per_post' → flat fee per post, no cycles, no view bonus (UGC Club).
//
// Loading is DEFENSIVE, mirroring campaign-caps.ts: the columns are added by a
// migration (006_per_post_payout.sql) that must be run in the DB separately. If
// they don't exist yet (or any query fails) we fall back to the CYCLE model, which
// is exactly today's behaviour — so the app is safe to deploy before the migration
// lands, and simply starts honouring per-post campaigns once the columns are present.

export type PayoutModel = "cycle" | "per_post";

export interface CampaignPayout {
  model: PayoutModel;
  feePerPost: number;
}

const DEFAULT: CampaignPayout = { model: "cycle", feePerPost: 0 };

function normalize(row: { payout_model?: unknown; fee_per_post?: unknown } | null | undefined): CampaignPayout {
  if (!row) return DEFAULT;
  return {
    model: row.payout_model === "per_post" ? "per_post" : "cycle",
    feePerPost: Number(row.fee_per_post) || 0,
  };
}

// Payout config for a single campaign. Returns the cycle model if unknown/unavailable.
export async function getCampaignPayout(
  db: ReturnType<typeof createServerClient>,
  campaignId: string | null | undefined
): Promise<CampaignPayout> {
  if (!campaignId) return DEFAULT;
  try {
    const { data, error } = await db
      .from("campaigns")
      .select("payout_model, fee_per_post")
      .eq("id", campaignId)
      .single();
    if (error) return DEFAULT;
    return normalize(data);
  } catch {
    return DEFAULT;
  }
}

// Payout config for every campaign, keyed by id. Missing columns → all cycle.
export async function loadCampaignPayouts(
  db: ReturnType<typeof createServerClient>
): Promise<Map<string, CampaignPayout>> {
  const out = new Map<string, CampaignPayout>();
  try {
    const { data, error } = await db.from("campaigns").select("id, payout_model, fee_per_post");
    if (error) return out;
    for (const c of data ?? []) out.set(c.id as string, normalize(c));
  } catch {
    // swallow — callers treat a missing entry as the cycle default
  }
  return out;
}
