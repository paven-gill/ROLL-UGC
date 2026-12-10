import { createServerClient } from "@/lib/supabase";

// Per-campaign payout model.
//
//   'cycle'    → 30-day cycles, monthly base_fee + view bonus (Roll).
//   'per_post' → flat fee per post, no cycles, no view bonus (UGC Club). The fee is
//                per creator, stored in creators.base_fee (repurposed as "$ per post").
//                Payout = tracked posts × base_fee.
//
// A campaign is per-post if its slug is in PER_POST_SLUGS below. This is intentionally
// code-driven (no DB column / migration), so switching a brand to the per-post model
// is a one-line change here and goes live on the next deploy — nothing to run in the
// database. To add another per-post brand, add its slug to the set.

export type PayoutModel = "cycle" | "per_post";

const PER_POST_SLUGS = new Set<string>(["ugc-club"]);

function modelForSlug(slug: unknown): PayoutModel {
  return typeof slug === "string" && PER_POST_SLUGS.has(slug) ? "per_post" : "cycle";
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
      .select("slug")
      .eq("id", campaignId)
      .single();
    if (error) return "cycle";
    return modelForSlug(data?.slug);
  } catch {
    return "cycle";
  }
}

// Payout model for every campaign, keyed by id.
export async function loadCampaignPayoutModels(
  db: ReturnType<typeof createServerClient>
): Promise<Map<string, PayoutModel>> {
  const out = new Map<string, PayoutModel>();
  try {
    const { data, error } = await db.from("campaigns").select("id, slug");
    if (error) return out;
    for (const c of data ?? []) out.set(c.id as string, modelForSlug(c.slug));
  } catch {
    // swallow — callers treat a missing entry as the cycle default
  }
  return out;
}
