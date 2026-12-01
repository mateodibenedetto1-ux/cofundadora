-- Radar (versión PRO): cuentas de Instagram que sigue Val y lo que publican.
create table if not exists radar_accounts (
  id         uuid primary key default gen_random_uuid(),
  handle     text not null unique,            -- sin @
  name       text,
  kind       text not null default 'referente' check (kind in ('referente','fundadora')),
  org_id     uuid references organizations(id) on delete set null,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists radar_posts (
  id         text primary key,                -- shortcode de Instagram
  handle     text not null,
  url        text,
  caption    text,
  type       text,                            -- Video / Image / Sidecar
  posted_at  timestamptz,
  likes      int, comments int, views int,
  fetched_at timestamptz not null default now()
);
create index if not exists radar_posts_handle_idx on radar_posts (handle, posted_at desc);

alter table radar_accounts enable row level security;
alter table radar_posts enable row level security;
drop policy if exists radar_accounts_staff on radar_accounts;
create policy radar_accounts_staff on radar_accounts for all using (is_staff()) with check (is_staff());
drop policy if exists radar_posts_staff on radar_posts;
create policy radar_posts_staff on radar_posts for all using (is_staff()) with check (is_staff());

grant select, insert, update, delete on radar_accounts, radar_posts to authenticated, service_role;

-- Referentes de Val
insert into radar_accounts (handle, name, kind) values
  ('iamgiuliaguerrieri', 'Giulia Guerrieri', 'referente'),
  ('sinaportofficial', 'Sina Port', 'referente'),
  ('iamcleoamelia', 'Cleo Amelia Tetzloff', 'referente'),
  ('realjoemutuku', 'Joe Mutuku', 'referente'),
  ('gentlerainman', 'Mark Satterfield', 'referente'),
  ('storytelling_in_business', 'Chris Hewitt', 'referente'),
  ('amyporterfield', 'Amy Porterfield', 'referente')
on conflict (handle) do nothing;

-- Fundadoras de MAGNA (se enlazan a su portal por email)
insert into radar_accounts (handle, name, kind, org_id)
select f.handle, f.name, 'fundadora', (select id from organizations o where lower(o.contact_email) = f.email limit 1)
from (values
  ('rominahendlin', 'Romina Hendlin', 'rominahendlinphoto@gmail.com'),
  ('cosmika_co', 'Gabriela Testa', 'gabrielatesta3096@gmail.com'),
  ('glenisacosta', 'Glenis Acosta', 'acosta.glenism@gmail.com'),
  ('momfulnessmx', 'Lulu Gómez', 'lourdes.gomezc@gmail.com'),
  ('andreaperezc', 'Andrea Pérez', 'andrea@gluon.life'),
  ('sandrapaezwulff', 'Sandra Páez', 'pwsandra@gmail.com'),
  ('sandra.happynest', 'Sandra Ochoa', 'ochoasandra440@gmail.com'),
  ('anakarinamorch', 'Ana Karina Morillo', 'anakarinamorillo12@gmail.com'),
  ('magavillarreal', 'Maga Villarreal', 'mariavillarreal13@gmail.com'),
  ('soygenuinamente', 'Patricia Morfín', 'paty.morfin@gmail.com'),
  ('marypiliojeda', 'Mary Pili Ojeda', 'hellomarypili@gmail.com'),
  ('latinadoula', 'Gaby Gonzalez', 'gaby@latinadoula.com'),
  ('michelledmk', 'Michelle Dernersissian', 'michelledmk@gmail.com'),
  ('edmaryfuentes', 'Edmary Fuentes', 'edmaryfuentes@gmail.com'),
  ('atentamentepoly', 'Poly Díaz', 'diazmoralespaula@gmail.com'),
  ('aupairsbest', 'Yanimar', 'yanibst@gmail.com')
) as f(handle, name, email)
on conflict (handle) do nothing;

-- Los reportes del radar se guardan como documentos internos de la cuenta principal
alter table documents drop constraint if exists documents_kind_check;
alter table documents add constraint documents_kind_check
  check (kind in ('resumen','reporte','objetivos','sop','estrategia','diagnostico','nota'));

notify pgrst, 'reload schema';
