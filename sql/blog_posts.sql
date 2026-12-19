-- Execute no SQL Editor do projeto Supabase escolhido para o blog.
-- A migração é aditiva. Não modifica tabelas do CRM.
begin;
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  title text not null check (char_length(title) between 1 and 180),
  description text not null check (char_length(description) between 1 and 320),
  content_markdown text not null check (char_length(content_markdown) between 1 and 100000),
  niche text not null default '',
  city text not null default '',
  keywords text[] not null default '{}',
  cover_alt text not null default '',
  status text not null default 'draft' check (status in ('draft','approved','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blog_publication_consistent check ((status = 'published') = (published_at is not null))
);
create index if not exists blog_posts_published_idx on public.blog_posts (published_at desc, slug) where status = 'published';
create index if not exists blog_posts_recent_idx on public.blog_posts (created_at desc, slug);
alter table public.blog_posts enable row level security;
-- Nenhum acesso direto a rascunhos, nem mesmo para usuários autenticados do CRM.
revoke all on table public.blog_posts from public, anon, authenticated, service_role;
grant select, insert, update on table public.blog_posts to service_role;

create or replace function public.blog_posts_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    if NEW.status <> 'draft' or NEW.published_at is not null then
      raise exception 'Novo post deve ser rascunho' using errcode='23514';
    end if;
    NEW.created_at := now();
  else
    if NEW.id is distinct from OLD.id or NEW.slug is distinct from OLD.slug or NEW.created_at is distinct from OLD.created_at then
      raise exception 'Identidade do post não pode mudar' using errcode='23514';
    end if;
    if not (NEW.status = OLD.status or (OLD.status='draft' and NEW.status='approved') or (OLD.status='approved' and NEW.status in ('published','draft'))) then
      raise exception 'Transição de status inválida' using errcode='23514';
    end if;
    if (OLD.status <> 'draft' or NEW.status <> 'draft') and
      row(NEW.title,NEW.description,NEW.content_markdown,NEW.niche,NEW.city,NEW.keywords,NEW.cover_alt)
      is distinct from row(OLD.title,OLD.description,OLD.content_markdown,OLD.niche,OLD.city,OLD.keywords,OLD.cover_alt) then
      raise exception 'Conteúdo precisa ser revisado como rascunho' using errcode='23514';
    end if;
    if OLD.status='approved' and NEW.status='published' then
      NEW.published_at := now();
    elsif OLD.status='published' then
      NEW.published_at := OLD.published_at;
    else
      NEW.published_at := null;
    end if;
  end if;
  NEW.updated_at := now();
  return NEW;
end;
$$;
revoke all on function public.blog_posts_guard() from public, anon, authenticated;
drop trigger if exists blog_posts_guard_trigger on public.blog_posts;
create trigger blog_posts_guard_trigger before insert or update on public.blog_posts
for each row execute function public.blog_posts_guard();
commit;
