-- Una fila por versión publicada. Una fila desactivada es un borrador.
create table public.kuanto_android_updates (
  version_code integer primary key check (version_code > 0),
  version_name text not null check (version_name ~ '^[0-9]+[.][0-9]+[.][0-9]+$' and length(version_name) <= 24),
  notes text[] not null check (cardinality(notes) between 1 and 8 and array_ndims(notes) = 1),
  mandatory boolean not null default false,
  enabled boolean not null default false
);

alter table public.kuanto_android_updates enable row level security;
revoke all on public.kuanto_android_updates from public, anon, authenticated;
grant select on public.kuanto_android_updates to anon, authenticated;
grant all on public.kuanto_android_updates to service_role;
create policy "Leer actualizaciones activas de Kuanto"
  on public.kuanto_android_updates for select to anon, authenticated using (enabled);
