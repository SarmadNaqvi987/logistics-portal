-- 1. Update the scan_type check constraint on rider_scan_events
-- First drop the old constraint
ALTER TABLE public.rider_scan_events 
  DROP CONSTRAINT IF EXISTS rider_scan_events_scan_type_check;

-- Add the new constraint with 'cancelled' included
ALTER TABLE public.rider_scan_events 
  ADD CONSTRAINT rider_scan_events_scan_type_check 
  CHECK (scan_type IN ('initial', 'progress', 'complete', 'reattempt', 'cancelled'));

-- 2. Ensure RLS for rider_scan_events (Insert for riders)
DROP POLICY IF EXISTS "Riders can insert own scan events" ON public.rider_scan_events;
CREATE POLICY "Riders can insert own scan events"
  ON public.rider_scan_events
  FOR INSERT
  WITH CHECK (
    auth.role() = 'authenticated' AND 
    auth.uid() = rider_id
  );

-- 3. Ensure RLS for rider_assignments (Update for riders)
-- Riders need to update status to 'locked' when cancelling
DROP POLICY IF EXISTS "Riders can update own assignments" ON public.rider_assignments;
CREATE POLICY "Riders can update own assignments"
  ON public.rider_assignments
  FOR UPDATE
  USING (
    auth.role() = 'authenticated' AND 
    auth.uid() = rider_id
  )
  WITH CHECK (
    auth.role() = 'authenticated' AND 
    auth.uid() = rider_id
  );

-- 4. Ensure RLS for orders (Update for riders)
-- Riders need to update status to 'Delivered', 'Cancelled', 'Re Attempt'
DROP POLICY IF EXISTS "Riders can update assigned order status" ON public.orders;
CREATE POLICY "Riders can update assigned order status"
  ON public.orders
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.rider_assignments
      WHERE rider_assignments.order_id = orders.id
      AND rider_assignments.rider_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.rider_assignments
      WHERE rider_assignments.order_id = orders.id
      AND rider_assignments.rider_id = auth.uid()
    )
  );

-- 5. Ensure RLS for status_history (Insert for riders)
DROP POLICY IF EXISTS "Users can insert own status history" ON public.status_history;
CREATE POLICY "Users can insert own status history"
  ON public.status_history
  FOR INSERT
  WITH CHECK (
    auth.role() = 'authenticated' AND 
    auth.uid() = updated_by
  );
