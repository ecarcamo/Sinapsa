-- Initial schema for Sinapsa Milestone 1 (Read-only local agenda demo)
-- Aligned with docs/03-modelo-datos-busqueda-y-documentos.md

CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('SOLO_PRACTICE', 'MEDICAL_CENTER')),
    shared_records_within_center BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users_staff (
    id UUID PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('DOCTOR', 'RECEPTIONIST', 'CENTER_ADMIN')),
    colegiado_activo TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS doctor_memberships (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users_staff(id) ON DELETE CASCADE,
    specialty_code TEXT NOT NULL,
    specialty_label TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, user_id)
);

CREATE TABLE IF NOT EXISTS patients (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    birth_date DATE,
    biological_sex TEXT CHECK (biological_sex IN ('F', 'M')),
    phone_whatsapp TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    doctor_membership_id UUID NOT NULL REFERENCES doctor_memberships(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL CHECK (
        status IN (
            'SCHEDULED',
            'CONFIRMED',
            'CHECKED_IN',
            'IN_PROGRESS',
            'COMPLETED',
            'CANCELLED',
            'NO_SHOW'
        )
    ),
    visit_type TEXT NOT NULL DEFAULT 'Consulta',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_doctor_memberships_tenant_active
    ON doctor_memberships (tenant_id, is_active);

CREATE INDEX IF NOT EXISTS idx_appointments_tenant_starts_at
    ON appointments (tenant_id, starts_at, id);

CREATE INDEX IF NOT EXISTS idx_appointments_tenant_doctor_starts_at
    ON appointments (tenant_id, doctor_membership_id, starts_at, id);
