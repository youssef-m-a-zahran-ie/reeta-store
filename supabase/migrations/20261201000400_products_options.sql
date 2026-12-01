-- Shopify-style products: every product has up to 3 options (e.g. Flavor, Pack), each with its own
-- values, and one variant per combination with its own price, cost and photo. No stock in the store:
-- the ERP will own inventory. Old catalog columns (option types, price templates, stock) stay but are
-- no longer used.

alter table public.products alter column category_id drop not null;

create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  name_en text not null,
  name_ar text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, position)
);
create trigger product_options_updated_at before update on public.product_options for each row execute function public.set_updated_at();

create table public.product_option_values (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.product_options(id) on delete cascade,
  label_en text not null,
  label_ar text not null,
  image_path text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  unique (option_id, label_en)
);
create index product_option_values_option_idx on public.product_option_values(option_id, sort);

alter table public.variants
  add column value1_id uuid references public.product_option_values(id) on delete cascade,
  add column value2_id uuid references public.product_option_values(id) on delete cascade,
  add column value3_id uuid references public.product_option_values(id) on delete cascade,
  add column image_path text,
  add column sku text;
create unique index variants_combo_idx on public.variants (
  product_id,
  coalesce(value1_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(value2_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(value3_id, '00000000-0000-0000-0000-000000000000'::uuid)
) where option_value_id is null;

alter table public.product_options enable row level security;
alter table public.product_option_values enable row level security;
create policy "admin full access" on public.product_options for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin full access" on public.product_option_values for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------
-- Storefront read API: active products with options and priced variants (no costs).
-- ---------------------------------------------------------------
create or replace function public.store_products()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.j order by x.sort, x.name_en), '[]'::jsonb)
  from (
    select p.sort, p.name_en, jsonb_build_object(
      'id', p.id, 'slug', p.slug, 'name_en', p.name_en, 'name_ar', p.name_ar,
      'short_en', p.short_en, 'short_ar', p.short_ar,
      'description_en', p.description_en, 'description_ar', p.description_ar,
      'color', p.color,
      'images', public._store_images(p.id),
      'options', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', o.id, 'position', o.position, 'name_en', o.name_en, 'name_ar', o.name_ar,
          'values', (
            select coalesce(jsonb_agg(jsonb_build_object('id', ov.id, 'label_en', ov.label_en, 'label_ar', ov.label_ar, 'image', ov.image_path)
                                      order by ov.sort, ov.label_en), '[]'::jsonb)
            from public.product_option_values ov where ov.option_id = o.id
          )
        ) order by o.position), '[]'::jsonb)
        from public.product_options o where o.product_id = p.id
      ),
      'variants', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', v.id,
          'values', to_jsonb(array_remove(array[v.value1_id, v.value2_id, v.value3_id], null)),
          'price', v.price, 'image', v.image_path
        ) order by v.sort), '[]'::jsonb)
        from public.variants v where v.product_id = p.id and v.is_active and v.price is not null and v.option_value_id is null
      )
    ) as j
    from public.products p
    where p.status = 'active'
      and exists (select 1 from public.variants v where v.product_id = p.id and v.is_active and v.price is not null and v.option_value_id is null)
  ) x;
$$;
grant execute on function public.store_products() to anon, authenticated;

-- ---------------------------------------------------------------
-- Orders: variants are priced from the variant row; no stock is taken.
-- ---------------------------------------------------------------
create or replace function public._variant_line(p_variant uuid)
returns table (variant_id uuid, product_id uuid, name_en text, name_ar text, label_en text, label_ar text,
               color text, price numeric, unit_cost numeric)
language sql
stable
set search_path = ''
as $$
  select vv.id, pp.id, pp.name_en, pp.name_ar,
         coalesce((select string_agg(ov.label_en, ' · ' order by o.position)
                   from public.product_option_values ov join public.product_options o on o.id = ov.option_id
                   where ov.id in (vv.value1_id, vv.value2_id, vv.value3_id)), vv.label_en),
         coalesce((select string_agg(ov.label_ar, ' · ' order by o.position)
                   from public.product_option_values ov join public.product_options o on o.id = ov.option_id
                   where ov.id in (vv.value1_id, vv.value2_id, vv.value3_id)), vv.label_ar),
         coalesce(pp.color::text, '#5b4659'), vv.price, vv.cost
  from public.variants vv
  join public.products pp on pp.id = vv.product_id
  where vv.id = p_variant and vv.is_active and pp.status = 'active' and vv.price is not null and vv.option_value_id is null;
$$;
revoke execute on function public._variant_line(uuid) from public, anon, authenticated;

do $$
declare d text; a int; b int;
begin
  d := pg_get_functiondef('public._compute_order(jsonb)'::regprocedure);

  -- Bundles: price check per variant, cost from the variant, no stock needs.
  a := strpos(d, '      line_cost := 0;');
  b := strpos(d, '      v_lines := v_lines || jsonb_build_object(' || chr(13) || chr(10) || '        ''kind'', ''bundle''');
  if b = 0 then b := strpos(d, '      v_lines := v_lines || jsonb_build_object(' || chr(10) || '        ''kind'', ''bundle'''); end if;
  if a = 0 or b = 0 then raise exception 'bundle block not found'; end if;
  d := left(d, a - 1) || $blk$      line_cost := 0;
      for bi in
        select x.qty as n, vl.unit_cost, (vl.variant_id is not null) as ok
        from public.bundle_items x
        left join lateral public._variant_line(x.variant_id) vl on true
        where x.bundle_id = b.id
      loop
        if not bi.ok then
          v_errors := v_errors || jsonb_build_object('code', 'unavailable', 'index', idx - 1, 'id', it ->> 'id');
        end if;
        line_cost := line_cost + bi.unit_cost * bi.n;  -- null if any component has no cost
      end loop;
$blk$ || substr(d, b);

  -- Single variants.
  a := strpos(d, '      select vv.id as variant_id, pp.id as product_id');
  b := strpos(d, '      v_lines := v_lines || jsonb_build_object(' || chr(13) || chr(10) || '        ''kind'', ''variant''');
  if b = 0 then b := strpos(d, '      v_lines := v_lines || jsonb_build_object(' || chr(10) || '        ''kind'', ''variant'''); end if;
  if a = 0 or b = 0 then raise exception 'variant block not found'; end if;
  d := left(d, a - 1) || $blk$      select vl.*, null::numeric as amount into v from public._variant_line(
        case when coalesce(it ->> 'id', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (it ->> 'id')::uuid end
      ) vl;
      if not found then
        v_errors := v_errors || jsonb_build_object('code', 'unavailable', 'index', idx - 1, 'id', it ->> 'id');
        continue;
      end if;
$blk$ || substr(d, b);
  d := replace(d, $r$'grams', case when v.stock_unit = 'grams' then v.amount end, 'qty', v_qty,$r$, $r$'grams', null, 'qty', v_qty,$r$);
  execute d;
end $$;

-- ---------------------------------------------------------------
-- Move the made-to-order menu into products: one product per nut,
-- options Flavor (the sauces, Original first) and Pack (1, 3, 6 pouches).
-- Starting prices = the old medium (160 g) price × pouches; change them in the admin.
-- ---------------------------------------------------------------
do $$
declare
  nut record; pr uuid; o_flavor uuid; o_pack uuid; fl record; pk record; v1 uuid; v2 uuid;
  base_p numeric; base_c numeric; coat_p numeric; coat_c numeric; medium uuid; i int;
begin
  select id into medium from public.custom_sizes where tier = 2 limit 1;
  for nut in
    select cb.*, b.slug, b.name_en, b.name_ar from public.custom_bases cb join public.bases b on b.id = cb.base_id
    where cb.is_active and cb.visual is not null order by cb.sort
  loop
    insert into public.products (slug, name_en, name_ar, status, sort, stock_unit)
    values (nut.slug, nut.name_en, nut.name_ar, 'active', nut.sort, 'pieces')
    on conflict (slug) do update set name_en = excluded.name_en
    returning id into pr;
    if nut.image_path is not null then
      insert into public.product_images (product_id, path, sort) values (pr, nut.image_path, 0);
    end if;
    insert into public.product_options (product_id, position, name_en, name_ar) values (pr, 1, 'Flavor', 'الطعم') returning id into o_flavor;
    insert into public.product_options (product_id, position, name_en, name_ar) values (pr, 2, 'Pack', 'العدد') returning id into o_pack;
    insert into public.product_option_values (option_id, label_en, label_ar, sort)
    values (o_pack, '1 pouch', 'كيس واحد', 1), (o_pack, '3 pouches', '3 أكياس', 2), (o_pack, '6 pouches', '6 أكياس', 3);
    select price, cost into base_p, base_c from public.custom_base_prices where base_id = nut.base_id and size_id = medium;
    i := 0;
    for fl in
      select cc.*, c.name_en, coalesce(nullif(cc.label_en, ''), c.name_en) as l_en, coalesce(nullif(cc.label_ar, ''), c.name_ar) as l_ar
      from public.custom_coatings cc join public.coatings c on c.id = cc.coating_id
      where cc.is_active and cc.visual is not null order by cc.sort
    loop
      insert into public.product_option_values (option_id, label_en, label_ar, sort, image_path)
      values (o_flavor, fl.l_en, fl.l_ar, fl.sort,
              case when fl.visual = 'original' then nut.image_path
                   else (select ph.image_path from public.custom_plate_photos ph where ph.base_id = nut.base_id and ph.coating_id = fl.coating_id) end)
      returning id into v1;
      select price, cost into coat_p, coat_c from public.custom_coating_prices where coating_id = fl.coating_id and size_id = medium;
      for pk in select ov.id, ov.sort from public.product_option_values ov where ov.option_id = o_pack order by ov.sort loop
        i := i + 1;
        insert into public.variants (product_id, value1_id, value2_id, price, cost, sort, is_active)
        values (pr, v1, pk.id,
                (base_p + coat_p) * (case pk.sort when 1 then 1 when 2 then 3 else 6 end),
                case when base_c is null or coat_c is null then null else (base_c + coat_c) * (case pk.sort when 1 then 1 when 2 then 3 else 6 end) end,
                i, true);
      end loop;
    end loop;
  end loop;
end $$;

