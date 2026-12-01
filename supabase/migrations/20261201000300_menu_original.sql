-- "Original": the plain nut, no sauce. Listed first and picked by default on the store.
-- It costs nothing on top of the nut, and the whole pouch weight is nut (no coating share).

insert into public.coatings (slug, name_en, name_ar, color, sort, is_active)
values ('original', 'Original', 'أوريجينال', '#f5ead8', 0, true)
on conflict (slug) do nothing;

insert into public.custom_coatings (coating_id, visual, label_en, label_ar, sort, is_active)
select c.id, 'original', 'Original', 'أوريجينال', 0, true from public.coatings c where c.slug = 'original'
on conflict (coating_id) do nothing;

insert into public.custom_coating_prices (coating_id, size_id, price, cost)
select c.id, z.id, 0, 0 from public.coatings c cross join public.custom_sizes z where c.slug = 'original'
on conflict (coating_id, size_id) do nothing;

-- Sauce order: Original, Milk, Dark, White, Caramel, Lotus.
update public.custom_coatings cc set sort = x.sort
from public.coatings c, (values ('original', 0), ('milk', 1), ('dark', 2), ('white', 3), ('caramel', 4), ('lotus', 5)) as x(slug, sort)
where c.id = cc.coating_id and c.slug = x.slug;

-- No coating share for Original: availability and stock use the full weight as nut.
do $$
declare d text;
begin
  d := pg_get_functiondef('public._custom_combos()'::regprocedure);
  d := replace(d, 'cb.coating_share', '(case when c.slug = ''original'' then 0 else cb.coating_share end)');
  execute d;
  d := pg_get_functiondef('public._compute_order(jsonb)'::regprocedure);
  d := replace(d, 'cb.display, bp.grams, cb.coating_share, xc.color',
                  'cb.display, bp.grams, (case when xc.slug = ''original'' then 0 else cb.coating_share end) as coating_share, xc.color');
  execute d;
end $$;
