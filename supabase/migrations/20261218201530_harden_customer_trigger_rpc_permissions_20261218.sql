-- Trigger handlers must not be callable as RPC endpoints.
-- PostgreSQL invokes them through their attached triggers; direct EXECUTE is unnecessary.
revoke all on function public.estimate_assign_customer() from public, anon, authenticated;
revoke all on function public.order_assign_customer() from public, anon, authenticated;
grant execute on function public.estimate_assign_customer() to postgres;
grant execute on function public.order_assign_customer() to postgres;
