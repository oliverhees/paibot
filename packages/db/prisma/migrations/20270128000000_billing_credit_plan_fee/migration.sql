-- SPDX-License-Identifier: Apache-2.0
-- Copyright Oliver Hees
-- Author: Oliver Hees (https://paibot.de), created 2026-12-09
-- The part of a monthly credit plan's price billed as a plan fee, not credit.
ALTER TABLE "billing_accounts" ADD COLUMN IF NOT EXISTS "creditPlanFeeCents" INTEGER;
