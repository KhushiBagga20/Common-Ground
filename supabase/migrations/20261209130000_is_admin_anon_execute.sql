-- The events SELECT policy calls public.is_admin(), so signed-out (anon)
-- visitors must be able to execute it. It returns false when auth.uid() is null.
grant execute on function public.is_admin() to anon;
