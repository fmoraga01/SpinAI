-- Tabla para la nueva pestaña "Vacaciones del equipo": calendario de
-- períodos de vacaciones por integrante (mensual/semanal/anual), con
-- estado aprobada/pendiente y conteo de días hábiles.
--
-- Igual que members/assignments/templates/assignment_logs, es confidencial
-- (nombres + fechas de ausencia del equipo), así que sigue el mismo patrón
-- de 20260730120000_bloquear_acceso_anon.sql desde el día uno: RLS
-- habilitado, sin policy para `anon` (deny total). El acceso pasa
-- exclusivamente por app/api/team/vacations/** (isAuthenticated +
-- getSupabaseAdmin, service role) — ver lib/teamRows.ts.

create table if not exists vacations (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid references members(id) on delete set null,
  member_name   text not null,
  start_date    date not null,
  end_date      date not null,
  business_days int not null,
  status        text not null default 'pendiente' check (status in ('pendiente', 'aprobada')),
  notes         text,
  created_at    timestamptz not null default now()
);

create index if not exists vacations_member_id_idx on vacations (member_id);
create index if not exists vacations_date_range_idx on vacations (start_date, end_date);

alter table vacations enable row level security;
-- Sin policy para anon: deny total, acceso solo vía service role.
