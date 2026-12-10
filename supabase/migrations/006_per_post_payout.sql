-- ─── Per-post payout model (UGC Club) ───────────────────────────────────────
-- A second payout model that lives alongside Roll's 30-day cycle model.
--
--   payout_model = 'cycle'    → existing model: 30-day cycles, monthly base_fee
--                               + view bonus (rate × capped views). Roll.
--   payout_model = 'per_post' → flat fee per post, NO cycles, NO view bonus.
--                               Posts and views are still tracked (to see results);
--                               payout = (tracked posts) × fee-per-post. UGC Club.
--
-- The per-post FEE is per creator and reuses the existing creators.base_fee column
-- (for a per-post creator, base_fee means "$ per post"). No new fee column needed.
--
-- The app reads payout_model through a DEFENSIVE loader (src/lib/campaign-payout.ts)
-- that falls back to 'cycle' if the column is missing, so the code is safe to deploy
-- before this migration is applied — Roll keeps working either way.

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS payout_model TEXT NOT NULL DEFAULT 'cycle'
  CHECK (payout_model IN ('cycle', 'per_post'));

-- Roll stays on the cycle model (explicit, even though 'cycle' is the default).
UPDATE campaigns SET payout_model = 'cycle' WHERE slug = 'roll';

-- UGC Club uses the per-post model. Each creator's per-post fee is set on the
-- creator (the "Base Fee per Post" field), not here.
UPDATE campaigns SET payout_model = 'per_post' WHERE slug = 'ugc-club';
