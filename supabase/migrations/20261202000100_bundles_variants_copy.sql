-- Bundles read their contents from the new variants (labels from option values, price from the variant),
-- and the home copy talks about pouches instead of grams.
create or replace function public.store_bundles()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x.sort), '[]'::jsonb)
  from (
    select
      bu.id, bu.slug, bu.name_en, bu.name_ar, bu.description_en, bu.description_ar, bu.price, bu.sort,
      coalesce((
        select jsonb_agg(jsonb_build_object('path', i.path, 'alt_en', i.alt_en, 'alt_ar', i.alt_ar) order by i.sort)
        from public.bundle_images i where i.bundle_id = bu.id
      ), '[]'::jsonb) as images,
      (
        select jsonb_agg(jsonb_build_object(
          'product_slug', p.slug, 'name_en', p.name_en, 'name_ar', p.name_ar,
          'color', coalesce(p.color::text, '#5b4659'),
          'label_en', vl.label_en, 'label_ar', vl.label_ar,
          'qty', bi.qty
        ) order by bi.id)
        from public.bundle_items bi
        join public.variants v on v.id = bi.variant_id
        join public.products p on p.id = v.product_id
        left join lateral public._variant_line(v.id) vl on true
        where bi.bundle_id = bu.id
      ) as items,
      (
        select sum(v.price * bi.qty)
        from public.bundle_items bi
        join public.variants v on v.id = bi.variant_id
        where bi.bundle_id = bu.id
      ) as separate_price,
      not exists (
        select 1
        from public.bundle_items bi
        join public.variants v on v.id = bi.variant_id
        join public.products p on p.id = v.product_id
        where bi.bundle_id = bu.id
          and (p.status <> 'active' or not v.is_active or v.price is null or v.option_value_id is not null)
      ) as available
    from public.bundles bu
    where bu.status = 'active'
      and exists (select 1 from public.bundle_items bi where bi.bundle_id = bu.id)
  ) x;
$$;

update public.content_blocks
set data = data || jsonb_build_object('text_en', 'Then a flavor and how many pouches.', 'text_ar', 'وبعدين الطعم وعدد الأكياس.')
where key = 'home.bestsellers';

update public.content_blocks
set data = jsonb_set(data, '{points,1}', (data #> '{points,1}') || jsonb_build_object(
  'title_en', 'Your pack', 'title_ar', 'على قد احتياجك',
  'text_en', 'One pouch, three or six: for you, to share, or as a gift.', 'text_ar', 'كيس واحد أو 3 أو 6: ليك، للمشاركة، أو هدية.'))
where key = 'home.why';
