-- ============================================================================
-- Flowera Mobile App - Skema Supabase
-- Jalankan seluruh isi file ini di Supabase Dashboard -> SQL Editor -> Run.
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

-- 1. Tabel profil publik.
--    auth.users hanya boleh diakses oleh Supabase Auth, jadi data yang perlu
--    dibaca aplikasi (nama, no. HP, role) disimpan di tabel public.profiles.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Pengguna Flowera',
  phone_number text,
  role text not null default 'customer'
    check (role in ('customer', 'seller', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Profil pengguna Flowera, 1 baris per auth.users.';

-- 2. Row Level Security.
--    Tanpa ini, anon key (yang ada di aplikasi) bisa membaca/menulis semua baris.
alter table public.profiles enable row level security;

drop policy if exists "Pengguna membaca profilnya sendiri" on public.profiles;
create policy "Pengguna membaca profilnya sendiri"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Pengguna mengubah profilnya sendiri" on public.profiles;
create policy "Pengguna mengubah profilnya sendiri"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Pengguna menambah profilnya sendiri" on public.profiles;
create policy "Pengguna menambah profilnya sendiri"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

-- 3. updated_at otomatis saat baris diubah.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 4. Buat baris profil otomatis setiap ada user baru di auth.users.
--    security definer diperlukan karena trigger berjalan sebagai auth admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, phone_number, role)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, 'Pengguna'), '@', 1)
    ),
    nullif(trim(new.raw_user_meta_data ->> 'phone_number'), ''),
    case
      when new.raw_user_meta_data ->> 'role' in ('seller', 'admin')
        then new.raw_user_meta_data ->> 'role'
      else 'customer'
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Backfill: isi profil untuk user yang sudah terdaftar sebelum trigger ada.
insert into public.profiles (id, name, phone_number, role)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(u.email, 'Pengguna'), '@', 1)
  ),
  nullif(trim(u.raw_user_meta_data ->> 'phone_number'), ''),
  case
    when u.raw_user_meta_data ->> 'role' in ('seller', 'admin')
      then u.raw_user_meta_data ->> 'role'
    else 'customer'
  end
from auth.users u
on conflict (id) do nothing;

-- 6. Verifikasi.
select id, name, phone_number, role, created_at from public.profiles order by created_at;
