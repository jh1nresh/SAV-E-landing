-- Keep legacy clicks valid and admit the four additional Savvy web merchants.
-- Replace the inline CHECK atomically, preserving RLS, grants and all rows.
alter table public.affiliate_clicks
  drop constraint affiliate_clicks_merchant_check,
  add constraint affiliate_clicks_merchant_check check (merchant in (
    'klook', 'tripcom', 'kkday', 'airalo', 'getyourguide', 'agoda',
    'tiqets', 'gocity', 'radicalstorage', 'welcomepickups'
  ));
