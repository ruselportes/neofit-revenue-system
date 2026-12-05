-- Gym information shown on the members' Home screen: opening hours and contact details.
-- One row only. The administrator edits it on the desktop (Rates page); every signed-in user reads it.

create table if not exists public.gym_info (
  id            smallint primary key default 1 check (id = 1),
  -- Seven entries, Sunday (0) to Saturday (6): {"day": 0, "closed": false, "open": "06:00", "close": "21:00"}.
  -- An empty array means the hours have not been set yet.
  hours         jsonb not null default '[]'::jsonb,
  address       text not null default '' check (char_length(address) <= 150),
  phone         text not null default '' check (char_length(phone) <= 20),
  email         text not null default '' check (char_length(email) <= 255),
  facebook_url  text not null default '' check (facebook_url = '' or facebook_url like 'https://%'),
  note          text not null default '' check (char_length(note) <= 200),
  updated_at    timestamptz not null default now()
);

insert into public.gym_info (id) values (1) on conflict (id) do nothing;

alter table public.gym_info enable row level security;

drop policy if exists gym_info_select on public.gym_info;
create policy gym_info_select on public.gym_info for select to authenticated using (true);

drop policy if exists gym_info_write on public.gym_info;
create policy gym_info_write on public.gym_info for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
