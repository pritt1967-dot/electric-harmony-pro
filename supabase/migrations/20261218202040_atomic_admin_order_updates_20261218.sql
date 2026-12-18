-- Atomic admin order updates: persist the order change and its audit event together.
create or replace function public.admin_update_order_status(p_order_id uuid, p_status text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_order public.orders%rowtype; v_event public.order_events%rowtype; v_from text;
v_allowed text[] := array['new','approved','awaiting_payment','paid','in_progress','done','cancelled'];
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'admin') then raise exception 'Недостаточно прав для изменения заказа' using errcode='42501'; end if;
 if not (p_status=any(v_allowed)) then raise exception 'Недопустимый статус заказа'; end if;
 select * into v_order from public.orders where id=p_order_id for update;
 if not found then raise exception 'Заказ не найден'; end if;
 v_from:=v_order.status;
 if v_from=p_status then return jsonb_build_object('order',to_jsonb(v_order),'event',null); end if;
 update public.orders set status=p_status,updated_at=now() where id=p_order_id returning * into v_order;
 insert into public.order_events(order_id,estimate_id,kind,message,from_status,to_status,actor,meta)
 values(v_order.id,v_order.estimate_id,'status','Статус заказа изменён: '||v_from||' → '||p_status,v_from,p_status,'admin','{}'::jsonb)
 returning * into v_event;
 return jsonb_build_object('order',to_jsonb(v_order),'event',to_jsonb(v_event));
end $$;

create or replace function public.admin_record_order_payment(p_order_id uuid,p_paid_amount numeric)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_order public.orders%rowtype; v_event public.order_events%rowtype;
v_amount numeric(12,2); v_payment_status text; v_from text;
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'admin') then raise exception 'Недостаточно прав для изменения оплаты' using errcode='42501'; end if;
 if p_paid_amount is null or p_paid_amount<0 then raise exception 'Сумма оплаты должна быть неотрицательной'; end if;
 v_amount:=round(p_paid_amount,2);
 select * into v_order from public.orders where id=p_order_id for update;
 if not found then raise exception 'Заказ не найден'; end if;
 if v_amount>v_order.total then raise exception 'Оплата не может превышать сумму заказа'; end if;
 v_from:=v_order.payment_status;
 v_payment_status:=case when v_amount=0 then 'unpaid' when v_amount>=v_order.total then 'paid' else 'partial' end;
 if v_order.paid_amount=v_amount and v_from=v_payment_status then return jsonb_build_object('order',to_jsonb(v_order),'event',null); end if;
 update public.orders set paid_amount=v_amount,payment_status=v_payment_status,updated_at=now() where id=p_order_id returning * into v_order;
 insert into public.order_events(order_id,estimate_id,kind,message,from_status,to_status,actor,meta)
 values(v_order.id,v_order.estimate_id,'payment','Оплата обновлена: '||v_amount::text||' ₽ из '||v_order.total::text||' ₽ — '||v_payment_status,coalesce(v_from,''),v_payment_status,'admin',jsonb_build_object('paid_amount',v_amount,'total',v_order.total))
 returning * into v_event;
 return jsonb_build_object('order',to_jsonb(v_order),'event',to_jsonb(v_event));
end $$;

revoke all on function public.admin_update_order_status(uuid,text) from public,anon;
revoke all on function public.admin_record_order_payment(uuid,numeric) from public,anon;
grant execute on function public.admin_update_order_status(uuid,text) to authenticated,service_role,postgres;
grant execute on function public.admin_record_order_payment(uuid,numeric) to authenticated,service_role,postgres;
