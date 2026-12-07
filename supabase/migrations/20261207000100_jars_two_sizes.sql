-- Jars instead of pouches: the second option becomes Size with two weights (70 g, 145 g) instead of Pack (1, 3, 6 pouches).
-- The "1 pouch" value becomes 70 g and "3 pouches" becomes 145 g; the 6-pack combinations are switched off (not deleted).
-- Prices are PLACEHOLDERS scaled from the old 160 g price; change them in the admin.

do $$
declare
  o record;
  v70 uuid;
  v145 uuid;
  v6 uuid;
begin
  for o in select * from public.product_options where name_en = 'Pack' loop
    select id into v70 from public.product_option_values where option_id = o.id and label_en = '1 pouch';
    select id into v145 from public.product_option_values where option_id = o.id and label_en = '3 pouches';
    select id into v6 from public.product_option_values where option_id = o.id and label_en = '6 pouches';
    if v70 is null or v145 is null then continue; end if;

    -- Both new sizes are priced from the same flavor's old single-pouch price (310 EGP when it had none).
    update public.variants v set
      price = round((case when coalesce(b.price, 0) > 0 then b.price else 310 end)
                    * (case when v.value2_id = v70 then 70 else 145 end) / 160.0 / 5) * 5,
      cost = case when b.cost is null then null
                  else round(b.cost * (case when v.value2_id = v70 then 70 else 145 end) / 160.0, 2) end,
      is_active = true
    from public.variants b
    where v.product_id = o.product_id
      and v.value2_id in (v70, v145)
      and b.product_id = v.product_id and b.value2_id = v70 and b.value1_id = v.value1_id;

    if v6 is not null then
      update public.variants set is_active = false where product_id = o.product_id and value2_id = v6;
    end if;

    update public.product_option_values set label_en = '70 g', label_ar = '70 جم', sort = 1 where id = v70;
    update public.product_option_values set label_en = '145 g', label_ar = '145 جم', sort = 2 where id = v145;
    update public.product_options set name_en = 'Size', name_ar = 'الحجم' where id = o.id;
  end loop;
end $$;

-- Wording on the home page and policies.
update public.content_blocks set data = replace(replace(replace(replace(replace(replace(replace(replace(data::text,
  'Then a flavor and how many pouches.', 'Then a flavor and a size.'),
  'وبعدين الطعم وعدد الأكياس.', 'وبعدين الطعم والحجم.'),
  'Small pouches, big choice', 'Small jars, big choice'),
  'عبوات صغيرة واختيارات كتير', 'برطمانات صغيرة واختيارات كتير'),
  'One pouch, three or six: for you, to share, or as a gift.', '70 g or 145 g: for you, to share, or as a gift.'),
  'كيس واحد أو 3 أو 6: ليك، للمشاركة، أو هدية.', '70 جم أو 145 جم: ليك، للمشاركة، أو هدية.'),
  'Ready for your first pouch?', 'Ready for your first jar?'),
  'جاهز لأول عبوة؟', 'جاهز لأول برطمان؟')::jsonb;

update public.pages set
  body_en = replace(replace(replace(body_en,
    'keep your pouches', 'keep your jars'),
    'opened pouches', 'opened jars'),
    'pack them in pouches', 'pack them in jars'),
  body_ar = replace(replace(replace(body_ar,
    'فاحفظ العبوات', 'فاحفظ البرطمانات'),
    'العبوات المفتوحة', 'البرطمانات المفتوحة'),
    'ونعبيهم في عبوات', 'ونعبيهم في برطمانات');

-- Check: sizes and placeholder prices per product.
select p.name_en, ov.label_en as size, min(v.price) as from_price, max(v.price) as to_price, count(*) as flavors
from public.variants v
join public.products p on p.id = v.product_id
join public.product_option_values ov on ov.id = v.value2_id
where v.is_active and p.status = 'active'
group by p.name_en, ov.label_en, ov.sort
order by p.name_en, ov.sort;
