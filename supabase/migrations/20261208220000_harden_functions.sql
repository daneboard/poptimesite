-- Advisors de segurança do Supabase: funções security definer expostas via /rest/v1/rpc.
-- audit() é função de trigger (gatilhos não checam EXECUTE ao disparar): ninguém precisa chamá-la direto.
revoke all on function public.audit() from public, anon, authenticated;
-- current_role_aal2() é usada nas políticas RLS do authenticated; o anon não tem acesso a nada.
revoke all on function public.current_role_aal2() from public, anon;
grant execute on function public.current_role_aal2() to authenticated, service_role;
