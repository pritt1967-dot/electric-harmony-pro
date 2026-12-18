-- Reproducible customer directory and public estimate lifecycle.
-- The production data backup is intentionally kept out of migrations.
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  public_token uuid not null default gen_random_uuid(),
  name text not null default '',
  phone_norm text not null default '',
  email_norm text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customers enable row level security;
drop policy if exists "Admins manage customers" on public.customers;
create policy "Admins manage customers" on public.customers
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create unique index if not exists customers_public_token_key on public.customers(public_token);
create unique index if not exists customers_phone_norm_key on public.customers(phone_norm) where phone_norm <> '';
create unique index if not exists customers_email_norm_key on public.customers(email_norm) where email_norm <> '';

alter table public.estimates add column if not exists customer_id uuid;
alter table public.orders add column if not exists customer_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='estimates_customer_id_fkey' and conrelid='public.estimates'::regclass) then
    alter table public.estimates add constraint estimates_customer_id_fkey foreign key (customer_id) references public.customers(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname='orders_customer_id_fkey' and conrelid='public.orders'::regclass) then
    alter table public.orders add constraint orders_customer_id_fkey foreign key (customer_id) references public.customers(id) on delete set null;
  end if;
end $$;

create index if not exists estimates_customer_id_idx on public.estimates(customer_id);
create index if not exists orders_customer_id_idx on public.orders(customer_id);

create or replace function public.normalize_phone(p text)
returns text language sql immutable set search_path=public as $$
  select case when length(d)=11 and left(d,1) in ('7','8') then '7'||substr(d,2)
              when length(d)=10 then '7'||d else d end
  from (select regexp_replace(coalesce(p,''),'\\D','','g') d) s
$$;

create or replace function public.resolve_customer(p_name text, p_phone text, p_email text, p_address text)
returns uuid language plpgsql security definer set search_path=public as $$
declare
  v_phone text := public.normalize_phone(p_phone);
  v_email text := lower(trim(coalesce(p_email,'')));
  v_name text := trim(coalesce(p_name,''));
  v_id uuid;
begin
  if v_phone <> '' then
    select id into v_id from public.customers where phone_norm=v_phone;
  elsif v_email <> '' then
    select id into v_id from public.customers where email_norm=v_email and phone_norm='';
  elsif v_name <> '' then
    select e.customer_id into v_id from public.estimates e
     where e.customer_id is not null and coalesce(e.phone,'')='' and coalesce(e.email,'')=''
       and lower(trim(e.customer_name))=lower(v_name)
       and lower(trim(e.address))=lower(trim(coalesce(p_address,''))) limit 1;
  else
    return null;
  end if;
  if v_id is null then
    insert into public.customers(name,phone_norm,email_norm)
    values (v_name,v_phone,case when v_phone='' then v_email else '' end)
    on conflict do nothing returning id into v_id;
    if v_id is null then
      select id into v_id from public.customers
       where (v_phone<>'' and phone_norm=v_phone)
          or (v_phone='' and email_norm=v_email and phone_norm='');
    end if;
  end if;
  return v_id;
end $$;
revoke all on function public.resolve_customer(text,text,text,text) from public, anon, authenticated;
grant execute on function public.resolve_customer(text,text,text,text) to service_role, postgres;

create or replace function public.estimate_assign_customer()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.customer_id is null then
    new.customer_id := public.resolve_customer(new.customer_name,new.phone,new.email,new.address);
  end if;
  return new;
end $$;

create or replace function public.order_assign_customer()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.customer_id is null and new.estimate_id is not null then
    select customer_id into new.customer_id from public.estimates where id=new.estimate_id;
  end if;
  if new.customer_id is null then
    new.customer_id := public.resolve_customer(new.customer_name,new.phone,new.email,new.address);
  end if;
  return new;
end $$;

drop trigger if exists estimates_assign_customer on public.estimates;
create trigger estimates_assign_customer before insert or update on public.estimates
for each row execute function public.estimate_assign_customer();
drop trigger if exists orders_assign_customer on public.orders;
create trigger orders_assign_customer before insert or update on public.orders
for each row execute function public.order_assign_customer();

create or replace function public.public_customer_by_token(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare c record;
begin
  select * into c from public.customers where public_token=p_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'name',c.name,
    'estimates',coalesce((
      select jsonb_agg(jsonb_build_object(
        'token',e.public_token,'number',e.number,'doc_date',e.doc_date,
        'object_name',e.object_name,'address',e.address,'total',e.total,
        'status',e.status,'version',e.version,'approved_at',e.approved_at,
        'order',(select jsonb_build_object('number',o.number,'status',o.status,
          'payment_status',o.payment_status,'paid_amount',o.paid_amount)
          from public.orders o where o.estimate_id=e.id limit 1)
      ) order by e.created_at desc)
      from public.estimates e where e.customer_id=c.id
    ),'[]'::jsonb)
  );
end $$;

create or replace function public.estimate_customer_token(p_estimate_token uuid)
returns uuid language sql stable security definer set search_path=public as $$
  select c.public_token from public.estimates e
  join public.customers c on c.id=e.customer_id
  where e.public_token=p_estimate_token
$$;
revoke all on function public.estimate_customer_token(uuid) from public, anon, authenticated;
grant execute on function public.estimate_customer_token(uuid) to service_role, postgres;

create or replace function public.public_estimate_by_token(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare e record; o record; v_public_estimate jsonb;
begin
  select * into e from public.estimates where public_token=p_token;
  if not found then return null; end if;
  select * into o from public.orders where estimate_id=e.id limit 1;
  v_public_estimate := to_jsonb(e) - array[
    'approved_ip','approved_session','phone','email','customer_id','id'
  ]::text[];
  return jsonb_build_object(
    'estimate',v_public_estimate,
    'order',case when o.id is null then null else jsonb_build_object(
      'number',coalesce(o.number,''),'status',coalesce(o.status,'new'),
      'payment_status',coalesce(o.payment_status,'unpaid'),
      'paid_amount',coalesce(o.paid_amount,0)
    ) end
  );
end $$;

create or replace function public.approve_public_estimate(
  p_token uuid,p_name text default '',p_session text default '',p_ip text default ''
) returns jsonb language plpgsql security definer set search_path=public as $$
declare e record; o record; v_snapshot jsonb; v_at timestamptz:=now(); v_num text; v_seq int;
begin
  select * into e from public.estimates where public_token=p_token for update;
  if not found then raise exception 'Смета не найдена'; end if;
  if e.approved_at is not null then return public.public_estimate_by_token(p_token); end if;
  if coalesce(e.status,'draft') not in ('draft','sent') then raise exception 'Смета недоступна для согласования'; end if;
  v_snapshot:=jsonb_build_object(
    'items',e.items,'total',e.total,'discount_type',e.discount_type,
    'discount_value',e.discount_value,'version',coalesce(e.version,1),
    'approved_by_name',coalesce(p_name,''),'frozen_at',v_at
  );
  update public.estimates set status='approved',approved_at=v_at,
    approved_by_name=coalesce(p_name,''),approved_ip=coalesce(p_ip,''),
    approved_session=coalesce(p_session,''),approved_snapshot=v_snapshot
  where id=e.id;
  select coalesce(max((regexp_match(number,'ORD-[0-9]{4}-([0-9]+)'))[1]::int),0)+1
    into v_seq from public.orders where number like 'ORD-'||to_char(v_at,'YYYY')||'-%';
  v_num:='ORD-'||to_char(v_at,'YYYY')||'-'||lpad(v_seq::text,5,'0');
  insert into public.orders(
    number,estimate_id,estimate_number,customer_id,customer_name,address,object_name,
    phone,email,items,total,approved_at,estimate_version,approved_snapshot,status,payment_status
  ) values (
    v_num,e.id,e.number,e.customer_id,e.customer_name,e.address,coalesce(e.object_name,''),
    e.phone,e.email,e.items,e.total,v_at,coalesce(e.version,1),v_snapshot,'approved','unpaid'
  ) returning * into o;
  insert into public.order_events(order_id,estimate_id,kind,message,to_status,actor,meta)
  values
    (o.id,e.id,'approved',
      'Заказчик согласовал смету № '||e.number||' (версия '||coalesce(e.version,1)||')'||
      case when coalesce(p_name,'')<>'' then ', имя: '||p_name else '' end,
      'approved','customer',jsonb_build_object('ip',coalesce(p_ip,''),'session',coalesce(p_session,''),'total',e.total)),
    (o.id,e.id,'order_created','Создан заказ № '||v_num||' на основании согласованной сметы',
      'approved','system','{}'::jsonb);
  return public.public_estimate_by_token(p_token);
end $$;

create or replace function public.request_public_order_payment(p_token uuid,p_kind text default 'full')
returns jsonb language plpgsql security definer set search_path=public as $$
declare e record; o record; v_amount numeric; v_percent numeric;
begin
  if p_kind not in ('full','prepay','rest') then raise exception 'Некорректный тип оплаты'; end if;
  select * into e from public.estimates where public_token=p_token;
  if not found or e.approved_at is null then raise exception 'Смета не согласована'; end if;
  select * into o from public.orders where estimate_id=e.id for update;
  if o.id is null then raise exception 'Заказ не найден'; end if;
  v_percent:=coalesce(nullif(o.prepayment_percent,0),30);
  v_amount:=case p_kind
    when 'prepay' then round(o.total*v_percent/100,2)
    when 'rest' then greatest(o.total-coalesce(o.paid_amount,0),0)
    else greatest(o.total-coalesce(o.paid_amount,0),0) end;
  if v_amount<=0 then raise exception 'Задолженность отсутствует'; end if;
  update public.orders set payment_status='awaiting',status='awaiting_payment' where id=o.id;
  insert into public.order_events(order_id,estimate_id,kind,message,from_status,to_status,actor,meta)
  values(o.id,e.id,'payment_requested',
    'Заказчик запросил оплату на сумму '||v_amount::text||' ₽',
    coalesce(o.status,''),'awaiting_payment','customer',
    jsonb_build_object('amount',v_amount,'kind',p_kind));
  return jsonb_build_object('ok',true,'amount',v_amount,'order_number',o.number);
end $$;

revoke all on function public.public_estimate_by_token(uuid) from public;
revoke all on function public.approve_public_estimate(uuid,text,text,text) from public;
revoke all on function public.request_public_order_payment(uuid,text) from public;
revoke all on function public.public_customer_by_token(uuid) from public;
grant execute on function public.public_estimate_by_token(uuid) to anon,authenticated,service_role,postgres;
grant execute on function public.approve_public_estimate(uuid,text,text,text) to anon,authenticated,service_role,postgres;
grant execute on function public.request_public_order_payment(uuid,text) to anon,authenticated,service_role,postgres;
grant execute on function public.public_customer_by_token(uuid) to anon,authenticated,service_role,postgres;
