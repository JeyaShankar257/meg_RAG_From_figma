-- Migration: 20261129000000_condition_status_and_discharge.sql
-- Adds condition status tracking (active / resolved) and patient discharge / archive lifecycle.

-- 1. Condition status enum & columns on conditions
do $$
begin
  if not exists (select 1 from pg_type where typname = 'condition_status') then
    create type condition_status as enum ('active', 'resolved');
  end if;
end $$;

alter table conditions
  add column if not exists status condition_status not null default 'active',
  add column if not exists resolved_at timestamptz,
  add column if not exists resolved_by_profile_id uuid references profiles(id);

create index if not exists idx_conditions_patient_status
  on conditions(patient_id, status);

-- 2. Add 'discharged' to patient_status enum & discharge metadata on patients
alter type patient_status add value if not exists 'discharged';

alter table patients
  add column if not exists discharged_at timestamptz,
  add column if not exists discharged_by_profile_id uuid references profiles(id),
  add column if not exists discharge_notes text;

create index if not exists idx_patients_workspace_status_deleted
  on patients(workspace_id, status, is_deleted);
