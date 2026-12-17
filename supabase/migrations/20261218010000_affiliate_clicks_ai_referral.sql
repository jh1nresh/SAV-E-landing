-- Additive, zero-PII AI referral attribution columns for affiliate click telemetry.
-- Written server-side by /api/affiliate-click after server-side re-classification.

alter table public.affiliate_clicks
  add column if not exists ai_assistant text
    check (ai_assistant is null or char_length(ai_assistant) <= 32),
  add column if not exists ai_referral_match text
    check (ai_referral_match is null or ai_referral_match in ('referrer', 'utm', 'both'));

create index if not exists idx_affiliate_clicks_ai_assistant_created
  on public.affiliate_clicks (ai_assistant, created_at desc)
  where ai_assistant is not null;

-- Analytics view: outbound affiliate clicks grouped by verified AI assistant referral.
create or replace view public.affiliate_clicks_by_ai_assistant
with (security_invoker = true) as
select
  ai_assistant,
  coalesce(ai_referral_match, 'referrer') as match_type,
  merchant,
  surface,
  count(*) as clicks,
  count(distinct session_id) filter (where session_id is not null) as unique_sessions
from public.affiliate_clicks
where ai_assistant is not null
group by 1, 2, 3, 4
order by clicks desc;

revoke all on public.affiliate_clicks_by_ai_assistant from anon, authenticated;
