-- Add pending and rejected states in their own migration so they commit before use.
alter type public.registration_status add value if not exists 'pending';
alter type public.registration_status add value if not exists 'rejected';
