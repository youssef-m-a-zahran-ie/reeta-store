-- New line-up: pecan and peanut join the nuts, caramel and lotus join the sauces.
-- Added switched on but without prices, so the store only shows them once prices are filled in
-- (store_customizer lists priced combinations only). Macadamia and pistachio are switched off separately.
-- Colors must come from the brand palette: caramel = honey, lotus = toffee (same swatch as milk).

insert into public.coatings (slug, name_en, name_ar, color, sort, is_active)
values ('caramel', 'Caramel', 'كراميل', '#c9955f', 5, true),
       ('lotus', 'Lotus', 'لوتس', '#a0673f', 6, true)
on conflict (slug) do nothing;

insert into public.custom_coatings (coating_id, visual, label_en, label_ar, sort, is_active)
select c.id, c.slug, c.name_en, c.name_ar, c.sort, true
from public.coatings c where c.slug in ('caramel', 'lotus')
on conflict (coating_id) do nothing;

insert into public.custom_bases (base_id, visual, display, coating_share, sort, is_active)
select b.id, 'pecan', 'weight', 35, 4, true from public.bases b where b.slug = 'pecan'
on conflict (base_id) do nothing;

update public.custom_bases cb set is_active = true, sort = 5
from public.bases b where b.id = cb.base_id and b.slug = 'peanut';

update public.bases set is_active = true where slug in ('pecan', 'peanut');
