-- Macadamia and pistachio leave the menu (switched off, not deleted: past orders keep their names).
update public.custom_bases cb set is_active = false
from public.bases b where b.id = cb.base_id and b.slug = 'macadamia';

update public.custom_coatings cc set is_active = false
from public.coatings c where c.id = cc.coating_id and c.slug = 'pistachio';
