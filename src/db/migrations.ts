/**
 * Steps that build the database, oldest first. A step that is in use is never changed: whatever
 * comes later is a new one. They run by themselves, see index.ts.
 */
export const migrations: readonly string[] = [
  `
  create table settings (key text primary key, value jsonb not null);

  create table cinemas (
    id text primary key,
    name text not null,
    short text not null,
    town text not null,
    address text not null,
    region text not null default '',
    phone text not null default '',
    email text not null default '',
    whatsapp text not null default '',
    directions text not null default '',
    lat double precision,
    lng double precision,
    about text not null default '',
    equipment text[] not null default '{}',
    sort integer not null default 0,
    active boolean not null default true
  );

  create table halls (
    id text primary key,
    cinema text not null references cinemas(id),
    name text not null,
    plan jsonb not null,
    prices jsonb not null,
    cleaning integer not null default 20,
    sort integer not null default 0,
    active boolean not null default true,
    sample boolean not null default false
  );

  create table films (
    slug text primary key,
    title text not null,
    release text not null,
    runtime integer,
    rating text not null default '',
    languages text[] not null default '{}',
    genres text[] not null default '{}',
    director text not null default '',
    actors text[] not null default '{}',
    line text not null default '',
    story text not null default '',
    accent text not null default '#ff8f45',
    focus text not null default '50% 50%',
    poster text not null default '',
    wide text not null default '',
    screen text not null default '',
    seat text not null default '',
    og text not null default '',
    trailer text not null default '',
    country text not null default '',
    imdb text not null default '',
    hidden boolean not null default false,
    sample boolean not null default false
  );

  create table shows (
    id text primary key,
    hall text not null references halls(id),
    film text not null references films(slug) on update cascade,
    starts timestamptz not null,
    ends timestamptz not null,
    language text not null default '',
    format text not null default '2D',
    prices jsonb,
    closed boolean not null default false,
    sample boolean not null default false
  );
  create index shows_starts on shows (starts);
  create index shows_film on shows (film);
  `,
  `
  create table admins (
    id text primary key,
    email text not null unique,
    name text not null,
    password text not null default '',
    role text not null,
    active boolean not null default true,
    created timestamptz not null default now(),
    seen timestamptz
  );

  create table sessions (
    token text primary key,
    admin text references admins(id) on delete cascade,
    device text not null default '',
    created timestamptz not null default now(),
    expires timestamptz not null
  );

  create table limits (
    key text primary key,
    count integer not null,
    until timestamptz not null
  );

  create table history (
    id serial primary key,
    at timestamptz not null default now(),
    who text not null,
    what text not null
  );
  `,
  `
  create table media (
    id text primary key,
    type text not null,
    data bytea not null,
    created timestamptz not null default now()
  );
  `,
  `
  alter table cinemas add column picture text not null default '';
  alter table cinemas add column sample boolean not null default false;
  `,
  `
  create table orders (
    id text primary key,
    key text not null unique,
    show text not null references shows(id) on delete cascade,
    status text not null,
    method text not null,
    test boolean not null default false,
    seats text[] not null,
    party jsonb not null,
    lines jsonb not null,
    total integer not null,
    name text not null default '',
    phone text not null default '',
    email text not null default '',
    payment text not null default '',
    note text not null default '',
    created timestamptz not null default now(),
    until timestamptz,
    paid timestamptz,
    used timestamptz,
    seller text not null default ''
  );
  create index orders_show on orders (show);
  create index orders_created on orders (created);

  create table order_seats (
    show text not null references shows(id) on delete cascade,
    seat text not null,
    "order" text not null references orders(id) on delete cascade,
    primary key (show, seat)
  );
  create index order_seats_order on order_seats ("order");
  `,
  `
  create table people (
    id text primary key,
    google text not null unique,
    email text not null,
    name text not null,
    picture text not null default '',
    phone text not null default '',
    created timestamptz not null default now(),
    seen timestamptz not null default now()
  );
  create table saves (
    person text not null references people(id) on delete cascade,
    film text not null references films(slug) on delete cascade,
    at timestamptz not null default now(),
    primary key (person, film)
  );
  alter table sessions add column person text references people(id) on delete cascade;
  alter table orders add column person text references people(id) on delete set null;
  create index orders_person on orders (person);
  `,
  `
  create table foods (
    id text primary key,
    name text not null,
    text text not null default '',
    kind text not null default '',
    price integer not null,
    picture text not null default '',
    cinemas text[] not null default '{}',
    sort integer not null default 0,
    active boolean not null default true,
    sample boolean not null default false
  );
  create table offers (
    id text primary key,
    title text not null,
    text text not null default '',
    picture text not null default '',
    code text not null default '',
    cut text not null default 'none',
    value integer not null default 0,
    target text not null default 'tickets',
    cinemas text[] not null default '{}',
    first text not null default '',
    last text not null default '',
    weekdays integer[] not null default '{}',
    least integer not null default 1,
    most integer not null default 0,
    sort integer not null default 0,
    state text not null default 'open',
    sample boolean not null default false
  );
  create unique index offers_code on offers (code) where code <> '';
  alter table orders add column offer text not null default '';
  alter table orders add column served timestamptz;
  `,
  `
  create table visits (
    day text not null,
    visitor text not null,
    film text not null default '',
    step smallint not null,
    primary key (day, visitor, film, step)
  );
  create index visits_visitor on visits (visitor);
  `,
  `
  alter table foods add column asked boolean not null default true;
  `,
];
