-- Facebook-style Connect portal: wall posts on another person's profile,
-- staff moderation, profile cards, search, and people lists.
-- Existing feed tables stay: dc.wall (posts), dc.notes (comments),
-- dc.interest (reactions), dc.watches (follows), dc.pass265 (profile passport).

alter table dc.wall add column if not exists target text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'wall_target_fkey' and conrelid = 'dc.wall'::regclass
  ) then
    alter table dc.wall
      add constraint wall_target_fkey foreign key (target) references dc.people(id);
  end if;
end $$;

create index if not exists dc_wall_target on dc.wall (target, created desc) where target is not null;
create index if not exists dc_wall_author_recent on dc.wall (u, created desc);

comment on column dc.wall.target is 'When set, the post was written on this person''s profile wall.';

create or replace function dc.social_staff(person text)
returns boolean
language sql
stable
set search_path to ''
as $$
  select person = '1401374462' or exists (
    select 1
    from dc_portal.bindings b
    join dc_portal.team262 t on t.uid = b.uid and (t.until_at is null or t.until_at > now())
    join dc_portal.roles262 r on r.name = t.role
    where b.platform = 'twitch' and b.external_id = person
      and (r.rights && array['moderate','community','community.write'] or r.name in ('Moderator','Administrator'))
  );
$$;

revoke all on function dc.social_staff(text) from public, anon, authenticated;


CREATE OR REPLACE FUNCTION dc_site.community(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 me text; handle text; a text:=p->>'action'; key_id text:=p->>'id'; val text:=p->>'v'; msg text:=btrim(p->>'body');
 typ text:=p->>'kind'; choices text[]; at_time timestamptz; size_n int; clip text;
 entry dc.wall; n int; who text; proof text; claims jsonb:=current_setting('request.jwt.claims',true)::jsonb;
 filter text:=coalesce(p->>'mode','all'); term text:=lower(left(coalesce(p->>'q',''),60)); pos int:=greatest(0,least(1000,coalesce((p->>'page')::int,0)))*12;
 focus_id uuid:=nullif(p->>'focus','')::uuid; result jsonb;
begin
 select d.id,d.nick into me,handle from dc.people d join auth.identities i on i.user_id=d.account and i.provider='twitch' and i.provider_id=d.id
 where d.id=dc.connect_user273() for update of d;
 if me is null or not dc.wall_ok(me,me) or coalesce(p->>'account',me)<>me or a is null or length(p::text)>(case when a='passport' then 110000 else 6000 end) then raise exception 'DENIED';end if;
 if exists(select from dc_portal.limit266 l where l.uid in (select b.uid from dc_portal.bindings b where b.platform='twitch' and b.external_id=me union select auth.uid()) and l.ends>now() and ((l.feature='posts' and a in ('new','scoped272','editPost')) or (l.feature='comments' and a in ('reply','editNote')) or (l.feature='follows' and a='follow' and val='1'))) then raise exception 'RESTRICTED';end if;
 if a not in ('feed','watchList') then
  update dc.people set burst=case when since<now()-interval '1 minute' then 1 else burst+1 end,
   since=case when since<now()-interval '1 minute' then now() else since end where id=me returning burst into n;
  if n>100 then raise exception 'SLOW';end if;
 end if;
 if a='topic272' and val in ('0','1') and length(btrim(p->>'tag')) between 1 and 36 then
  if val='0' then delete from dc.topic272 where u=me and tag=lower(btrim(p->>'tag'));
  elsif (select count(*) from dc.topic272 where u=me)<60 then insert into dc.topic272 values(me,lower(btrim(p->>'tag'))) on conflict do nothing;
  else raise exception 'LIMIT';end if;
 elsif a='available272' and val in ('0','1') then
  update dc.people set playing272=case when val='1' then now()+interval '2 hours' end where id=me;
 elsif a='passport' then
  if p->>'wall' is distinct from me or length(p->>'games')>80 or length(p->>'about')>240 or length(p->>'site')>150
   or nullif(p->>'site','') !~ '^https://(www[.])?(youtube[.]com|twitch[.]tv|instagram[.]com|tiktok[.]com|kick[.]com)/[@A-Za-z0-9._/-]+$'
   or length(p->>'cover')>95000 or nullif(p->>'cover','') !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$' then raise exception 'INVALID';end if;
  insert into dc.pass265(u,cover,games,site,about) values(me,p->>'cover',p->>'games',p->>'site',p->>'about')
   on conflict(u) do update set cover=excluded.cover,games=excluded.games,site=excluded.site,about=excluded.about;
 elsif a='search266' then
  if length(term)<2 or not exists(select from dc.members mb where mb.u=me and mb.r=key_id)
   or exists(select from dc.rooms r join dc.members mb on r.id=mb.r where r.id=key_id and r.kind='dm' and dc.blocked(mb.u,me)) then raise exception 'DENIED';end if;
  return jsonb_build_object('me',me,'room',key_id,'matches',coalesce((select jsonb_agg(z order by z.id desc) from
    (select x.id,x.body,x.created,d.nick from dc.posts x join dc.people d on d.id=x.u where x.r=key_id and not x.removed and not dc.blocked(x.u,me)
     and (val is null or x.id<val::bigint) and position(term in lower(x.body))>0 order by x.id desc limit 25) z),'[]'));
 elsif a='privacy266' and val in ('all','friends','me') then
  insert into dc.pass265(u,visibility266) values(me,val) on conflict(u) do update set visibility266=val;
 elsif a in ('new','scoped272') then
  if p->>'original' is not null and not exists(select from dc.wall w where w.id=(p->>'original')::uuid and w.audience272='all' and dc.wall_ok(me,w.u)) then raise exception 'DENIED';end if;
  if typ is null or typ='' then typ:='post'; end if;
  if typ not in ('post','question','shot','poll','crew') then raise exception 'INVALID';end if;
  if msg is null or length(msg) not between 1 and 800 or length(coalesce(p->>'tag',''))>36 then raise exception 'INVALID';end if;
  if typ='poll' then
   choices:=array(select btrim(value) from jsonb_array_elements_text(p->'options'));
   if cardinality(choices) not between 2 and 4 or (select count(distinct lower(x)) from unnest(choices) x where length(x) between 1 and 80)<>cardinality(choices) then raise exception 'INVALID';end if;
  elsif typ='crew' then
   at_time:=(p->>'start')::timestamptz;size_n:=(p->>'slots')::int;
   if at_time is null or at_time<=now() or not isfinite(at_time) or size_n is null or size_n not between 1 and 12 then raise exception 'INVALID';end if;
  elsif typ='shot' then
   clip:=p->>'slug';if clip is null or clip!~'^[a-zA-Z0-9_-]{6,120}$' then raise exception 'INVALID';end if;
  end if;
  if p->>'wall' is not null and p->>'wall'<>me then
   if not coalesce(dc.watchable265(me,p->>'wall'),false) then raise exception 'DENIED'; end if;
  end if;
  insert into dc.wall(u,nonce,kind,body,tag,slug,starts,slots,options,audience272,original272,target) values(me,(p->>'nonce')::uuid,typ,msg,coalesce(p->>'tag',''),clip,at_time,size_n,choices,coalesce(p->>'audience','all'),(p->>'original')::uuid, case when p->>'wall' is not null and p->>'wall'<>me then p->>'wall' end) on conflict(u,nonce) do nothing;
 elsif a='follow' then
  if key_id is null or key_id=me or val is null or val not in ('0','1') then raise exception 'INVALID';end if;
  if val='1' and not coalesce(dc.watchable265(me,key_id),false) then raise exception 'WATCH_UNAVAILABLE';end if;
  if val='1' then insert into dc.watches(u,target,since266) values(me,key_id,now()) on conflict do nothing;
  else delete from dc.watches where u=me and target=key_id;end if;
 elsif a not in ('feed','watchList') then
  select * into entry from dc.wall where id=key_id::uuid for update;
  if not found or not dc.wall_ok(me,entry.u) or not dc.visibility272(me,entry.u,entry.audience272) then raise exception 'DENIED';end if;
  if a='delete' and (entry.u=me or entry.target=me or dc.social_staff(me)) then delete from dc.wall where id=entry.id;
  elsif a='pinPost' and entry.u=me then
   insert into dc.pass265(u,pin) values(me,case when val='1' then entry.id end)
   on conflict(u) do update set pin=excluded.pin;
  elsif a='heart' then
   if not exists(select from dc.notes h where h.w=entry.id and h.id=val::uuid and dc.wall_ok(me,h.u)) then raise exception 'DENIED';end if;
   if p->>'liked'='true' then insert into dc.hearts265 values(val::uuid,me) on conflict do nothing;
   else delete from dc.hearts265 where actor=me and note=val::uuid;end if;
  elsif a='reply' then
   if p->>'parent' is not null and not exists(select from dc.notes h where h.w=entry.id and h.id=(p->>'parent')::uuid and dc.wall_ok(me,h.u)) then raise exception 'DENIED';end if;
   insert into dc.notes(w,u,body,nonce,parent265) values(entry.id,me,msg,(p->>'nonce')::uuid,(p->>'parent')::uuid) on conflict(u,nonce) do nothing;
  elsif a='editPost' and entry.u=me and length(msg) between 1 and 800 then
   update dc.wall set body=msg where id=entry.id and u=me and body=p->>'prior';
   if not found then raise exception 'CHANGED';end if;
  elsif a='editNote' and length(msg) between 1 and 320 then
   update dc.notes set body=msg where w=entry.id and id=val::uuid and u=me and body=p->>'prior';
   if not found then raise exception 'CHANGED';end if;
  elsif a='erase' then
   delete from dc.notes where w=entry.id and id=val::uuid and u=me;
   if not found then raise exception 'DENIED';end if;
  elsif a='flag' then
   if (select count(*) from dc.cases where sender=me and created>now()-interval '1 hour')>=12 then raise exception 'SLOW';end if;
   if coalesce(val,'')='' then who:=entry.u;proof:=entry.body;
   else select u,body into who,proof from dc.notes where id=val::uuid and w=entry.id;end if;
   if who is null or who=me or not dc.wall_ok(me,who) then raise exception 'DENIED';end if;
   insert into dc.cases(id,sender,subject,category,details,evidence) values(gen_random_uuid(),me,who,'flag','Tablica Community · '||left(proof,800),
    jsonb_build_object('id',entry.id,'body',proof,'comment',val,'date',now(),'slug',entry.slug,'tag',entry.tag,'options',entry.options));
  elsif a in ('accept','remove') and entry.kind='crew' and entry.u=me then
   if a='accept' and (entry.starts<=now() or not dc.wall_ok(me,val) or
    (select count(*) from dc.interest t where t.w=entry.id and t.team='yes' and dc.wall_ok(me,t.u))>=entry.slots) then raise exception 'CHANGED';end if;
   update dc.interest set team=case when a='accept' then 'yes' end,changed=now() where w=entry.id and u=val and team is not null;
   if not found then raise exception 'CHANGED';end if;
  elsif a in ('react','vote','save','join') then
   insert into dc.interest(w,u) values(entry.id,me) on conflict do nothing;
   if a='vote' and entry.kind='poll' and val::int between 1 and cardinality(entry.options) then
    update dc.interest set vote=val::int where w=entry.id and u=me;
   elsif a='react' and val::int between 0 and 3 then
    update dc.interest set reaction=val::int,changed=now() where w=entry.id and u=me;
   elsif a='save' then update dc.interest set saved=(val='1') where w=entry.id and u=me;
   elsif a='join' and entry.kind='crew' and entry.u<>me and entry.starts>now() then
    if val='1' and (select count(*) from dc.interest t where t.w=entry.id and t.team='yes' and dc.wall_ok(entry.u,t.u))>=entry.slots then raise exception 'CHANGED';end if;
    update dc.interest set team=case when val='1' then coalesce(team,'wait') end,changed=now() where w=entry.id and u=me;
   else raise exception 'INVALID';end if;
  else raise exception 'DENIED';end if;
 end if;
 if a='watchList' or (a='follow' and p->>'brief'='true') then
  return jsonb_build_object('me',me,'following',coalesce((select jsonb_agg(jsonb_build_object('u',f.target)) from dc.watches f where f.u=me and dc.watchable265(me,f.target)),'[]'));
 end if;
 with picked as materialized (
  select x.*,case when x.u=p->>'wall' and x.id=(select z.pin from dc.pass265 z where z.u=x.u) then 0 else 1 end priorit,i.saved,i.reaction,i.vote,i.team,(f.u is not null) as following,case when filter in ('plan','crew') then x.starts end as ord
  from dc.wall x join dc.people d on d.id=x.u left join dc.interest i on i.w=x.id and i.u=me left join dc.watches f on f.u=me and f.target=x.u
  where dc.wall_ok(me,x.u) and dc.visibility272(me,x.u,x.audience272) and (p->>'wall' is null or x.u=p->>'wall' or x.target=p->>'wall') and (focus_id is null or x.id=focus_id) and (term='' or strpos(lower(d.nick||' '||x.tag||' '||x.body),term)>0)
  and (filter='all' or filter='mutual' and dc.friends(me,x.u)
    or filter='topics' and exists(select from dc.topic272 f where f.u=me and f.tag=lower(btrim(x.tag)))
    or filter='group272' and term=lower(btrim(x.tag)) and term<>'' or filter='friends' and f.u is not null or filter='mine' and x.u=me or filter='saved' and i.saved
    or filter='plan' and x.starts>now() and (x.u=me or i.team is not null)
    or filter=x.kind and (x.starts is null or x.starts>now()))
  order by priorit,ord,x.created desc,x.id offset pos limit 13
 ), items as (select * from picked order by priorit,ord,created desc,id limit 12),
 people as materialized (select t.* from dc.interest t join items x on t.w=x.id where dc.wall_ok(me,t.u)),
 replies as materialized (select c.* from dc.notes c join items x on c.w=x.id where dc.wall_ok(me,c.u)),
 actions as (
  select null::uuid w,f.u,f.since266 created,'Obserwuje Cię'::text what from dc.watches f where f.target=me and f.since266>now()-interval '30 days'
  union all select x.id w,x.u,x.created,'Wzmianka' what from dc.wall x where x.u<>me and x.created>now()-interval '30 days' and '@'||lower(handle)=any(regexp_split_to_array(lower(x.body),'[^a-z0-9_@]+'))
  union all select c.w,c.u,c.created,'Odpowiedź' from dc.notes c join dc.wall x on x.id=c.w left join dc.notes parent on parent.id=c.parent265 where dc.wall_ok(me,x.u) and x.u<>me and c.u<>me and (parent.u=me or '@'||lower(handle)=any(regexp_split_to_array(lower(c.body),'[^a-z0-9_@]+')))
  union all
  select c.w,c.u,c.created,'Komentarz' as what from dc.notes c join dc.wall x on x.id=c.w where x.u=me and c.u<>me
  union all select t.w,t.u,t.changed,case when t.team is not null then 'Ekipa' else 'Reakcja' end from dc.interest t join dc.wall x on x.id=t.w
   where x.u=me and t.u<>me and (t.team is not null or t.reaction>0)
  union all select t.w,x.u,t.changed,'Przyjęto do ekipy' from dc.interest t join dc.wall x on x.id=t.w where t.u=me and t.team='yes'
 )
 select jsonb_build_object('me',me,'nick',handle,'v272',true,'staff',dc.social_staff(me),
 'topics',(select jsonb_agg(tag order by tag) from dc.topic272 where u=me),
 'playing',exists(select from dc.people where id=me and playing272>now()),
 'players',(select jsonb_agg(dc.wall_name(z.id)) from (select d.id from dc.people d where d.playing272>now() and d.presence not in ('offline','hidden') and d.id<>me and dc.wall_ok(me,d.id) order by d.playing272 desc limit 25) z),
 'discover',(select jsonb_agg(dc.wall_name(z.u)) from (select x.u,count(*) n from dc.wall x join dc.topic272 t on lower(btrim(x.tag))=t.tag and t.u=me where x.created>now()-interval '30 days' and x.audience272='all' and x.u<>me and dc.wall_ok(me,x.u) and not exists(select from dc.watches w where w.u=me and w.target=x.u) group by x.u order by n desc limit 8) z),'photo',dc.photo262(me),
  'directory',case when p->>'directory'='true' then (select jsonb_agg(dc.wall_name(z.id)||jsonb_build_object('following',exists(select from dc.watches wf where wf.u=me and wf.target=z.id))) from (select d.id from dc.people d where d.id<>me and dc.watchable265(me,d.id) and position(lower(left(coalesce(p->>'search',''),40)) in lower(d.nick))>0 order by d.nick,d.id limit 60) z) end,'more',(select count(*)>12 from picked),
  'following',coalesce((select jsonb_agg(dc.wall_name(f.target) order by f.target) from dc.watches f where f.u=me and dc.watchable265(me,f.target)),'[]'),
  'followers',(select count(*) from dc.watches f where f.target=me and dc.wall_ok(me,f.u)),
  'activity',coalesce((select jsonb_agg(dc.wall_name(z.u)||jsonb_build_object('id',z.w,'body',z.what,'created',z.created) order by z.created desc)
   from (select * from actions y where dc.wall_ok(me,y.u) and (y.w is null or exists(select from dc.wall z where z.id=y.w and dc.visibility272(me,z.u,z.audience272) and dc.wall_ok(me,z.u))) order by y.created desc limit 10) z),'[]'),
  'entries',coalesce((select jsonb_agg(dc.wall_name(x.u)||jsonb_build_object('id',x.id,'target',x.target,'audience',x.audience272,'original',(select source.id from dc.wall source where source.id=x.original272 and source.audience272='all' and dc.wall_ok(me,source.u)),'pinned',x.priorit=0,'kind',x.kind,'tag',x.tag,'body',x.body,'slug',x.slug,'start',x.starts,'slots',x.slots,
    'created',x.created,'following',x.following,'saved',x.saved,'vote',x.vote,'team',x.team,'reaction',x.reaction,'options',x.options,
    'votes',array(select (select count(*) from people t where t.w=x.id and t.vote=j) from generate_series(1,cardinality(x.options)) j),
    'counts',array(select (select count(*) from people t where t.w=x.id and t.reaction=j) from generate_series(1,3) j),
    'confirmed',(select count(*) from dc.interest t where t.w=x.id and t.team='yes' and dc.wall_ok(x.u,t.u)),
    'roster',case when x.u=me then (select jsonb_agg(dc.wall_name(t.u)||jsonb_build_object('state',t.team) order by t.changed) from people t where t.w=x.id and t.team is not null) end,
    'total',(select count(*) from replies c where c.w=x.id),
    'comments',(select jsonb_agg(dc.wall_name(z.u)||jsonb_build_object('body',z.body,'id',z.id,
      'parent',(select r.id from replies r where r.id=z.parent265 and r.w=z.w),
      'hearts',(select count(*) from dc.hearts265 h where h.note=z.id and dc.wall_ok(me,h.actor)),
      'liked',exists(select from dc.hearts265 h where h.note=z.id and h.actor=me)) order by z.created)
     from (select * from replies c where c.w=x.id order by c.created desc limit 40) z)
    ) order by x.priorit,x.ord,x.created desc,x.id) from items x),'[]')) into result;
 if p->>'wall' is not null then
  if not coalesce(dc.watchable265(me,p->>'wall'),false) then raise exception 'DENIED'; end if;
  result:=result||jsonb_build_object('wall264',jsonb_build_object(
   'followingCount',(select count(*) from dc.watches f where f.u=p->>'wall' and dc.watchable265(me,f.target)),
   'visibility',case when me=p->>'wall' then coalesce((select visibility266 from dc.pass265 where u=me),'all') end,
   'passport',(select jsonb_build_object('live',case when d.presence not in ('hidden','offline') and d.seen>now()-interval '5 minutes' and d.live is not null then d.nick end,'about',t.about,'site',t.site,'games',t.games,'cover',t.cover,
   'rank',dc.wall_name(d.id)->'rank'->>'name',
   'since',case when pilot.public_rank or d.id=me then date_trunc('month',pilot.since) end,
   'featured',case when pilot.public_rank or d.id=me then pilot.featured end,
   'xp',case when pilot.public_rank or d.id=me then dc_portal.progress264(b.uid)->'xp' end,
   'season',case when pilot.public_rank or d.id=me then (select se.title from dc_portal.seasons264 se join dc_portal.movements m on m.uid=b.uid and m.source='bonus264/season/'||se.id||'/20' order by se.since desc limit 1) end)
   from dc.people d left join dc.pass265 t on t.u=d.id left join dc_portal.bindings b on b.platform='twitch' and b.external_id=d.id left join dc_portal.pilot264 pilot on pilot.uid=b.uid where d.id=p->>'wall' and (d.id=me or coalesce(t.visibility266,'all')='all' or (t.visibility266='friends' and dc.friends(me,d.id)))),
   'watchers',(select count(*) from dc.watches f where f.target=p->>'wall' and dc.wall_ok(me,f.u)),
   'following',exists(select from dc.watches f where f.u=me and f.target=p->>'wall'),
   'honor',dc.wall_name(p->>'wall')->'honor',
   'badges',coalesce((select jsonb_agg(jsonb_build_object('title',j.title,'icon',j.icon,'color',j.color,'holders',(select count(distinct k.uid) from dc_portal.crew_orders k where k.item=j.id and k.phase='done')) order by o.stamp desc)
    from dc_portal.bindings b join dc_portal.pilot264 t on t.uid=b.uid join dc_portal.crew_orders o on o.uid=t.uid and o.id=any(t.showcase)
    join dc_portal.crew_items j on j.id=o.item where b.platform='twitch' and b.external_id=p->>'wall' and o.phase='done' and j.kind in ('badge','special')),'[]')));
 end if;
 return result;
end
$function$;

create or replace function dc_site.social(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  me text;
  a text := p->>'action';
  who text := nullif(p->>'id','');
  term text := lower(left(coalesce(p->>'q',''),60));
  result jsonb;
begin
  select d.id into me
  from dc.people d
  join auth.identities i on i.user_id = d.account and i.provider = 'twitch' and i.provider_id = d.id
  where d.id = dc.connect_user273();
  if me is null or not dc.wall_ok(me, me) or coalesce(p->>'account', me) <> me or a is null or length(p::text) > 8000 then
    raise exception 'DENIED';
  end if;

  if a = 'profile' then
    if who is null then who := me; end if;
    if not coalesce(dc.watchable265(me, who), false) then raise exception 'DENIED'; end if;
    select jsonb_build_object(
      'me', me,
      'staff', dc.social_staff(me),
      'person', dc.wall_name(who) || jsonb_build_object(
        'bio', d.bio,
        'presence', case when d.presence = 'hidden' and d.id <> me then 'offline' else d.presence end,
        'live', case when d.presence not in ('hidden','offline') and d.seen > now() - interval '5 minutes' then d.live end,
        'nick', d.nick
      ),
      'siteBio', (select s.bio from dc_site.profiles s where s.u = who),
      'passport', (
        select jsonb_build_object('about', t.about, 'site', t.site, 'games', t.games, 'cover', t.cover,
          'visibility', case when who = me then coalesce(t.visibility266, 'all') end)
        from dc.pass265 t where t.u = who
      ),
      'clips', coalesce((
        select jsonb_agg(jsonb_build_object('slug', c.slug, 'title', c.title, 'created', c.created) order by c.created desc)
        from dc_site.clips c where c.u = who and c.state = 'approved'
      ), '[]'::jsonb),
      'followers', (select count(*) from dc.watches f where f.target = who and dc.wall_ok(me, f.u)),
      'followingCount', (select count(*) from dc.watches f where f.u = who and dc.watchable265(me, f.target)),
      'following', exists(select from dc.watches f where f.u = me and f.target = who),
      'friends', coalesce((
        select jsonb_agg(dc.wall_name(x.id) order by x.nick)
        from (
          select distinct d2.id, d2.nick
          from dc.links l
          join dc.people d2 on d2.id = case when l.a = who then l.b else l.a end
          where l.kind = 'friend' and who in (l.a, l.b) and d2.id <> who and dc.wall_ok(me, d2.id)
          order by d2.nick
          limit 40
        ) x
      ), '[]'::jsonb),
      'watchers', coalesce((
        select jsonb_agg(dc.wall_name(z.u) order by z.since266 desc)
        from (
          select f.u, f.since266
          from dc.watches f
          where f.target = who and dc.wall_ok(me, f.u)
          order by f.since266 desc nulls last
          limit 40
        ) z
      ), '[]'::jsonb)
    ) into result
    from dc.people d where d.id = who;
    return result;
  elsif a = 'search' then
    if length(term) < 1 then
      return jsonb_build_object('me', me, 'people', '[]'::jsonb, 'posts', '[]'::jsonb);
    end if;
    return jsonb_build_object(
      'me', me,
      'people', coalesce((
        select jsonb_agg(dc.wall_name(z.id) || jsonb_build_object(
          'following', exists(select from dc.watches wf where wf.u = me and wf.target = z.id),
          'bio', z.bio
        ) order by z.nick)
        from (
          select d.id, d.nick, d.bio
          from dc.people d
          where dc.watchable265(me, d.id) and position(term in lower(d.nick || ' ' || coalesce(d.bio,''))) > 0
          order by d.nick, d.id
          limit 20
        ) z
      ), '[]'::jsonb),
      'posts', coalesce((
        select jsonb_agg(dc.wall_name(x.u) || jsonb_build_object('id', x.id, 'body', left(x.body, 180), 'created', x.created, 'kind', x.kind) order by x.created desc)
        from (
          select w.*
          from dc.wall w
          join dc.people d on d.id = w.u
          where dc.wall_ok(me, w.u) and dc.visibility272(me, w.u, w.audience272)
            and position(term in lower(d.nick || ' ' || w.tag || ' ' || w.body)) > 0
          order by w.created desc
          limit 20
        ) x
      ), '[]'::jsonb)
    );
  elsif a = 'people' then
    return jsonb_build_object(
      'me', me,
      'online', coalesce((
        select jsonb_agg(dc.wall_name(z.id) || jsonb_build_object('presence', z.presence, 'live', z.live) order by z.seen desc)
        from (
          select d.id, d.presence, d.live, d.seen
          from dc.people d
          where d.id <> me and d.presence not in ('hidden','offline') and d.seen > now() - interval '20 minutes'
            and dc.wall_ok(me, d.id)
          order by d.seen desc
          limit 24
        ) z
      ), '[]'::jsonb),
      'following', coalesce((
        select jsonb_agg(dc.wall_name(f.target) order by f.target)
        from dc.watches f where f.u = me and dc.watchable265(me, f.target)
      ), '[]'::jsonb)
    );
  elsif a = 'saveProfile' then
    if length(coalesce(p->>'bio','')) > 180 then raise exception 'INVALID'; end if;
    update dc.people set bio = left(btrim(coalesce(p->>'bio','')), 180) where id = me;
    if p->>'about' is not null or p->>'site' is not null or p->>'games' is not null or p->>'cover' is not null then
      if length(coalesce(p->>'games','')) > 80 or length(coalesce(p->>'about','')) > 240 or length(coalesce(p->>'site','')) > 150
        or (nullif(p->>'site','') is not null and p->>'site' !~ '^https://(www[.])?(youtube[.]com|twitch[.]tv|instagram[.]com|tiktok[.]com|kick[.]com)/[@A-Za-z0-9._/-]+$')
        or length(coalesce(p->>'cover','')) > 95000
        or (nullif(p->>'cover','') is not null and p->>'cover' !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$')
      then raise exception 'INVALID'; end if;
      insert into dc.pass265(u, cover, games, site, about)
      values (me, nullif(p->>'cover',''), nullif(p->>'games',''), nullif(p->>'site',''), nullif(p->>'about',''))
      on conflict (u) do update set
        cover = coalesce(excluded.cover, dc.pass265.cover),
        games = coalesce(excluded.games, dc.pass265.games),
        site = coalesce(excluded.site, dc.pass265.site),
        about = coalesce(excluded.about, dc.pass265.about);
    end if;
    return jsonb_build_object('ok', true, 'me', me);
  elsif a = 'moderate' then
    if not dc.social_staff(me) then raise exception 'DENIED'; end if;
    if who is null then raise exception 'INVALID'; end if;
    delete from dc.wall where id = who::uuid;
    if not found then raise exception 'DENIED'; end if;
    return jsonb_build_object('ok', true);
  else
    raise exception 'INVALID';
  end if;
end
$$;

create or replace function public.dc_social(p jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $$
begin
  if dc_portal.business271() then raise exception 'BUSINESS_ONLY'; end if;
  return dc_site.social(p);
end
$$;

revoke all on function dc_site.social(jsonb) from public, anon;
grant execute on function dc_site.social(jsonb) to authenticated, postgres;
revoke all on function public.dc_social(jsonb) from public, anon;
grant execute on function public.dc_social(jsonb) to authenticated, postgres;
