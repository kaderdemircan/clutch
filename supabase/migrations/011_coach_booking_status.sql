-- Add the decline state in its own migration so it is committed before use.
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'rejected';
