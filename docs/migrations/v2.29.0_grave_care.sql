-- v2.29.0_grave_care.sql
-- Whom a family asks to look after its graves, the work given out, and the
-- reports with photos. Money goes straight to the worker; only the day it was
-- paid is noted. Only additions, which `prisma db push` makes as well.

CREATE TABLE IF NOT EXISTS care_workers (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  bank_bin TEXT NOT NULL DEFAULT '',
  bank_account TEXT NOT NULL DEFAULT '',
  bank_holder TEXT NOT NULL DEFAULT '',
  retired BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT care_workers_pkey PRIMARY KEY (id),
  CONSTRAINT care_workers_family_id_fkey FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS care_workers_family_id_idx ON care_workers (family_id);

CREATE TABLE IF NOT EXISTS care_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL,
  grave_id UUID NOT NULL,
  worker_id UUID NOT NULL,
  services JSONB NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  due_on DATE,
  status TEXT NOT NULL DEFAULT 'offered',
  answer TEXT NOT NULL DEFAULT '',
  token TEXT NOT NULL,
  paid_on DATE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT care_jobs_pkey PRIMARY KEY (id),
  CONSTRAINT care_jobs_family_id_fkey FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT care_jobs_grave_id_fkey FOREIGN KEY (grave_id) REFERENCES grave_records(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT care_jobs_worker_id_fkey FOREIGN KEY (worker_id) REFERENCES care_workers(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS care_jobs_token_key ON care_jobs (token);
CREATE INDEX IF NOT EXISTS care_jobs_family_id_idx ON care_jobs (family_id);
CREATE INDEX IF NOT EXISTS care_jobs_grave_id_idx ON care_jobs (grave_id);

CREATE TABLE IF NOT EXISTS care_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  photos JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT care_reports_pkey PRIMARY KEY (id),
  CONSTRAINT care_reports_job_id_fkey FOREIGN KEY (job_id) REFERENCES care_jobs(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS care_reports_job_id_idx ON care_reports (job_id);
