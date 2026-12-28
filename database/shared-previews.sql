-- Project Previewer: the public list of previews that their creators chose to share.
-- For a Supabase project of its own. Run once; running it again stops without changes.
-- To hide or delete an entry, use the shared_previews table in the Supabase Table Editor.
-- Visitors cannot touch the table. They can only call the four functions below, which check everything.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table public.shared_previews (
  id uuid primary key,
  secret bytea not null,                       -- SHA-256 of a random key that stays in the creator's browser
  title text not null check (length(title) between 1 and 80),
  kind text not null check (length(kind) <= 30),
  tagline text not null check (length(tagline) <= 160),
  url text not null check (url = '' or (length(url) <= 300 and url ~ '^https://[^[:space:]"<>\\]+$')),
  cover text not null check (length(cover) <= 90000 and cover ~ '^data:image/webp;base64,[A-Za-z0-9+/]+={0,2}$'),
  hidden boolean not null default false,
  shared_at timestamptz not null default now()
);
create index shared_previews_newest on public.shared_previews (shared_at desc) where not hidden;
alter table public.shared_previews enable row level security;
revoke all on public.shared_previews from public, anon, authenticated;

-- Limits and reports are counted per visitor. Addresses are only stored scrambled with a private key.
create table private.preview_salt (one boolean primary key default true check (one), salt text not null);
insert into private.preview_salt (salt) values (gen_random_uuid()::text || gen_random_uuid()::text);
create table private.preview_shares (visitor bytea not null, at timestamptz not null default now());
create index preview_shares_at on private.preview_shares (at);
create table private.preview_reports (
  preview uuid not null references public.shared_previews(id) on delete cascade,
  visitor bytea not null,
  primary key (preview, visitor)
);
revoke all on private.preview_salt, private.preview_shares, private.preview_reports from public, anon, authenticated;

create function private.preview_visitor() returns bytea language sql stable security definer set search_path = '' as $$
  select sha256(convert_to(salt || coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'unknown'), 'UTF8'))
  from private.preview_salt, (select nullif(current_setting('request.headers', true), '')::json as h) as headers;
$$;
revoke all on function private.preview_visitor() from public, anon, authenticated;

create function public.recent_previews()
returns table (id uuid, title text, kind text, tagline text, url text, cover text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.title, p.kind, p.tagline, p.url, p.cover
  from public.shared_previews p where not p.hidden order by p.shared_at desc limit 6;
$$;

-- Shares a preview, or updates one when the same key is given. A hidden preview stays hidden.
create function public.share_preview(p_id uuid, p_secret text, p_title text, p_kind text, p_tagline text, p_url text, p_cover text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  who bytea := private.preview_visitor();
  key bytea := sha256(convert_to(coalesce(p_secret, ''), 'UTF8'));
  owner_key bytea;
begin
  if p_id is null or length(coalesce(p_secret, '')) not between 32 and 100 then return 'invalid'; end if;
  perform pg_advisory_xact_lock(748213);
  delete from private.preview_shares where at < now() - interval '1 day';
  if (select count(*) from private.preview_shares s where s.visitor = who) >= 10
     or (select count(*) from private.preview_shares) >= 200 then return 'limit'; end if;
  -- The free plan holds 500 MB. Past 400 MB nothing new is shared, so the project never fills up.
  if pg_database_size(current_database()) > 400 * 1024 * 1024 then return 'full'; end if;
  select s.secret into owner_key from public.shared_previews s where s.id = p_id;
  if owner_key is not null and owner_key <> key then return 'invalid'; end if;
  insert into private.preview_shares (visitor) values (who);
  insert into public.shared_previews as s (id, secret, title, kind, tagline, url, cover)
  values (p_id, key, trim(regexp_replace(p_title, '[[:cntrl:]]', ' ', 'g')), trim(p_kind), trim(regexp_replace(p_tagline, '[[:cntrl:]]', ' ', 'g')), coalesce(p_url, ''), p_cover)
  on conflict (id) do update set title = excluded.title, kind = excluded.kind, tagline = excluded.tagline, url = excluded.url, cover = excluded.cover, shared_at = now();
  -- The oldest make room for the newest: 60 on the list and 20 hidden, about 7 MB at most.
  delete from public.shared_previews where hidden and id in (select o.id from public.shared_previews o where o.hidden order by o.shared_at desc offset 20);
  delete from public.shared_previews where not hidden and id in (select o.id from public.shared_previews o where not o.hidden order by o.shared_at desc offset 60);
  return 'shared';
exception when check_violation or not_null_violation then return 'invalid';
end;
$$;

create function public.unshare_preview(p_id uuid, p_secret text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  -- A reported one is emptied but stays hidden, so removing it does not clear its reports.
  update public.shared_previews set title = '(removed)', kind = '', tagline = '', url = '', cover = 'data:image/webp;base64,AAAA'
  where id = p_id and hidden and secret = sha256(convert_to(coalesce(p_secret, ''), 'UTF8'));
  if found then return true; end if;
  delete from public.shared_previews where id = p_id and secret = sha256(convert_to(coalesce(p_secret, ''), 'UTF8'));
  return found;
end;
$$;

-- Three different visitors reporting a preview hide it until the site owner looks at it.
create function public.report_preview(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.preview_reports (preview, visitor)
  select s.id, private.preview_visitor() from public.shared_previews s where s.id = p_id
  on conflict do nothing;
  update public.shared_previews set hidden = true
  where id = p_id and not hidden and (select count(*) from private.preview_reports r where r.preview = p_id) >= 3;
end;
$$;

revoke all on function public.recent_previews(), public.share_preview(uuid, text, text, text, text, text, text), public.unshare_preview(uuid, text), public.report_preview(uuid) from public;
grant execute on function public.recent_previews(), public.share_preview(uuid, text, text, text, text, text, text), public.unshare_preview(uuid, text), public.report_preview(uuid) to anon, authenticated;
commit;
