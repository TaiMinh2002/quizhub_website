create table private.flashcards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  deck text not null check (char_length(deck) between 1 and 60),
  front text not null check (char_length(front) between 1 and 500),
  back text not null check (char_length(back) between 1 and 2000),
  revision integer not null default 1,
  due_at timestamptz not null default clock_timestamp(),
  interval_days integer not null default 0 check (interval_days between 0 and 365),
  request_id uuid,
  last_rating smallint check (last_rating between 0 and 3),
  unique(owner_id,request_id)
);
create index flashcards_due on private.flashcards(owner_id,due_at,id);
alter table private.flashcards enable row level security;
revoke all on private.flashcards from public,anon,authenticated;

create function private.flashcard_payload(p_card private.flashcards)
returns jsonb language sql immutable set search_path='' as $$
  select to_jsonb(p_card)-array['owner_id','request_id','last_rating'];
$$;

create function public.list_flashcards(p_deck text default null,p_due_only boolean default false,p_offset integer default 0,p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_now timestamptz:=statement_timestamp();
begin
  if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50
     or p_due_only is null or char_length(p_deck)>60
  then raise exception 'VALIDATION_ERROR'; end if;
  return (with cards as materialized (
    select f from private.flashcards f where f.owner_id=v_actor and (p_deck is null or f.deck=p_deck)
  ), page as (
    select f from cards where not p_due_only or (f).due_at<=v_now
    order by (f).due_at,(f).id limit p_limit offset p_offset
  )
  select jsonb_build_object(
    'items',coalesce((select jsonb_agg(private.flashcard_payload(f) order by (f).due_at,(f).id) from page),'[]'::jsonb),
    'total',(select count(*) from cards where not p_due_only or (f).due_at<=v_now),
    'due_count',(select count(*) from cards where (f).due_at<=v_now),
    'next_due_at',(select min((f).due_at) from cards where (f).due_at>v_now),
    'decks',(select coalesce(jsonb_agg(deck order by deck),'[]'::jsonb) from (
      select distinct deck from private.flashcards where owner_id=v_actor
    ) d)
  ));
end;
$$;

create function public.save_flashcard(p_id uuid,p_revision integer,p_deck text,p_front text,p_back text,p_request_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_card private.flashcards;
begin
  p_deck:=btrim(p_deck); p_front:=btrim(p_front); p_back:=btrim(p_back);
  if nullif(p_deck,'') is null or char_length(p_deck)>60 or nullif(p_front,'') is null or char_length(p_front)>500
     or nullif(p_back,'') is null or char_length(p_back)>2000
  then raise exception 'VALIDATION_ERROR'; end if;
  if p_id is null then
    if p_request_id is null then raise exception 'VALIDATION_ERROR'; end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('flashcard:'||v_actor::text,0));
    select * into v_card from private.flashcards where owner_id=v_actor and request_id=p_request_id;
    if found then
      if (v_card.deck,v_card.front,v_card.back) is distinct from (p_deck,p_front,p_back) then raise exception 'REQUEST_ID_REUSED'; end if;
      return private.flashcard_payload(v_card);
    end if;
    if (select count(*) from private.flashcards where owner_id=v_actor)>=500 then raise exception 'QUOTA_EXCEEDED'; end if;
    insert into private.flashcards(owner_id,deck,front,back,request_id)
      values(v_actor,p_deck,p_front,p_back,p_request_id) returning * into v_card;
  else
    select * into v_card from private.flashcards where owner_id=v_actor and id=p_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if p_revision is distinct from v_card.revision then raise exception 'REVISION_CONFLICT'; end if;
    if (v_card.deck,v_card.front,v_card.back) is distinct from (p_deck,p_front,p_back) then
      update private.flashcards set deck=p_deck,front=p_front,back=p_back,revision=revision+1,last_rating=null,
        due_at=case when (front,back) is distinct from (p_front,p_back) then clock_timestamp() else due_at end,
        interval_days=case when (front,back) is distinct from (p_front,p_back) then 0 else interval_days end
        where id=p_id returning * into v_card;
    end if;
  end if;
  return private.flashcard_payload(v_card);
end;
$$;

create function public.review_flashcard(p_id uuid,p_revision integer,p_rating integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_card private.flashcards;
  v_days integer;
  v_now timestamptz:=clock_timestamp();
begin
  if p_rating is null or p_rating not between 0 and 3 then raise exception 'VALIDATION_ERROR'; end if;
  select * into v_card from private.flashcards where owner_id=v_actor and id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_rating=v_card.last_rating and p_revision=v_card.revision-1 then return private.flashcard_payload(v_card); end if;
  if p_revision is distinct from v_card.revision then raise exception 'REVISION_CONFLICT'; end if;
  if v_card.due_at>v_now then raise exception 'FLASHCARD_NOT_DUE'; end if;
  v_days:=case p_rating
    when 0 then 0
    when 1 then greatest(1,ceil(v_card.interval_days*1.2)::integer)
    when 2 then greatest(1,v_card.interval_days*2)
    when 3 then greatest(4,v_card.interval_days*3)
  end;
  v_days:=least(365,v_days);
  update private.flashcards set interval_days=v_days,last_rating=p_rating,revision=revision+1,
    due_at=v_now+(case when v_days=0 then interval '10 minutes' else make_interval(days=>v_days) end)
    where id=p_id returning * into v_card;
  return private.flashcard_payload(v_card);
end;
$$;

create function public.delete_flashcard(p_id uuid,p_revision integer)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_card private.flashcards;
begin
  select * into v_card from private.flashcards where owner_id=v_actor and id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_revision is distinct from v_card.revision then raise exception 'REVISION_CONFLICT'; end if;
  delete from private.flashcards where id=p_id;
end;
$$;

revoke all on function private.flashcard_payload(private.flashcards) from public,anon,authenticated;
revoke all on function public.list_flashcards(text,boolean,integer,integer),public.save_flashcard(uuid,integer,text,text,text,uuid),
  public.review_flashcard(uuid,integer,integer),public.delete_flashcard(uuid,integer) from public,anon,authenticated;
grant execute on function public.list_flashcards(text,boolean,integer,integer),public.save_flashcard(uuid,integer,text,text,text,uuid),
  public.review_flashcard(uuid,integer,integer),public.delete_flashcard(uuid,integer) to authenticated;
