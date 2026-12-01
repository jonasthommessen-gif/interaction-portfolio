-- Portfolio CMS on Neon: projects, project_sections, site_settings only.
-- No archive tables. No Supabase RLS — writes are gated by the Vercel API.

create extension if not exists "pgcrypto";

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text default null,
  categories text[] default '{}',
  gradient_from text not null default '#6D28D9',
  gradient_to text not null default '#22D3EE',
  cover_type text not null check (cover_type in ('image', 'video')) default 'image',
  cover_src text not null default '',
  cover_poster text,
  cover_alt text default '',
  cover_object_position text,
  cover_object_scale real default 1,
  cover_object_rotation real default 0,
  card_title_color text null,
  card_pill_background text null,
  visible boolean not null default true,
  "order" int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_sections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  "order" int not null default 0,
  label text not null,
  layout text not null check (layout in (
    'text-only',
    'text-left-media-right',
    'media-left-text-right',
    'full-bleed-media',
    'full-bleed-media-natural',
    'media-above-text',
    'media-wide-above-text',
    'gallery-strip',
    'project-overview',
    'media-scroll-x',
    'text-left-scroll-media-right',
    'scroll-media-left-text-right',
    'media-carousel',
    'text-left-carousel-right',
    'carousel-left-text-right',
    'interactive'
  )),
  content jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_sections_project_id on public.project_sections(project_id);

create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  about_portrait_src text not null default '',
  about_portrait_alt text not null default '',
  about_title text not null default '',
  about_body jsonb not null default '[]'::jsonb,
  about_portraits jsonb not null default '[]'::jsonb,
  about_skills jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, about_portrait_src, about_portrait_alt)
values (1, '', '')
on conflict (id) do nothing;
