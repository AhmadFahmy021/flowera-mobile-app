-- ============================================================================
-- Tabel catatan (untuk uji coba Supabase dari layar /test).
-- Jalankan di Supabase Dashboard -> SQL Editor -> Run.
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================================

create table if not exists public.catatan (
  id bigint generated always as identity primary key,
  isi text not null,
  created_at timestamptz not null default now()
);

comment on table public.catatan is 'Catatan uji coba yang disimpan dari aplikasi Flowera.';

alter table public.catatan enable row level security;

-- Cukup dibaca/ditulis oleh pengguna yang sudah login.
drop policy if exists "Pengguna login membaca catatan" on public.catatan;
create policy "Pengguna login membaca catatan"
  on public.catatan for select
  to authenticated
  using (true);

drop policy if exists "Pengguna login menambah catatan" on public.catatan;
create policy "Pengguna login menambah catatan"
  on public.catatan for insert
  to authenticated
  with check (true);
