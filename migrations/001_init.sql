create table if not exists models (
  id text primary key,
  name text not null,
  lab text not null,
  provider text not null,
  category text not null,
  context_length integer,
  max_output integer,
  input_per_million double precision,
  output_per_million double precision,
  released_at timestamptz,
  original text not null default '',
  modalities_in text not null default '',
  modalities_out text not null default '',
  open_weight boolean not null default false,
  reasoning boolean not null default false,
  variant boolean not null default false,
  source_url text not null,
  source_name text not null,
  updated_at timestamptz not null default now()
);

create table if not exists releases (
  id text primary key,
  lab text not null,
  category text not null,
  kind text not null,
  title text not null,
  original text not null default '',
  url text not null,
  published_at timestamptz,
  source_id text not null,
  model_id text,
  updated_at timestamptz not null default now()
);

create table if not exists source_status (
  id text primary key,
  kind text not null,
  ok boolean,
  code text not null default '',
  item_count integer not null default 0,
  fetched_at timestamptz
);

create table if not exists sync_state (
  id integer primary key,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  lock_until timestamptz,
  model_count integer not null default 0,
  release_count integer not null default 0,
  running boolean not null default false,
  last_outcome text not null default ''
);

insert into sync_state (id) values (1) on conflict (id) do nothing;

create index if not exists models_lab_idx on models (lab);
create index if not exists releases_published_idx on releases (published_at);
