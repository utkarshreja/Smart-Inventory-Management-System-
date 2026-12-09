-- Invento: Fix Inter-Warehouse Stock Transfer Audit Status Inconsistency
-- Safe, idempotent PostgreSQL migration for Supabase SQL Editor.
--
-- Root Cause:
--   approve_stock_transfer() previously derived stock_movements.status using
--   the reorder-level check (new_stock <= reorder_level -> 'Needs Review'),
--   causing the Source Stock OUT movement of an approved transfer to be marked
--   'Needs Review' whenever the source warehouse remained at or below its
--   reorder threshold (e.g. TRF-2026-105: Mathura 64 -> 60 vs reorder_level 80),
--   while Destination Stock IN was marked 'Completed' (Agra 110 -> 114 vs 45).
--
-- What this migration does:
--   1. Updates public.approve_stock_transfer(...) in place so both paired
--      Stock OUT and Stock IN movement rows always receive status = 'Completed'.
--   2. Reconciles existing stock_movements linked to already-approved transfers
--      (st.status = 'approved' AND sm.status <> 'Completed') without modifying
--      warehouse_stock quantities, re-running transfers, or creating duplicates.
--   3. Verifies row-level locking (FOR UPDATE) and post-migration consistency.

BEGIN;

DO $$
DECLARE
  v_fn RECORD;
  v_def TEXT;
  v_patched_def TEXT;
  v_updated_count INTEGER := 0;
  v_remaining_inconsistent INTEGER := 0;
BEGIN
  -- 1. Patch public.approve_stock_transfer in place, preserving parameter types,
  --    return type, SECURITY DEFINER, GUC guards, and row locking.
  FOR v_fn IN
    SELECT p.oid, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'approve_stock_transfer'
  LOOP
    v_def := pg_get_functiondef(v_fn.oid);

    IF v_def NOT ILIKE '%FOR UPDATE%' THEN
      RAISE EXCEPTION
        'Safety check failed: public.approve_stock_transfer(%) does not contain FOR UPDATE row locking.',
        v_fn.args;
    END IF;

    IF v_def LIKE '%''Needs Review''%' THEN
      v_patched_def := replace(v_def, '''Needs Review''', '''Completed''');
      EXECUTE v_patched_def;
      v_updated_count := v_updated_count + 1;
      RAISE NOTICE 'Patched public.approve_stock_transfer(%) to assign Completed status to both OUT and IN movements.', v_fn.args;
    ELSE
      RAISE NOTICE 'public.approve_stock_transfer(%) already assigns Completed status without Needs Review.', v_fn.args;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'approve_stock_transfer'
  ) THEN
    RAISE EXCEPTION 'Function public.approve_stock_transfer was not found in schema public.';
  END IF;

  -- 2. Reconcile historical movement rows belonging strictly to already-approved
  --    transfers. Does NOT touch warehouse_stock or create duplicate movements.
  UPDATE public.stock_movements AS sm
  SET status = 'Completed'
  FROM public.stock_transfers AS st
  WHERE sm.transfer_id = st.id
    AND st.status = 'approved'
    AND sm.status <> 'Completed';

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  RAISE NOTICE 'Reconciled % historical approved-transfer movement row(s) to Completed.', v_updated_count;

  -- 3. Post-check: ensure zero approved transfer movements still show non-Completed.
  SELECT COUNT(*)
  INTO v_remaining_inconsistent
  FROM public.stock_movements AS sm
  JOIN public.stock_transfers AS st ON st.id = sm.transfer_id
  WHERE st.status = 'approved'
    AND sm.status <> 'Completed';

  IF v_remaining_inconsistent > 0 THEN
    RAISE EXCEPTION 'Post-check failed: % approved transfer movement(s) still do not have Completed status.', v_remaining_inconsistent;
  END IF;
END
$$;

-- 4. Defense-in-depth: ensure any future stock movement linked to an approved
--    inter-warehouse transfer (transfer_id IS NOT NULL) always records 'Completed'
--    status regardless of warehouse reorder thresholds.
CREATE OR REPLACE FUNCTION public.enforce_transfer_movement_completed_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.transfer_id IS NOT NULL THEN
    NEW.status := 'Completed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS z_enforce_transfer_movement_completed ON public.stock_movements;
CREATE TRIGGER z_enforce_transfer_movement_completed
  BEFORE INSERT ON public.stock_movements
  FOR EACH ROW
  WHEN (NEW.transfer_id IS NOT NULL)
  EXECUTE FUNCTION public.enforce_transfer_movement_completed_status();

COMMIT;
