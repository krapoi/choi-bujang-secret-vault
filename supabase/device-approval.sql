begin;

create table if not exists public.vault_devices (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  public_key text not null,
  counter bigint not null check (counter >= 0),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.vault_device_challenges (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('register', 'authenticate')),
  challenge text not null,
  expires_at timestamptz not null
);

create table if not exists public.vault_device_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null references public.vault_devices(id) on delete cascade,
  expires_at timestamptz not null
);

alter table public.vault_devices enable row level security;
alter table public.vault_device_challenges enable row level security;
alter table public.vault_device_sessions enable row level security;
revoke all on public.vault_devices, public.vault_device_challenges, public.vault_device_sessions
  from public, anon, authenticated;
grant select, insert, update, delete on public.vault_devices, public.vault_device_challenges,
  public.vault_device_sessions to service_role;

commit;
