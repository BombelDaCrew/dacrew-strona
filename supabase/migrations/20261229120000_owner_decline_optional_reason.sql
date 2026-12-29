-- Owner reject already exists as op=decline / phase=declined.
-- Staff may reject without a reason. Accept and other staff decisions still need a note of at least 6 characters.
-- The admin view adds rejection date and who rejected, from the existing trail.
-- Owner-only restoreBid returns a declined application to pending when the campaign is still open.
-- Company and creator accounts cannot decline or restore.

CREATE OR REPLACE FUNCTION dc_portal.campaign_base270(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 u uuid:=dc_portal.identity(); cmd text:=p->>'op'; k uuid:=nullif(p->>'id','')::uuid;
 memo text:=btrim(coalesce(p->>'note','')); today date:=(now() at time zone 'Europe/Warsaw')::date;
 b dc_portal.brand270; o dc_portal.offer270; a dc_portal.bid270;
 tid text; nickname text; staff jsonb; boss boolean:=false; editor boolean:=false; inspect boolean:=false;
 active boolean; tax text:=p->>'nip'; result jsonb; start_d date; end_d date; seat_count int;
begin
 if u is null or dc_portal.factor_needed(u) or cmd is null or length(p::text)>5000 or length(memo)>600 then raise exception 'DENIED'; end if;
 select l.id is not null into active from dc_portal.members m left join dc_access.licenses l on l.account=m.subject
 where m.uid=u and (l.id is null or (not l.blocked and (l.expires is null or l.expires>now())));
 if not found then raise exception 'DENIED';end if;
 select x.external_id,coalesce(d.nick,'Twitch #'||x.external_id) into tid,nickname
 from dc_portal.bindings x left join dc.people d on d.id=x.external_id where x.uid=u and x.platform='twitch' and active;
 if cmd='slot' then
  select jsonb_build_object('caption',o1.caption,'company',b1.company,'seconds',o1.seconds,'spacing',o1.spacing,'channel',tid) into result
  from dc_portal.bid270 a1 join dc_portal.offer270 o1 on o1.id=a1.offer join dc_portal.brand270 b1 on b1.id=o1.brand
  where a1.id=k and a1.uid=u and a1.channel=tid and a1.phase='accepted' and o1.phase='open' and b1.phase='verified'
  and today between o1.starts and o1.ends and o1.kind='Overlay';
  if result is null then raise exception 'DENIED';end if;
  return result;
 end if;
 if active then
  staff:=dc_portal.center262('{"op":"mine"}');
  boss:=staff->>'owner'='true' and staff->>'mfa'='true';
  editor:=boss or (staff->>'mfa'='true' and staff->'rights' ? 'marketing' and staff->'rights' ? 'marketing.write');
 end if;
 inspect:=editor and coalesce(p->>'admin'='true',false);
 if cmd<>'view' then
  perform pg_advisory_xact_lock(hashtext('campaign/'||u::text));
  if (select count(*) from dc_portal.trail270 where actor=u and stamp>now()-interval '1 minute')>=30 then raise exception 'RATE';end if;
 end if;
 if cmd in ('brand','offer') and ((p->>'company') ~ '[[:cntrl:]]' or (p->>'caption') ~ '[[:cntrl:]]') then raise exception 'INVALID';end if;
 if cmd='brand' then
  if coalesce(tax,'') !~ '^[0-9]{10}$' or tax='0000000000' or
    (select sum(substr(tax,i,1)::int*w)%11 from unnest(array[6,5,7,2,3,4,5,6,7]) with ordinality t(w,i0) cross join lateral (select i0::int i) s)<>right(tax,1)::int
    or length(btrim(coalesce(p->>'company',''))) not between 2 and 80
    or length(btrim(coalesce(p->>'focus',''))) not between 3 and 320
    or length(p->>'domain')>140 or lower(coalesce(p->>'domain','')) !~ '^([a-z0-9][a-z0-9-]{0,62}[.])+[a-z]{2,24}$'
   then raise exception 'INVALID';end if;
  insert into dc_portal.brand270(uid,company,nip,domain,focus) values(u,btrim(p->>'company'),tax,lower(p->>'domain'),btrim(p->>'focus'))
   on conflict(uid) do update set company=excluded.company,nip=excluded.nip,domain=excluded.domain,focus=excluded.focus,phase='review',feedback='',updated=now()
   where dc_portal.brand270.phase='rejected' returning id into k;
  if not found then raise exception 'DENIED';end if;
 elsif cmd in ('verify','rejectBrand','suspend','restore') then
  select * into b from dc_portal.brand270 where id=k for update;
  if not found or not boss or b.uid=u or length(memo)<6 or not ((b.phase='review' and cmd in ('verify','rejectBrand')) or
    (b.phase='verified' and cmd='suspend') or (b.phase='suspended' and cmd='restore')) then raise exception 'DENIED';end if;
  update dc_portal.brand270 set phase=case cmd when 'rejectBrand' then 'rejected' when 'suspend' then 'suspended' else 'verified' end,feedback=memo,updated=now() where id=k;
 elsif cmd='offer' then
  select * into b from dc_portal.brand270 where uid=u and phase='verified' for share;
  if not found or (select count(*) from dc_portal.offer270 where brand=b.id and phase in ('open','review','paused') and ends>=today)>=25 then raise exception 'DENIED'; end if;
  start_d:=(p->>'starts')::date;end_d:=(p->>'ends')::date;
  if start_d is null or end_d is null or not isfinite(start_d) or not isfinite(end_d) or start_d<today or end_d<start_d or end_d>today+366
   or length(btrim(coalesce(p->>'title',''))) not between 4 and 84 or length(btrim(coalesce(p->>'brief',''))) not between 20 and 1200
   or length(btrim(coalesce(p->>'category',''))) not between 2 and 60 or coalesce(p->>'kind','') not in ('Overlay','Produkt','Lokowanie','Ambasador')
   or length(coalesce(p->>'caption',''))>62 or (p->>'kind'='Overlay' and length(btrim(coalesce(p->>'caption','')))<3)
   or (p->>'kind'<>'Produkt' and (p->>'amount')::int<1) then raise exception 'INVALID';end if;
  if exists(select from dc_portal.offer270 where brand=b.id and title=btrim(p->>'title') and starts=start_d and phase in ('open','review','paused'))
    then raise exception 'INVALID';end if;
  insert into dc_portal.offer270(brand,title,brief,category,kind,amount,seats,starts,ends,caption,seconds,spacing)
  values(b.id,btrim(p->>'title'),btrim(p->>'brief'),btrim(p->>'category'),p->>'kind',(p->>'amount')::int,(p->>'seats')::int,start_d,end_d,btrim(coalesce(p->>'caption','')),(p->>'seconds')::int,(p->>'spacing')::int) returning id into k;
 elsif cmd in ('publish','rejectOffer','pause','resume','close','apply','report') then
  select * into o from dc_portal.offer270 where id=k for update;
  if not found then raise exception 'DENIED';end if;
  select * into b from dc_portal.brand270 where id=o.brand for share;
  if cmd in ('apply','report') then
   if tid is null or b.uid=u or o.phase<>'open' or o.ends<today or b.phase<>'verified' or length(memo)<10 then raise exception 'DENIED';end if;
   if cmd='apply' then
    if (select count(*) from dc_portal.bid270 where offer=k and phase in ('accepted','proof','done','settled'))>=o.seats then raise exception 'FULL';end if;
    insert into dc_portal.bid270(offer,uid,channel,nick,pitch) values(k,u,tid,nickname,memo) returning id into k;
   end if;
  else
   if length(memo)<6 or not (editor and b.uid<>u) or exists(select from dc_portal.bid270 where offer=k and uid=u)
   or not ((cmd='publish' and o.phase='review' and o.ends>=today and b.phase='verified') or (cmd='rejectOffer' and o.phase='review')
     or (cmd='pause' and o.phase='open') or (cmd='resume' and o.phase='paused' and b.phase='verified' and o.ends>=today)
     or (cmd='close' and o.phase in ('open','paused') and not exists(select from dc_portal.bid270 where offer=k and phase in ('accepted','proof'))))
    then raise exception 'DENIED';end if;
   update dc_portal.offer270 set phase=case cmd when 'pause' then 'paused' when 'close' then 'closed' when 'rejectOffer' then 'rejected' else 'open' end,feedback=memo where id=k;
  end if;
 elsif cmd in ('withdraw','shortlist','accept','decline','restoreBid','proof','revise','complete','settle') then
  select f.* into o from dc_portal.offer270 f join dc_portal.bid270 j on j.offer=f.id where j.id=k for update of f;
  if not found then raise exception 'DENIED';end if;
  select * into a from dc_portal.bid270 where id=k for update;
  select * into b from dc_portal.brand270 where id=o.brand for share;
  select count(*) into seat_count from dc_portal.bid270 where offer=o.id and phase in ('accepted','proof','done','settled');
  if cmd='withdraw' and u=a.uid and a.phase in ('pending','shortlisted','accepted') then a.phase:='withdrawn';
  elsif cmd='shortlist' and u=b.uid and b.phase='verified' and a.phase='pending' and o.phase='open' and o.ends>=today then a.phase:='shortlisted';
  elsif cmd='proof' and u=a.uid and tid=a.channel and a.phase='accepted' and today>=o.starts and o.phase='open' and b.phase='verified'
    and memo ~ '^https://(www[.])?twitch[.]tv/([a-zA-Z0-9_]+/clip/[a-zA-Z0-9_-]+|videos/[0-9]+)([?]t=[0-9hms]+)?$|^https://clips[.]twitch[.]tv/[a-zA-Z0-9_-]+$'
    then a.phase:='proof';a.proof:=memo;
  elsif cmd='restoreBid' and boss and a.phase='declined' and o.phase='open' and o.ends>=today and b.phase='verified' then
    a.phase:='pending'; a.feedback:='';
  elsif editor and u<>a.uid and u<>b.uid and (cmd='decline' or length(memo)>=6) then
   if cmd='accept' and o.phase='open' and o.ends>=today and b.phase='verified' and a.phase in ('pending','shortlisted') and seat_count<o.seats
      and exists(select from dc_portal.bindings x join dc_portal.members m on x.uid=m.uid join dc_access.licenses l on l.account=m.subject
        where x.uid=a.uid and x.platform='twitch' and x.external_id=a.channel and not l.blocked and (l.expires is null or l.expires>now())) then a.phase:='accepted';
   elsif cmd='decline' and a.phase in ('pending','shortlisted') then a.phase:='declined';
   elsif cmd='revise' and a.phase='proof' then a.phase:='accepted';
   elsif cmd='complete' and a.phase='proof' and b.phase='verified' then a.phase:='done';
   elsif cmd='settle' and boss and a.phase='done' then a.phase:='settled';
   else raise exception 'DENIED';end if;
   a.feedback:=memo;
  else raise exception 'DENIED';end if;
  update dc_portal.bid270 set phase=a.phase,proof=a.proof,feedback=a.feedback where id=k;
 elsif cmd<>'view' then raise exception 'INVALID';end if;
 if cmd<>'view' then
  insert into dc_portal.trail270(actor,item,action,note) values(u,k,cmd,memo);
  return jsonb_build_object('ok',true,'id',k);
 end if;
 return jsonb_build_object('admin',editor,'owner',boss,'today',today,'creator',tid is not null,
 'brands',(select jsonb_agg(q) from (select id,company,nip,domain,focus,phase,feedback,updated,uid=u as mine from dc_portal.brand270 where uid=u or inspect order by updated desc) q),
 'offers',(select jsonb_agg(q) from (
   select f.id,f.brand,f.title,f.brief,f.category,f.kind,f.amount,f.seats,f.starts,f.ends,f.caption,f.seconds,f.spacing,f.phase,f.created,
    case when inspect or g.uid=u then f.feedback else '' end as feedback,g.company,g.uid=u as mine,g.phase='verified' as enabled,
   (select count(*) from dc_portal.bid270 j where j.offer=f.id and j.phase in ('accepted','proof','done','settled')) as filled
   from dc_portal.offer270 f join dc_portal.brand270 g on g.id=f.brand
   where inspect or g.uid=u or exists(select from dc_portal.bid270 j where j.offer=f.id and j.uid=u)
    or (tid is not null and f.phase='open' and f.ends>=today and g.phase='verified')
   order by f.created desc) q),
 'bids',(select jsonb_agg(q) from (select j.id,j.offer,j.nick,j.pitch,j.phase,j.proof,j.feedback,j.created,j.uid=u as mine,
    case when j.phase='declined' then (select t.stamp from dc_portal.trail270 t where t.item=j.id and t.action='decline' order by t.id desc limit 1) end as declined_at,
    case when inspect and j.phase='declined' then coalesce(
      (select d.nick from dc_portal.trail270 t join dc_portal.bindings x on x.uid=t.actor and x.platform='twitch' join dc.people d on d.id=x.external_id where t.item=j.id and t.action='decline' order by t.id desc limit 1),
      (select u2.email from dc_portal.trail270 t join auth.users u2 on u2.id=t.actor where t.item=j.id and t.action='decline' order by t.id desc limit 1),
      'DaCrew') end as declined_by
   from dc_portal.bid270 j join dc_portal.offer270 f on f.id=j.offer join dc_portal.brand270 g on g.id=f.brand
   where inspect or j.uid=u or (g.uid=u and g.phase='verified' and j.phase<>'withdrawn') order by j.created desc) q),
 'log',(select jsonb_agg(q) from (select item,action,stamp,note,actor from dc_portal.trail270 where inspect order by id desc limit 120) q));
end $function$

