-- Creator invitations listed only saved media kits with listing enabled.
-- Live kit272 is empty, so the pool returned 0 people even with empty filters.
-- Include licensed Twitch creators without a kit or metrics. A saved kit with
-- listing off stays hidden. Missing metrics stay null so empty filters keep them.

create or replace function public.dc_selection278(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
<<actor_var>>
declare
 actor uuid:=dc_portal.identity(); cmd text:=p->>'mode'; campaign uuid:=(p->>'id')::uuid;
 today date:=(now() at time zone 'Europe/Warsaw')::date;
 staff boolean; ids uuid[]; picked uuid[] := '{}'; added int; owner_ uuid; kit_ uuid; resolved uuid; result_ jsonb;
begin
 if actor is null or actor is distinct from auth.uid() or dc_portal.factor_needed(actor) or length(p::text)>5000 then raise exception 'DENIED';end if;
 if cmd in ('metrics','own') then
  if dc_portal.business271() or not exists(select from dc_portal.members m join dc_access.licenses l on l.account=m.subject
   join dc_portal.bindings t on t.uid=m.uid and t.platform='twitch' where m.uid=actor and not l.blocked and (l.expires is null or l.expires>now())) then raise exception 'DENIED';end if;
  if cmd='metrics' then
   if not (p ? 'views' and p ? 'followers') then raise exception 'INVALID';end if;
   insert into dc_portal.kit272(uid,display,bio,games,formats,price,excluded,clips,color,listing,sharing,avg_views278,followers278)
   select actor, coalesce(nullif(btrim(d.nick),''),'Twórca'), '', '', '', 0, '', '{}'::text[], 'violet', true, false, (p->>'views')::bigint, (p->>'followers')::bigint
   from dc_portal.bindings t left join dc.people d on d.id=t.external_id
   where t.uid=actor and t.platform='twitch'
   on conflict (uid) do update set avg_views278=excluded.avg_views278, followers278=excluded.followers278;
   if not found then raise exception 'INVALID';end if;
  end if;
  select jsonb_build_object('ok',true,'views',k.avg_views278,'followers',k.followers278) into result_ from dc_portal.kit272 k where k.uid=actor;
  return coalesce(result_, jsonb_build_object('ok',true,'views',null,'followers',null));
 end if;
 staff:=coalesce(dc_portal.editor271(),false);
 if not staff and not (dc_portal.business271() and exists(select from dc_portal.brand270 where uid=actor and phase='verified')) then raise exception 'DENIED';end if;
 if cmd='list' then
  select jsonb_agg(jsonb_build_object(
   'id',coalesce(k.id,m.uid),
   'display',coalesce(nullif(btrim(k.display),''),nullif(btrim(d.nick),''),'Twórca'),
   'games',coalesce(k.games,''),
   'views',k.avg_views278,'followers',k.followers278,
   'duration',s.duration,'weekly',s.weekly,'audience',s.audience,
   'invited',(select jsonb_agg(i.offer) from dc_portal.invite272 i join dc_portal.offer270 o on o.id=i.offer join dc_portal.brand270 b on b.id=o.brand where i.kit=k.id and (staff or b.uid=actor)),
   'applied',(select jsonb_agg(a.offer) from dc_portal.bid270 a join dc_portal.offer270 o on o.id=a.offer join dc_portal.brand270 b on b.id=o.brand where a.uid=m.uid and (staff or b.uid=actor) and a.phase<>'withdrawn'))
   order by coalesce(nullif(btrim(k.display),''),nullif(btrim(d.nick),''),'Twórca'), m.uid)
  into result_
  from dc_portal.members m
  join dc_access.licenses l on l.account=m.subject and not l.blocked and (l.expires is null or l.expires>now())
  join dc_portal.bindings t on t.uid=m.uid and t.platform='twitch'
  left join dc.people d on d.id=t.external_id
  left join dc_portal.kit272 k on k.uid=m.uid
  cross join lateral (select round(avg(x.secs)/60,1) duration,round(sum(x.secs)*7/(30*3600),2) weekly,
   round(sum(x.aud)/nullif(sum(x.secs),0),1) audience from
   (select day.stream,sum(day.seconds) secs,sum(day.audience) aud from dc_portal.crew_day day
   where day.uid=m.uid and day.day between today-29 and today group by day.stream) x) s
  where (k.uid is null or k.listing)
   and not exists(select from dc_portal.policy272 f where f.uid=m.uid and (f.test or f.frozen_until>now()));
  return jsonb_build_object('ok',true,'people',coalesce(result_,'[]'::jsonb));
 end if;
 if cmd is distinct from 'invite' or jsonb_typeof(p->'kits') is distinct from 'array' or jsonb_array_length(p->'kits') not between 1 and 50 then raise exception 'INVALID';end if;
 perform pg_advisory_xact_lock(hashtext('campaign/'||actor::text));
 if (select count(*) from dc_portal.trail270 tr where tr.actor=actor_var.actor and stamp>now()-interval '1 minute')>=15 then raise exception 'RATE';end if;
 select b.uid into strict owner_ from dc_portal.offer270 o join dc_portal.brand270 b on b.id=o.brand where o.id=campaign
  and (staff or b.uid=actor) and o.phase='open' and b.phase='verified' and o.ends>=today and
  (select count(*) from dc_portal.bid270 a where a.offer=o.id and a.phase in ('accepted','proof','done','settled'))<o.seats for update of o;
 select array_agg(distinct v::uuid order by v::uuid) into ids from jsonb_array_elements_text(p->'kits') v;
 foreach kit_ in array ids loop
  resolved:=null;
  select k.id into resolved from dc_portal.kit272 k where k.id=kit_ or k.uid=kit_;
  if resolved is null then
   insert into dc_portal.kit272(uid,display,bio,games,formats,price,excluded,clips,color,listing,sharing)
   select m.uid, coalesce(nullif(btrim(d.nick),''),'Twórca'), '', '', '', 0, '', '{}'::text[], 'violet', true, false
   from dc_portal.members m
   join dc_access.licenses l on l.account=m.subject and not l.blocked and (l.expires is null or l.expires>now())
   join dc_portal.bindings t on t.uid=m.uid and t.platform='twitch'
   left join dc.people d on d.id=t.external_id
   where m.uid=kit_
    and not exists(select from dc_portal.policy272 f where f.uid=m.uid and (f.test or f.frozen_until>now()))
   on conflict (uid) do nothing;
   select k.id into resolved from dc_portal.kit272 k where k.uid=kit_;
  end if;
  perform 1 from dc_portal.kit272 k where k.id=resolved and k.listing and k.uid is distinct from owner_ and
    exists(select from dc_portal.members m join dc_access.licenses l on l.account=m.subject join dc_portal.bindings t on t.uid=m.uid and t.platform='twitch' where m.uid=k.uid and not l.blocked and (l.expires is null or l.expires>now()))
    and not exists(select from dc_portal.policy272 f where f.uid=k.uid and (f.test or f.frozen_until>now()))
    and not exists(select from dc_portal.bid270 a where a.offer=campaign and a.uid=k.uid) for share;
  if not found then raise exception 'DENIED';end if;
  picked:=picked||resolved;
 end loop;
 insert into dc_portal.invite272(offer,kit) select campaign,unnest(picked) on conflict do nothing;
 get diagnostics added=row_count;
 insert into dc_portal.trail270(actor,item,action,note) values(actor,campaign,'select278','Nowe zaproszenia: '||added);
 return jsonb_build_object('ok',true,'added',added);
end $function$;
