-- A swatch color per option value (e.g. each sauce), shown as a dot on the store.
alter table public.product_option_values add column color text check (color ~ '^#[0-9a-f]{6}$');

update public.product_option_values ov set color = c.hex
from (values ('Original', '#e4c48c'), ('Milk Choco', '#7a4a2e'), ('Dark Choco', '#3a2420'),
             ('White Choco', '#f6ead2'), ('Caramel', '#dba24d'), ('Lotus', '#b5652f')) as c(label, hex)
where ov.label_en = c.label;

-- store_products(): values now carry 'color' (same function as 20261201000400 otherwise).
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
            select coalesce(jsonb_agg(jsonb_build_object('id', ov.id, 'label_en', ov.label_en, 'label_ar', ov.label_ar, 'image', ov.image_path, 'color', ov.color)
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
