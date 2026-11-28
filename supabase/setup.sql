-- ============================================================================
-- Premios Kaos Cine Klub — Script único para Supabase (SQL Editor -> Run)
-- ============================================================================
-- Cambiá 'estoescine' en la línea de config_privada más abajo por la clave
-- que quieran usar vos y tu hermana para entrar a admin.html.
-- ============================================================================

-- 1. Tablas
create table if not exists public.categorias (
  id text primary key,
  nombre text not null,
  orden integer not null default 1,
  elegida boolean not null default false
);

create table if not exists public.votantes (
  id text primary key,
  nombre text not null,
  codigo text not null unique
);

create table if not exists public.nominados (
  id text primary key,
  categoria_id text not null references public.categorias(id) on delete cascade,
  votante_id text not null references public.votantes(id) on delete cascade,
  nombre text not null,
  subtitulo text not null default '',
  imagen text not null default '',
  unique (categoria_id, votante_id)
);

create table if not exists public.votos_fase1 (
  votante_codigo text not null references public.votantes(codigo) on delete cascade,
  categoria_id text not null references public.categorias(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (votante_codigo, categoria_id)
);

create table if not exists public.votos_fase2 (
  votante_codigo text not null references public.votantes(codigo) on delete cascade,
  categoria_id text not null references public.categorias(id) on delete cascade,
  nominado_votante_id text not null references public.votantes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (votante_codigo, categoria_id, nominado_votante_id)
);

create table if not exists public.votos_gala (
  votante_codigo text not null references public.votantes(codigo) on delete cascade,
  categoria_id text not null references public.categorias(id) on delete cascade,
  nominado_id text not null references public.nominados(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (votante_codigo, categoria_id)
);

create table if not exists public.estado (
  id integer primary key check (id = 1),
  fase text not null default 'fase1' check (fase in ('fase1', 'fase2', 'cerrada', 'votacion', 'revelando', 'finalizada')),
  categoria_actual text not null default '',
  categoria_revelada_actual text not null default '',
  categorias_reveladas text[] not null default '{}'
);

create table if not exists public.config_privada (
  clave text primary key,
  valor text not null
);

-- 2. Seguridad (RLS): los votos, códigos y clave admin NUNCA son públicos
alter table public.categorias enable row level security;
alter table public.votantes enable row level security;
alter table public.nominados enable row level security;
alter table public.votos_fase1 enable row level security;
alter table public.votos_fase2 enable row level security;
alter table public.votos_gala enable row level security;
alter table public.estado enable row level security;
alter table public.config_privada enable row level security;

drop policy if exists "Lectura publica categorias" on public.categorias;
create policy "Lectura publica categorias" on public.categorias for select to anon, authenticated using (true);

drop policy if exists "Lectura publica nominados" on public.nominados;
create policy "Lectura publica nominados" on public.nominados for select to anon, authenticated using (true);

drop policy if exists "Lectura publica estado" on public.estado;
create policy "Lectura publica estado" on public.estado for select to anon, authenticated using (true);

-- Realtime para que todos los celulares cambien al instante en la gala
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'estado'
  ) then
    alter publication supabase_realtime add table public.estado;
  end if;
end $$;

-- 3. Datos iniciales: 12 integrantes, clave admin, estado inicial y 20 categorías de ejemplo
insert into public.votantes (id, nombre, codigo) values
  ('lali',    'Lali',    'LALI14'),
  ('juanfra', 'Juanfra', 'JUAN37'),
  ('juliana', 'Juliana', 'JULIA52'),
  ('julian',  'Julian',  'JULI89'),
  ('meme',    'Memé',    'MEME23'),
  ('munir',   'Munir',   'MUNI64'),
  ('korla',   'Korla',   'KORL41'),
  ('coco',    'Coco',    'COCO78'),
  ('carmona', 'Carmona', 'CARM95'),
  ('barroso', 'Barroso', 'BARR19'),
  ('urtado',  'Urtado',  'URTA63'),
  ('mari',    'Mari',    'MARI84')
on conflict (id) do update set nombre = excluded.nombre, codigo = excluded.codigo;

insert into public.estado (id, fase, categoria_actual, categoria_revelada_actual, categorias_reveladas)
values (1, 'fase1', '', '', '{}')
on conflict (id) do nothing;

-- CLAVE DEL PANEL ADMIN (cambiala acá o en Table Editor -> config_privada)
insert into public.config_privada (clave, valor)
values ('admin_key', 'estoescine')
on conflict (clave) do nothing;

insert into public.categorias (id, nombre, orden, elegida) values
  ('cat_01', 'Mejor Comentario Post-Créditos', 1, false),
  ('cat_02', 'El/La que Siempre Llega Tarde', 2, false),
  ('cat_03', 'Recomendador/a Oficial del Año', 3, false),
  ('cat_04', 'Mejor Debate Filosófico', 4, false),
  ('cat_05', 'Mayor Nivel de Spoilers sin Culpa', 5, false),
  ('cat_06', 'Mejor Gusto en Cine Bizarro', 6, false),
  ('cat_07', 'El/La que Siempre se Queda Dormido/a', 7, false),
  ('cat_08', 'Mejor Meme del Grupo', 8, false),
  ('cat_09', 'Llorón/a Oficial de la Función', 9, false),
  ('cat_10', 'Mejor Proveedor/a de Snacks', 10, false),
  ('cat_11', 'Mayor Fanatismo por un Director', 11, false),
  ('cat_12', 'Espíritu Kaos Cine Klub', 12, false),
  ('cat_13', 'Mejor Teoría Conspirativa de Finales', 13, false),
  ('cat_14', 'El/La que Nunca Vio el Clásico', 14, false),
  ('cat_15', 'Peor Puntería Eligiendo Película', 15, false),
  ('cat_16', 'Mejor Imitación de Escena', 16, false),
  ('cat_17', 'Crítico/a Más Implacable', 17, false),
  ('cat_18', 'El/La de las Joyas Ocultas', 18, false),
  ('cat_19', 'Mejor Outfit de Gala', 19, false),
  ('cat_20', 'Revelación del Primer Aniversario', 20, false)
on conflict (id) do nothing;

-- 4. Funciones RPC públicas (validadas en el servidor)

create or replace function public.obtener_datos_publicos()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cats jsonb;
  v_noms jsonb;
  v_ints jsonb;
  v_est jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nombre', c.nombre, 'orden', c.orden, 'elegida', c.elegida
  ) order by c.orden, c.id), '[]'::jsonb) into v_cats from public.categorias c;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id, 'categoria_id', n.categoria_id, 'votante_id', n.votante_id,
    'nombre', n.nombre, 'subtitulo', n.subtitulo, 'imagen', n.imagen
  ) order by n.id), '[]'::jsonb) into v_noms from public.nominados n;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id, 'nombre', v.nombre
  ) order by v.nombre), '[]'::jsonb) into v_ints from public.votantes v;

  select to_jsonb(e) into v_est from public.estado e where e.id = 1;

  return jsonb_build_object(
    'ok', true,
    'categorias', v_cats,
    'nominados', v_noms,
    'integrantes', v_ints,
    'estado', v_est
  );
end;
$$;

create or replace function public.ingresar_votante(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_codigo, '')));
  v_vot public.votantes%rowtype;
  v_f1 boolean;
  v_f2 boolean;
  v_gala text[];
begin
  if v_code = '' then
    return jsonb_build_object('ok', false, 'error', 'Ingresá tu código personal.');
  end if;

  select * into v_vot from public.votantes where upper(trim(codigo)) = v_code limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Código inválido. Revisá el tuyo o consultá con las organizadoras.');
  end if;

  select exists(select 1 from public.votos_fase1 where votante_codigo = v_vot.codigo) into v_f1;
  select exists(select 1 from public.votos_fase2 where votante_codigo = v_vot.codigo) into v_f2;
  select coalesce(array_agg(categoria_id), '{}') into v_gala from public.votos_gala where votante_codigo = v_vot.codigo;

  return jsonb_build_object(
    'ok', true,
    'votante', jsonb_build_object('id', v_vot.id, 'nombre', v_vot.nombre, 'codigo', v_vot.codigo),
    'ya_fase1', v_f1,
    'ya_fase2', v_f2,
    'gala_votadas', to_jsonb(v_gala)
  );
end;
$$;

create or replace function public.votar_fase1(p_codigo text, p_categorias text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_codigo, '')));
  v_vot public.votantes%rowtype;
  v_est public.estado%rowtype;
  v_total_cats int;
  v_target int;
  v_distinct text[];
  v_valid_count int;
  v_cid text;
begin
  select * into v_vot from public.votantes where upper(trim(codigo)) = v_code limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Código inválido.');
  end if;

  select * into v_est from public.estado where id = 1;
  if v_est.fase <> 'fase1' then
    return jsonb_build_object('ok', false, 'error', 'La votación de categorías no está abierta.');
  end if;

  if exists(select 1 from public.votos_fase1 where votante_codigo = v_vot.codigo) then
    return jsonb_build_object('ok', false, 'error', 'Ya registraste tu voto en la Etapa 1.');
  end if;

  select count(*) into v_total_cats from public.categorias;
  v_target := least(12, v_total_cats);

  select coalesce(array_agg(distinct x), '{}') into v_distinct
  from unnest(coalesce(p_categorias, '{}')) as x
  where trim(x) <> '';

  if coalesce(array_length(v_distinct, 1), 0) <> v_target then
    return jsonb_build_object('ok', false, 'error', format('Tenés que elegir exactamente %s categorías.', v_target));
  end if;

  select count(*) into v_valid_count from public.categorias where id = any(v_distinct);
  if v_valid_count <> v_target then
    return jsonb_build_object('ok', false, 'error', 'Alguna categoría seleccionada no existe.');
  end if;

  foreach v_cid in array v_distinct loop
    insert into public.votos_fase1 (votante_codigo, categoria_id) values (v_vot.codigo, v_cid);
  end loop;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.votar_fase2(p_codigo text, p_elecciones jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_codigo, '')));
  v_vot public.votantes%rowtype;
  v_est public.estado%rowtype;
  v_cat record;
  v_picks text[];
  v_need int;
  v_valid_members int;
  v_mid text;
begin
  select * into v_vot from public.votantes where upper(trim(codigo)) = v_code limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Código inválido.');
  end if;

  select * into v_est from public.estado where id = 1;
  if v_est.fase <> 'fase2' then
    return jsonb_build_object('ok', false, 'error', 'La votación de nominados no está abierta.');
  end if;

  if exists(select 1 from public.votos_fase2 where votante_codigo = v_vot.codigo) then
    return jsonb_build_object('ok', false, 'error', 'Ya registraste tus nominaciones.');
  end if;

  select least(3, count(*)) into v_need from public.votantes;

  for v_cat in select id from public.categorias where elegida = true order by orden, id loop
    if not (coalesce(p_elecciones, '{}'::jsonb) ? v_cat.id) then
      return jsonb_build_object('ok', false, 'error', 'Falta completar alguna categoría.');
    end if;

    select coalesce(array_agg(distinct x), '{}') into v_picks
    from jsonb_array_elements_text(p_elecciones -> v_cat.id) as x;

    if coalesce(array_length(v_picks, 1), 0) <> v_need then
      return jsonb_build_object('ok', false, 'error', format('Cada categoría necesita %s nominados distintos.', v_need));
    end if;

    select count(*) into v_valid_members from public.votantes where id = any(v_picks);
    if v_valid_members <> v_need then
      return jsonb_build_object('ok', false, 'error', 'Algún integrante seleccionado no es válido.');
    end if;

    foreach v_mid in array v_picks loop
      insert into public.votos_fase2 (votante_codigo, categoria_id, nominado_votante_id)
      values (v_vot.codigo, v_cat.id, v_mid);
    end loop;
  end loop;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.votar_gala(p_codigo text, p_categoria_id text, p_nominado_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_codigo, '')));
  v_vot public.votantes%rowtype;
  v_est public.estado%rowtype;
  v_nom public.nominados%rowtype;
begin
  select * into v_vot from public.votantes where upper(trim(codigo)) = v_code limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Código inválido.');
  end if;

  select * into v_est from public.estado where id = 1;
  if v_est.fase <> 'votacion' or v_est.categoria_actual <> p_categoria_id then
    return jsonb_build_object('ok', false, 'error', 'Esta categoría no está abierta para votar en este momento.');
  end if;

  -- Regla de gala: los 3 nominados no votan en su propia categoría
  if exists(select 1 from public.nominados where categoria_id = p_categoria_id and votante_id = v_vot.id) then
    return jsonb_build_object('ok', false, 'error', 'Los 3 nominados no votan en su propia categoría.');
  end if;

  select * into v_nom from public.nominados where id = p_nominado_id and categoria_id = p_categoria_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Nominado inválido para esta categoría.');
  end if;

  if exists(select 1 from public.votos_gala where votante_codigo = v_vot.codigo and categoria_id = p_categoria_id) then
    return jsonb_build_object('ok', false, 'error', 'Ya registraste tu voto en esta categoría.');
  end if;

  insert into public.votos_gala (votante_codigo, categoria_id, nominado_id)
  values (v_vot.codigo, p_categoria_id, p_nominado_id);

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public._calcular_resultado_categoria(p_categoria_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cat public.categorias%rowtype;
  v_conteos jsonb;
  v_max int := 0;
  v_total int := 0;
  v_ganadores jsonb;
begin
  select * into v_cat from public.categorias where id = p_categoria_id;
  if not found then return null; end if;

  with conteo as (
    select
      n.id,
      n.nombre,
      n.subtitulo,
      n.imagen,
      count(vg.votante_codigo)::int as votos
    from public.nominados n
    left join public.votos_gala vg
      on vg.nominado_id = n.id and vg.categoria_id = n.categoria_id
    where n.categoria_id = p_categoria_id
    group by n.id, n.nombre, n.subtitulo, n.imagen
    order by count(vg.votante_codigo) desc, n.nombre asc
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'nombre', nombre, 'subtitulo', subtitulo, 'imagen', imagen, 'votos', votos
    )), '[]'::jsonb),
    coalesce(max(votos), 0),
    coalesce(sum(votos), 0)::int
  into v_conteos, v_max, v_total
  from conteo;

  if v_total > 0 then
    select coalesce(jsonb_agg(item), '[]'::jsonb)
    into v_ganadores
    from jsonb_array_elements(v_conteos) as item
    where (item->>'votos')::int = v_max;
  else
    v_ganadores := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'categoria', jsonb_build_object('id', v_cat.id, 'nombre', v_cat.nombre, 'orden', v_cat.orden),
    'conteos', v_conteos,
    'ganadores', v_ganadores,
    'es_empate', jsonb_array_length(v_ganadores) > 1,
    'total_votos', v_total
  );
end;
$$;

create or replace function public.obtener_resultado(p_categoria_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est public.estado%rowtype;
  v_res jsonb;
begin
  select * into v_est from public.estado where id = 1;
  if not (p_categoria_id = any(v_est.categorias_reveladas)) then
    return jsonb_build_object('ok', false, 'error', 'Esta categoría todavía no fue revelada.');
  end if;

  v_res := public._calcular_resultado_categoria(p_categoria_id);
  if v_res is null then
    return jsonb_build_object('ok', false, 'error', 'Categoría no encontrada.');
  end if;

  return jsonb_build_object('ok', true, 'resultado', v_res);
end;
$$;

create or replace function public.obtener_resultados_revelados()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est public.estado%rowtype;
  v_cid text;
  v_list jsonb := '[]'::jsonb;
  v_res jsonb;
begin
  select * into v_est from public.estado where id = 1;
  foreach v_cid in array coalesce(v_est.categorias_reveladas, '{}') loop
    v_res := public._calcular_resultado_categoria(v_cid);
    if v_res is not null then
      v_list := v_list || jsonb_build_array(v_res);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'resultados', v_list);
end;
$$;

-- 5. Panel de administración (protegido por config_privada.admin_key)

create or replace function public._admin_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est public.estado%rowtype;
  v_cats jsonb;
  v_noms jsonb;
  v_ints jsonb;
  v_f1_rank jsonb;
  v_f1_count int;
  v_f1_faltan jsonb;
  v_f2_cats jsonb;
  v_f2_count int;
  v_f2_faltan jsonb;
  v_gala_hab int := 0;
  v_gala_vot int := 0;
  v_gala_faltan jsonb := '[]'::jsonb;
begin
  select * into v_est from public.estado where id = 1;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nombre', c.nombre, 'orden', c.orden, 'elegida', c.elegida
  ) order by c.orden, c.id), '[]'::jsonb) into v_cats from public.categorias c;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id, 'categoria_id', n.categoria_id, 'votante_id', n.votante_id, 'nombre', n.nombre
  ) order by n.id), '[]'::jsonb) into v_noms from public.nominados n;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id, 'nombre', v.nombre, 'codigo', v.codigo
  ) order by v.nombre), '[]'::jsonb) into v_ints from public.votantes v;

  -- Fase 1
  select count(distinct votante_codigo)::int into v_f1_count from public.votos_fase1;
  select coalesce(jsonb_agg(v.nombre order by v.nombre), '[]'::jsonb) into v_f1_faltan
  from public.votantes v
  where not exists (select 1 from public.votos_fase1 f where f.votante_codigo = v.codigo);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'nombre', r.nombre, 'orden', r.orden, 'elegida', r.elegida, 'votos', r.votos
  )), '[]'::jsonb) into v_f1_rank
  from (
    select c.id, c.nombre, c.orden, c.elegida, count(f.votante_codigo)::int as votos
    from public.categorias c
    left join public.votos_fase1 f on f.categoria_id = c.id
    group by c.id, c.nombre, c.orden, c.elegida
    order by count(f.votante_codigo) desc, c.orden asc, c.id asc
  ) r;

  -- Fase 2
  select count(distinct votante_codigo)::int into v_f2_count from public.votos_fase2;
  select coalesce(jsonb_agg(v.nombre order by v.nombre), '[]'::jsonb) into v_f2_faltan
  from public.votantes v
  where not exists (select 1 from public.votos_fase2 f where f.votante_codigo = v.codigo);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'nombre', c.nombre,
    'ranking', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id, 'nombre', m.nombre, 'votos', m.votos
      )), '[]'::jsonb)
      from (
        select vt.id, vt.nombre, count(f2.votante_codigo)::int as votos
        from public.votantes vt
        left join public.votos_fase2 f2
          on f2.categoria_id = c.id and f2.nominado_votante_id = vt.id
        group by vt.id, vt.nombre
        order by count(f2.votante_codigo) desc, vt.nombre asc
      ) m
    )
  ) order by c.orden, c.id), '[]'::jsonb) into v_f2_cats
  from public.categorias c
  where c.elegida = true;

  -- Gala actual (solo participación, nunca resultados antes de revelar)
  if v_est.categoria_actual <> '' then
    select count(*)::int into v_gala_hab
    from public.votantes v
    where not exists (
      select 1 from public.nominados n
      where n.categoria_id = v_est.categoria_actual and n.votante_id = v.id
    );

    select count(*)::int into v_gala_vot
    from public.votos_gala vg
    where vg.categoria_id = v_est.categoria_actual;

    select coalesce(jsonb_agg(v.nombre order by v.nombre), '[]'::jsonb) into v_gala_faltan
    from public.votantes v
    where not exists (
      select 1 from public.nominados n
      where n.categoria_id = v_est.categoria_actual and n.votante_id = v.id
    )
    and not exists (
      select 1 from public.votos_gala vg
      where vg.categoria_id = v_est.categoria_actual and vg.votante_codigo = v.codigo
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'estado', to_jsonb(v_est),
    'categorias', v_cats,
    'nominados', v_noms,
    'integrantes', v_ints,
    'fase1', jsonb_build_object('votaron_count', v_f1_count, 'faltan', v_f1_faltan, 'ranking', v_f1_rank),
    'fase2', jsonb_build_object('votaron_count', v_f2_count, 'faltan', v_f2_faltan, 'por_categoria', v_f2_cats),
    'gala', jsonb_build_object('habilitados_count', v_gala_hab, 'votaron_count', v_gala_vot, 'faltan', v_gala_faltan)
  );
end;
$$;

create or replace function public.admin_panel(p_clave text, p_comando text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_real_key text;
  v_est public.estado%rowtype;
  v_top12 text[];
  v_cat record;
  v_nom record;
  v_nom_idx int := 1;
  v_cat_id text;
  v_item jsonb;
  v_keep_ids text[] := '{}';
begin
  select valor into v_real_key from public.config_privada where clave = 'admin_key';
  if v_real_key is null or trim(coalesce(p_clave, '')) <> trim(v_real_key) then
    return jsonb_build_object('ok', false, 'error', 'Clave de administración incorrecta.');
  end if;

  select * into v_est from public.estado where id = 1;

  case lower(trim(coalesce(p_comando, '')))
    when 'estado' then
      return public._admin_snapshot();

    when 'guardar_categorias' then
      for v_item in select * from jsonb_array_elements(coalesce(p_payload->'categorias', '[]'::jsonb)) loop
        v_keep_ids := array_append(v_keep_ids, v_item->>'id');
        insert into public.categorias (id, nombre, orden)
        values (v_item->>'id', v_item->>'nombre', coalesce((v_item->>'orden')::int, 1))
        on conflict (id) do update set nombre = excluded.nombre, orden = excluded.orden;
      end loop;
      delete from public.categorias where not (id = any(v_keep_ids));
      return public._admin_snapshot();

    when 'abrir_fase1' then
      update public.estado set fase = 'fase1', categoria_actual = '' where id = 1;
      return public._admin_snapshot();

    when 'cerrar_fase1_elegir_top12' then
      if p_payload ? 'categorias_ids' then
        select coalesce(array_agg(x), '{}') into v_top12
        from jsonb_array_elements_text(p_payload->'categorias_ids') as x;
      else
        select coalesce(array_agg(r.id), '{}') into v_top12
        from (
          select c.id
          from public.categorias c
          left join public.votos_fase1 f on f.categoria_id = c.id
          group by c.id, c.orden
          order by count(f.votante_codigo) desc, c.orden asc, c.id asc
          limit 12
        ) r;
      end if;

      update public.categorias set elegida = (id = any(v_top12));
      update public.estado set fase = 'fase2', categoria_actual = '' where id = 1;
      return public._admin_snapshot();

    when 'abrir_fase2' then
      update public.estado set fase = 'fase2', categoria_actual = '' where id = 1;
      return public._admin_snapshot();

    when 'cerrar_fase2_fijar_top3' then
      delete from public.nominados;
      for v_cat in select id from public.categorias where elegida = true order by orden, id loop
        for v_nom in
          select vt.id as votante_id, vt.nombre
          from public.votantes vt
          left join public.votos_fase2 f2
            on f2.categoria_id = v_cat.id and f2.nominado_votante_id = vt.id
          group by vt.id, vt.nombre
          order by count(f2.votante_codigo) desc, vt.nombre asc
          limit 3
        loop
          insert into public.nominados (id, categoria_id, votante_id, nombre)
          values ('nom_' || lpad(v_nom_idx::text, 2, '0'), v_cat.id, v_nom.votante_id, v_nom.nombre);
          v_nom_idx := v_nom_idx + 1;
        end loop;
      end loop;
      update public.estado set fase = 'cerrada', categoria_actual = '' where id = 1;
      return public._admin_snapshot();

    when 'abrir_votacion' then
      v_cat_id := trim(coalesce(p_payload->>'categoria_id', ''));
      if not exists(select 1 from public.categorias where id = v_cat_id and elegida = true) then
        return jsonb_build_object('ok', false, 'error', 'Categoría inválida o no elegida para la gala.');
      end if;
      update public.estado set fase = 'votacion', categoria_actual = v_cat_id where id = 1;
      return public._admin_snapshot();

    when 'cerrar_votacion' then
      update public.estado set fase = 'cerrada', categoria_actual = '' where id = 1;
      return public._admin_snapshot();

    when 'revelar_categoria' then
      v_cat_id := trim(coalesce(p_payload->>'categoria_id', v_est.categoria_actual));
      if v_cat_id = '' then
        select c.id into v_cat_id
        from public.categorias c
        where c.elegida = true and not (c.id = any(v_est.categorias_reveladas))
        order by c.orden, c.id
        limit 1;
      end if;
      if v_cat_id is null or v_cat_id = '' then
        return jsonb_build_object('ok', false, 'error', 'No hay categoría pendiente para revelar.');
      end if;

      update public.estado
      set
        fase = 'revelando',
        categoria_actual = '',
        categoria_revelada_actual = v_cat_id,
        categorias_reveladas = case
          when v_cat_id = any(categorias_reveladas) then categorias_reveladas
          else array_append(categorias_reveladas, v_cat_id)
        end
      where id = 1;
      return public._admin_snapshot();

    when 'finalizar_gala' then
      update public.estado set fase = 'finalizada', categoria_actual = '' where id = 1;
      return public._admin_snapshot();

    when 'reiniciar' then
      if coalesce((p_payload->>'borrar_votos')::boolean, false) then
        delete from public.votos_gala;
        delete from public.votos_fase2;
        delete from public.votos_fase1;
        delete from public.nominados;
        update public.categorias set elegida = false;
      end if;
      update public.estado
      set fase = 'fase1', categoria_actual = '', categoria_revelada_actual = '', categorias_reveladas = '{}'
      where id = 1;
      return public._admin_snapshot();

    else
      return jsonb_build_object('ok', false, 'error', 'Comando no reconocido.');
  end case;
end;
$$;

grant execute on function public.obtener_datos_publicos() to anon, authenticated;
grant execute on function public.ingresar_votante(text) to anon, authenticated;
grant execute on function public.votar_fase1(text, text[]) to anon, authenticated;
grant execute on function public.votar_fase2(text, jsonb) to anon, authenticated;
grant execute on function public.votar_gala(text, text, text) to anon, authenticated;
grant execute on function public.obtener_resultado(text) to anon, authenticated;
grant execute on function public.obtener_resultados_revelados() to anon, authenticated;
grant execute on function public.admin_panel(text, text, jsonb) to anon, authenticated;
