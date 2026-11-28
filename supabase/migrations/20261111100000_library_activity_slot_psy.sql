-- Allow Psy/sosial as a Library activity slot (same picker as warm/skill/game/cool).
-- Run manually in Supabase SQL Editor if preferred.

ALTER TABLE public.library_activity_slots
  DROP CONSTRAINT IF EXISTS library_activity_slots_slot_key_check;

ALTER TABLE public.library_activity_slots
  ADD CONSTRAINT library_activity_slots_slot_key_check
  CHECK (slot_key IN ('warm', 'skill', 'game', 'cool', 'psy'));
