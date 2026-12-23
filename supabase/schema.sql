-- CineChat schema for Supabase. Run once in Dashboard > SQL Editor.
-- Security model (from the Security & Safety Blueprint): default deny, RLS on every table,
-- private media bucket, rate limits in the database, blocks enforced server-side.

create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  role text not null default 'Film student',
  loc text not null default '' check (char_length(loc) <= 100),
  bio text not null default '' check (char_length(bio) <= 300),
  avatar_path text, verified boolean not null default false,
  is_private boolean not null default false, is_minor boolean not null default false,
  guardian_verified boolean not null default false,
  lat double precision, lng double precision,
  created_at timestamptz not null default now());

create table public.blocks(
  blocker uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker, blocked), check (blocker <> blocked));

create function public.is_blocked(other uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists(select 1 from public.blocks
    where (blocker = auth.uid() and blocked = other) or (blocker = other and blocked = auth.uid())) $$;

create table public.follows(
  follower uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  following uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'accepted' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key(follower, following), check (follower <> following));

create table public.admins(id uuid primary key references public.profiles(id) on delete cascade);
create table public.private_info(
  id uuid primary key references public.profiles(id) on delete cascade,
  birth_date date not null, guardian_email text, terms_version text,
  accepted_at timestamptz not null default now());
create table public.msg_requests(
  owner uuid not null references public.profiles(id) on delete cascade,
  other uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(), primary key(owner, other));

create function public.is_admin() returns boolean language sql security definer stable set search_path = public as $$
  select exists(select 1 from public.admins where id = auth.uid()) $$;
create function public.viewer_is_minor() returns boolean language sql security definer stable set search_path = public as $$
  select coalesce((select is_minor from public.profiles where id = auth.uid()), false) $$;
-- Can the signed-in user see this person's posts and photos? (own, public, or approved follower, and not blocked)
create function public.can_view(owner uuid) returns boolean language sql security definer stable set search_path = public as $$
  select owner = auth.uid() or (not public.is_blocked(owner) and (
    not exists(select 1 from public.profiles p where p.id = owner and p.is_private)
    or exists(select 1 from public.follows f where f.follower = auth.uid() and f.following = owner and f.status = 'accepted'))) $$;

create table public.posts(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  type text not null default 'Update' check (type in ('Casting call','Update','Review','Collab')),
  text text not null check (char_length(text) between 1 and 2000),
  image_path text, edited boolean not null default false, adults_only boolean not null default false,
  created_at timestamptz not null default now(),
  check (image_path is null or image_path like user_id::text || '/%'));

create table public.likes(
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(post_id, user_id));

create table public.comments(
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now());

create table public.portfolio(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  path text not null, caption text not null default '' check (char_length(caption) <= 200),
  created_at timestamptz not null default now(),
  check (path like user_id::text || '/%'));

create table public.calls(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  project text not null check (char_length(project) <= 120), title text not null check (char_length(title) <= 160),
  role_type text not null default 'Actor', loc text not null default '', date text default '', pay text default '',
  "desc" text not null default '' check (char_length("desc") <= 1500), adults_only boolean not null default false,
  created_at timestamptz not null default now());

create table public.applications(
  call_id uuid not null references public.calls(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  note text not null check (char_length(note) between 1 and 500),
  created_at timestamptz not null default now(), primary key(call_id, user_id));

create table public.messages(
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now(), check (sender_id <> recipient_id));

create table public.notifications(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_id uuid not null references public.profiles(id) on delete cascade,
  text text not null, read boolean not null default false,
  created_at timestamptz not null default now());

create table public.sessions(
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) <= 120), when_text text default '',
  url text default '' check (url is null or url = '' or url ~* '^https?://'),
  live boolean not null default false, created_at timestamptz not null default now());

create table public.reports(
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','profile','message','portfolio')),
  target_id text not null, reason text not null, details text default '',
  status text not null default 'open', created_at timestamptz not null default now());

-- New sign-ups get a profile automatically (no client insert, no "missing profile" state)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare bd date; minor boolean; g text;
begin
  if coalesce(new.raw_user_meta_data->>'terms','') <> 'true' then raise exception 'You must accept the Terms and Privacy Policy.'; end if;
  begin bd := (new.raw_user_meta_data->>'birth_date')::date; exception when others then bd := null; end;
  if bd is null or bd > current_date or bd < current_date - interval '110 years' then raise exception 'A valid date of birth is required.'; end if;
  minor := bd > current_date - interval '18 years';
  g := nullif(trim(new.raw_user_meta_data->>'guardian_email'), '');
  if minor and (g is null or g !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'A parent or guardian email is required for users under 18.'; end if;
  insert into public.profiles(id, name, role, loc, is_minor, is_private) values(new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''), split_part(new.email,'@',1)), 80),
    coalesce(new.raw_user_meta_data->>'role','Film student'),
    left(coalesce(new.raw_user_meta_data->>'loc',''), 100), minor, minor);
  insert into public.private_info(id, birth_date, guardian_email, terms_version)
    values(new.id, bd, case when minor then g end, new.raw_user_meta_data->>'terms_version');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Under-18 safeguards: no coordinates, forced private until a guardian is verified
create function public.enforce_profile_rules() returns trigger language plpgsql as $$
begin
  if new.is_minor then new.lat := null; new.lng := null;
    if not new.guardian_verified then new.is_private := true; end if; end if;
  return new;
end $$;
create trigger profile_rules before insert or update on public.profiles for each row execute function public.enforce_profile_rules();
-- Run daily (enable the pg_cron extension first) so users who turn 18 are treated as adults:
create function public.refresh_minors() returns void language sql security definer set search_path = public as $$
  update public.profiles p set is_minor = false from public.private_info i
  where i.id = p.id and p.is_minor and i.birth_date <= current_date - interval '18 years' $$;
-- select cron.schedule('refresh-minors', '0 2 * * *', 'select public.refresh_minors()');

-- Follow requests: following a private account creates a pending request
create function public.follow_gate() returns trigger language plpgsql security definer set search_path = public as $$
declare pr boolean; mn boolean; gv boolean;
begin
  select is_private, is_minor, guardian_verified into pr, mn, gv from public.profiles where id = new.following;
  if mn and not gv then raise exception 'This account is not available.'; end if;
  new.status := case when pr then 'pending' else 'accepted' end; return new;
end $$;
create trigger follow_gate before insert on public.follows for each row execute function public.follow_gate();

-- Messaging rules: guardian check, adult/minor contact limit, and message requests for private accounts
create function public.msg_gate() returns trigger language plpgsql security definer set search_path = public as $$
declare s record; r record; st text; n int; mnr uuid; adl uuid;
begin
  select is_private, is_minor, guardian_verified into s from public.profiles where id = new.sender_id;
  select is_private, is_minor, guardian_verified into r from public.profiles where id = new.recipient_id;
  if (s.is_minor and not s.guardian_verified) or (r.is_minor and not r.guardian_verified) then
    raise exception 'Messaging is not available until a parent or guardian is verified.'; end if;
  if s.is_minor <> r.is_minor then
    mnr := case when s.is_minor then new.sender_id else new.recipient_id end;
    adl := case when s.is_minor then new.recipient_id else new.sender_id end;
    if not exists(select 1 from public.follows where follower = mnr and following = adl and status = 'accepted') then
      raise exception 'Adults and young users can only message each other if the young user follows the adult.'; end if;
  end if;
  if r.is_private
     and not exists(select 1 from public.follows where follower = new.recipient_id and following = new.sender_id and status = 'accepted')
     and not exists(select 1 from public.messages where sender_id = new.recipient_id and recipient_id = new.sender_id) then
    select status into st from public.msg_requests where owner = new.recipient_id and other = new.sender_id;
    if st = 'declined' then raise exception 'This person is not accepting messages from you.'; end if;
    if st is distinct from 'accepted' then
      select count(*) into n from public.messages where sender_id = new.sender_id and recipient_id = new.recipient_id;
      if n >= 1 then raise exception 'Your message request is waiting. You can send more once they accept.'; end if;
      if st is null then insert into public.msg_requests(owner, other) values(new.recipient_id, new.sender_id); end if;
    end if;
  end if;
  update public.msg_requests set status = 'accepted' where owner = new.sender_id and other = new.recipient_id and status = 'pending';
  return new;
end $$;
create trigger msg_gate before insert on public.messages for each row execute function public.msg_gate();

-- Admin tools (the team sets Verified and guardian approval through this function only)
create function public.admin_set_flags(target uuid, v boolean default null, g boolean default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  update public.profiles set verified = coalesce(v, verified), guardian_verified = coalesce(g, guardian_verified) where id = target;
end $$;

-- Rate limits (abuse prevention): rate_limit(user column, max rows, window)
create function public.rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare col text := tg_argv[0]; mx int := tg_argv[1]::int; win interval := tg_argv[2]::interval; n int;
begin
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - $2', tg_table_schema, tg_table_name, col)
    into n using (to_jsonb(new)->>col)::uuid, win;
  if n >= mx then raise exception 'Rate limit reached. Please slow down and try again later.'; end if;
  return new;
end $$;
create trigger rl_posts before insert on public.posts for each row execute function public.rate_limit('user_id','20','1 hour');
create trigger rl_comments before insert on public.comments for each row execute function public.rate_limit('user_id','60','1 hour');
create trigger rl_messages before insert on public.messages for each row execute function public.rate_limit('sender_id','120','1 hour');
create trigger rl_follows before insert on public.follows for each row execute function public.rate_limit('follower','100','1 hour');
create trigger rl_reports before insert on public.reports for each row execute function public.rate_limit('reporter_id','20','1 day');
create trigger rl_calls before insert on public.calls for each row execute function public.rate_limit('user_id','10','1 day');
create trigger rl_apps before insert on public.applications for each row execute function public.rate_limit('user_id','30','1 day');
create trigger rl_sessions before insert on public.sessions for each row execute function public.rate_limit('host_id','10','1 day');
create trigger rl_portfolio before insert on public.portfolio for each row execute function public.rate_limit('user_id','40','1 day');

-- Notifications are created by the database, so they cannot be forged by clients
create function public.notify_like() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid; begin select user_id into o from posts where id = new.post_id;
  if o <> new.user_id then insert into notifications(user_id, from_id, text) values(o, new.user_id, 'liked your post.'); end if; return new; end $$;
create function public.notify_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid; begin select user_id into o from posts where id = new.post_id;
  if o <> new.user_id then insert into notifications(user_id, from_id, text) values(o, new.user_id, 'commented on your post.'); end if; return new; end $$;
create function public.notify_follow() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into notifications(user_id, from_id, text) values(new.following, new.follower,
  case when new.status = 'pending' then 'requested to follow you.' else 'started following you.' end); return new; end $$;
create function public.notify_follow_accepted() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into notifications(user_id, from_id, text) values(new.follower, new.following, 'accepted your follow request.'); return new; end $$;
create function public.notify_message() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into notifications(user_id, from_id, text) values(new.recipient_id, new.sender_id, 'sent you a message.'); return new; end $$;
create function public.notify_application() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid; begin select user_id into o from calls where id = new.call_id;
  insert into notifications(user_id, from_id, text) values(o, new.user_id, 'applied to your casting call.'); return new; end $$;
create trigger n_like after insert on public.likes for each row execute function public.notify_like();
create trigger n_comment after insert on public.comments for each row execute function public.notify_comment();
create trigger n_follow after insert on public.follows for each row execute function public.notify_follow();
create trigger n_follow_ok after update of status on public.follows for each row when (old.status = 'pending' and new.status = 'accepted') execute function public.notify_follow_accepted();
create trigger n_message after insert on public.messages for each row execute function public.notify_message();
create trigger n_app after insert on public.applications for each row execute function public.notify_application();

-- Account deletion (called from Settings after the user confirms)
create function public.delete_my_account() returns void language plpgsql security definer set search_path = public as $$
begin delete from auth.users where id = auth.uid(); end $$;

-- Row level security: every table, default deny
alter table public.profiles enable row level security;   alter table public.blocks enable row level security;
alter table public.follows enable row level security;    alter table public.posts enable row level security;
alter table public.likes enable row level security;      alter table public.comments enable row level security;
alter table public.portfolio enable row level security;  alter table public.calls enable row level security;
alter table public.applications enable row level security; alter table public.messages enable row level security;
alter table public.notifications enable row level security; alter table public.sessions enable row level security;
alter table public.reports enable row level security;
alter table public.admins enable row level security; alter table public.private_info enable row level security; alter table public.msg_requests enable row level security;

create policy p_sel on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin() or (not public.is_blocked(id) and (not is_minor or guardian_verified)));
create policy p_upd on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy b_sel on public.blocks for select to authenticated using (blocker = auth.uid());
create policy b_ins on public.blocks for insert to authenticated with check (blocker = auth.uid());
create policy b_del on public.blocks for delete to authenticated using (blocker = auth.uid());
create policy f_sel on public.follows for select to authenticated using (true);
create policy f_ins on public.follows for insert to authenticated with check (follower = auth.uid() and not public.is_blocked(following));
create policy f_del on public.follows for delete to authenticated using (follower = auth.uid() or following = auth.uid());
create policy f_upd on public.follows for update to authenticated using (following = auth.uid()) with check (following = auth.uid());
create policy po_sel on public.posts for select to authenticated using (public.is_admin() or (public.can_view(user_id) and (not adults_only or user_id = auth.uid() or not public.viewer_is_minor())));
create policy po_ins on public.posts for insert to authenticated with check (user_id = auth.uid() and (not adults_only or not public.viewer_is_minor()));
create policy po_upd on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and (not adults_only or not public.viewer_is_minor()));
create policy po_del on public.posts for delete to authenticated using (user_id = auth.uid() or public.is_admin());
create policy l_sel on public.likes for select to authenticated using (exists(select 1 from public.posts p where p.id = post_id));
create policy l_ins on public.likes for insert to authenticated with check (user_id = auth.uid() and exists(select 1 from public.posts p where p.id = post_id));
create policy l_del on public.likes for delete to authenticated using (user_id = auth.uid());
create policy c_sel on public.comments for select to authenticated using (exists(select 1 from public.posts p where p.id = post_id));
create policy c_ins on public.comments for insert to authenticated with check (user_id = auth.uid() and exists(select 1 from public.posts p where p.id = post_id));
create policy c_del on public.comments for delete to authenticated using (user_id = auth.uid() or public.is_admin() or exists(select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));
create policy pf_sel on public.portfolio for select to authenticated using (public.is_admin() or public.can_view(user_id));
create policy pf_ins on public.portfolio for insert to authenticated with check (user_id = auth.uid());
create policy pf_upd on public.portfolio for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pf_del on public.portfolio for delete to authenticated using (user_id = auth.uid() or public.is_admin());
create policy ca_sel on public.calls for select to authenticated using (not adults_only or user_id = auth.uid() or not public.viewer_is_minor());
create policy ca_ins on public.calls for insert to authenticated with check (user_id = auth.uid() and (not adults_only or not public.viewer_is_minor()));
create policy ca_upd on public.calls for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ca_del on public.calls for delete to authenticated using (user_id = auth.uid());
create policy ap_sel on public.applications for select to authenticated using (user_id = auth.uid() or exists(select 1 from public.calls c where c.id = call_id and c.user_id = auth.uid()));
create policy ap_ins on public.applications for insert to authenticated with check (user_id = auth.uid() and exists(select 1 from public.calls c where c.id = call_id and c.user_id <> auth.uid()));
create policy ap_del on public.applications for delete to authenticated using (user_id = auth.uid());
create policy m_sel on public.messages for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy m_ins on public.messages for insert to authenticated with check (sender_id = auth.uid() and not public.is_blocked(recipient_id));
create policy n_sel on public.notifications for select to authenticated using (user_id = auth.uid());
create policy n_upd on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy s_sel on public.sessions for select to authenticated using (true);
create policy s_ins on public.sessions for insert to authenticated with check (host_id = auth.uid());
create policy s_upd on public.sessions for update to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid());
create policy s_del on public.sessions for delete to authenticated using (host_id = auth.uid());
create policy r_ins on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy r_sel on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy r_upd on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy pi_sel on public.private_info for select to authenticated using (id = auth.uid() or public.is_admin());
create policy mr_sel on public.msg_requests for select to authenticated using (owner = auth.uid());
create policy mr_upd on public.msg_requests for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- Privileges: anonymous users get nothing; signed-in users get only what the app needs
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;
revoke update on public.profiles from authenticated;
grant update (name, role, loc, bio, avatar_path, lat, lng, is_private) on public.profiles to authenticated;   -- cannot change verified, is_minor or guardian_verified
revoke update on public.follows, public.msg_requests, public.reports from authenticated;
grant update (status) on public.follows, public.msg_requests, public.reports to authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;
grant execute on function public.is_blocked(uuid), public.is_admin(), public.viewer_is_minor(), public.can_view(uuid), public.delete_my_account(), public.admin_set_flags(uuid, boolean, boolean) to authenticated;

-- To make yourself an admin, run this ONCE with your own user id (Authentication > Users):
-- insert into public.admins(id) values ('PASTE-YOUR-USER-ID');

-- Private media bucket: 5 MB, images only, files live under <user id>/<random>.webp
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('media','media', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;
create policy media_read on storage.objects for select to authenticated using (bucket_id = 'media');
create policy media_ins on storage.objects for insert to authenticated with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_upd on storage.objects for update to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_del on storage.objects for delete to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- Realtime for live feed, chat and notifications
alter publication supabase_realtime add table public.posts, public.likes, public.comments, public.messages, public.notifications;
