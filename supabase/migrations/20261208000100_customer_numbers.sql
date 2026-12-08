-- Customers get a running code (000001, 000002, …); the padding is only how the admin shows it.
-- A counter row, not a sequence: a repeat customer (insert ... on conflict) or a failed order must not burn a number,
-- and a deleted customer's number is never handed out again.

alter table public.customers add column number bigint unique;

create table public.customer_counter (
  id int primary key default 1 check (id = 1),
  last bigint not null default 0
);
alter table public.customer_counter enable row level security; -- no policies: only the trigger below touches it

with ranked as (select id, row_number() over (order by created_at, id) as n from public.customers)
update public.customers c set number = r.n from ranked r where r.id = c.id;

insert into public.customer_counter (id, last) select 1, coalesce(max(number), 0) from public.customers;

-- AFTER insert: fires only for rows really inserted, not for the ON CONFLICT update path.
create function public.assign_customer_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n bigint;
begin
  update public.customer_counter set last = last + 1 where id = 1 returning last into n;
  update public.customers set number = n where id = new.id;
  return null;
end;
$$;
revoke execute on function public.assign_customer_number() from public, anon, authenticated;

create trigger customers_assign_number
after insert on public.customers
for each row execute function public.assign_customer_number();
