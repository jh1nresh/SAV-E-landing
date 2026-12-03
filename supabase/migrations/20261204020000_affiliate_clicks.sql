-- First-party, zero-PII affiliate click telemetry for Savvy web (savvy.jeezlabs.io).
-- Written server-side by /api/affiliate-click using SUPABASE_SERVICE_ROLE_KEY.
-- Direct anon/authenticated access is denied via RLS + revoked table privileges.

create table if not exists public.affiliate_clicks (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  clicked_at timestamptz not null,
  sub_id text not null check (char_length(sub_id) between 1 and 120),
  merchant text not null check (merchant in ('klook', 'tripcom', 'kkday', 'airalo', 'getyourguide', 'agoda')),
  surface text not null check (surface in ('travel', 'guide', 'post', 'metro', 'explore')),
  slug text not null check (char_length(slug) between 1 and 120),
  variant text not null default '' check (char_length(variant) <= 32),
  position integer not null default 0 check (position >= 0 and position <= 100),
  label text not null default '' check (char_length(label) <= 160),
  locale text not null default '' check (char_length(locale) <= 16),
  href text not null check (char_length(href) between 8 and 1000),
  page text not null check (page like '/%' and char_length(page) <= 200),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 120),
  utm_source text check (utm_source is null or char_length(utm_source) <= 64),
  utm_medium text check (utm_medium is null or char_length(utm_medium) <= 64),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 64),
  utm_content text check (utm_content is null or char_length(utm_content) <= 64),
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  device_type text not null default 'unknown' check (device_type in ('mobile', 'tablet', 'desktop', 'unknown')),
  session_id text check (session_id is null or char_length(session_id) <= 64)
);

alter table public.affiliate_clicks enable row level security;
revoke all on table public.affiliate_clicks from anon, authenticated;

create index if not exists idx_affiliate_clicks_created_at
  on public.affiliate_clicks (created_at desc);

create index if not exists idx_affiliate_clicks_merchant_created
  on public.affiliate_clicks (merchant, created_at desc);

create index if not exists idx_affiliate_clicks_sub_id_created
  on public.affiliate_clicks (sub_id, created_at desc);

create index if not exists idx_affiliate_clicks_page_created
  on public.affiliate_clicks (page, created_at desc);

-- Analytics view: daily clicks by merchant, page, link sub_id, and placement.
create or replace view public.affiliate_clicks_daily_summary
with (security_invoker = true) as
select
  date_trunc('day', created_at at time zone 'Asia/Taipei')::date as day_taipei,
  merchant,
  surface,
  slug,
  sub_id,
  variant,
  count(*) as clicks,
  count(distinct session_id) filter (where session_id is not null) as unique_sessions
from public.affiliate_clicks
group by 1, 2, 3, 4, 5, 6
order by 1 desc, clicks desc;

revoke all on public.affiliate_clicks_daily_summary from anon, authenticated;

-- Analytics view: clicks attributed by external referrer / UTM source and merchant.
create or replace view public.affiliate_clicks_by_source
with (security_invoker = true) as
select
  coalesce(utm_source, referrer_host, 'direct') as source,
  coalesce(utm_medium, '') as medium,
  merchant,
  surface,
  count(*) as clicks,
  count(distinct session_id) filter (where session_id is not null) as unique_sessions
from public.affiliate_clicks
group by 1, 2, 3, 4
order by clicks desc;

revoke all on public.affiliate_clicks_by_source from anon, authenticated;

comment on table public.affiliate_clicks is 'Zero-PII outbound affiliate link click telemetry from Savvy web.';
