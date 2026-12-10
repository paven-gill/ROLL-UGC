-- ─── Per-post payout model (UGC Club) ───────────────────────────────────────
-- A second payout model that lives alongside Roll's 30-day cycle model.
--
--   payout_model = 'cycle'    → existing model: 30-day cycles, monthly base_fee
--                               + view bonus (rate × capped views). Roll.
--   payout_model = 'per_post' → flat fee per post, NO cycles, NO view bonus.
--                               Posts and views are still tracked (to see results);
--                               payout = (tracked posts) × fee_per_post. UGC Club.
--
-- fee_per_post is a BRAND-WIDE flat amount (same for every creator in the campaign),
-- used only when payout_model = 'per_post'.
--
-- The app reads these through a DEFENSIVE loader (src/lib/campaign-payout.ts) that
-- falls back to 'cycle' if the columns are missing, so the code is safe to deploy
-- before this migration is applied — Roll keeps working either way.

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS payout_model TEXT NOT NULL DEFAULT 'cycle'
  CHECK (payout_model IN ('cycle', 'per_post'));
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS fee_per_post DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Roll stays on the cycle model (explicit, even though 'cycle' is the default).
UPDATE campaigns SET payout_model = 'cycle' WHERE slug = 'roll';

-- UGC Club uses the per-post model. Set the flat per-post fee here (edit the amount
-- to the real rate — it can also be changed later in the dashboard).
UPDATE campaigns SET payout_model = 'per_post', fee_per_post = 0 WHERE slug = 'ugc-club';
