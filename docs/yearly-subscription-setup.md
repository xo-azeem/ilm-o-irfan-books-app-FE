# Yearly subscription setup

Charged prices (Play regional):

| Region | List (marketing) | Charged |
| --- | --- | --- |
| Pakistan | ₨12,000 / year | **₨9,500 / year** |
| Other countries | $120 / year | **$100 / year** |

IDs:

| Piece | Value |
| --- | --- |
| Play product | `premium_yearly` |
| Play base plan | `yearly` (store id `premium_yearly:yearly`) |
| Plan code | `premium_yearly` |
| Entitlement | same as monthly (`ilm_o_irfan_pro`) |

## 1. Google Play Console

1. Open the app → **Monetize → Subscriptions**.
2. Prefer the **same subscription group** as `premium_monthly` (so readers can switch plans).
3. Create subscription product **ID `premium_yearly`**.
4. Add base plan **ID `yearly`**, auto-renewing, billing period **1 year**.
5. Set regional prices to the **charged** amounts:
   - Pakistan: **PKR 9,500**
   - Other countries / default template: **USD 100** (match how monthly markets were filled).
6. Activate the base plan and product for production (and license testers).

## 2. RevenueCat

1. **Products** → import / refresh Android `premium_yearly`.
2. **Entitlements** → open the existing Premium entitlement → attach `premium_yearly` (do **not** create a second entitlement).
3. **Offerings** → default offering → add an **Annual** package pointing at `premium_yearly` (keep Monthly).
4. Save. The app paywall lists every package in the current offering.

## 3. Supabase `plans` row

Paste this into the Supabase SQL Editor (same as migration
`Ilm-o-Irfan-App-BE/supabase/migrations/20261129010000_premium_yearly_plan.sql`),
or create the row in **Admin → Plans**:

```sql
insert into public.plans (
  code,
  name,
  price_cents,
  currency,
  interval,
  features,
  revenuecat_product_id,
  play_store_product_id,
  is_active,
  sort_order
)
select
  'premium_yearly',
  'Yearly',
  950000,
  'PKR',
  'year',
  coalesce(
    (
      select features
      from public.plans
      where code = 'premium_monthly'
      limit 1
    ),
    '["Unlimited access to all books","Offline downloads"]'::jsonb
  ),
  'premium_yearly',
  'premium_yearly',
  true,
  0
where not exists (
  select 1 from public.plans where code = 'premium_yearly'
);

update public.plans
set sort_order = 0, updated_at = now()
where code = 'premium_yearly';

update public.plans
set sort_order = 1, updated_at = now()
where code = 'premium_monthly'
  and (sort_order is null or sort_order < 1);
```

## 4. Verify

1. Profile → Subscription shows **Monthly** and **Yearly**; Yearly is recommended.
2. License-tester purchase of yearly → webhook → active entitlement → paid PDF opens.
3. Restore / manage subscription still works.
