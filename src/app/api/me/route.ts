import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { requireAuth, isAuthError } from "@/lib/auth";
import { loadCampaignPayoutModels } from "@/lib/campaign-payout";

// Returns the caller's profile + the campaigns they may view.
//   super_admin -> all campaigns
//   brand_admin -> only their one campaign
export async function GET(req: Request) {
  try {
    const ctx = await requireAuth(req);
    const db = createServerClient();

    let rows;
    if (ctx.isSuperAdmin) {
      const { data } = await db.from("campaigns").select("id, name, slug").order("name");
      rows = data ?? [];
    } else {
      const { data } = await db
        .from("campaigns")
        .select("id, name, slug")
        .eq("id", ctx.campaignId ?? "")
        .order("name");
      rows = data ?? [];
    }

    // Attach each campaign's payout model (defensive — 'cycle' if the column is
    // missing) so the client can show the per-post UI for UGC Club.
    const models = await loadCampaignPayoutModels(db);
    const campaigns = rows.map((c) => ({ ...c, payout_model: models.get(c.id) ?? "cycle" }));

    return NextResponse.json({
      userId: ctx.userId,
      email: ctx.email,
      role: ctx.role,
      isSuperAdmin: ctx.isSuperAdmin,
      campaignId: ctx.campaignId,
      campaigns,
    });
  } catch (e) {
    if (isAuthError(e)) return e.response;
    throw e;
  }
}
