-- Reproducible fictional demo seed for Sinapsa Milestone 1
-- Purely fictional Guatemalan clinic, doctors, patients and appointments.
-- Idempotent: safe to re-run at any time to refresh "today" (America/Guatemala).

INSERT INTO tenants (id, slug, name, mode, shared_records_within_center)
VALUES (
    '11111111-1111-4111-8111-111111111111',
    'clinica-la-reforma',
    'Clínica Médica La Reforma · Zona 10, Guatemala',
    'MEDICAL_CENTER',
    TRUE
)
ON CONFLICT (id) DO UPDATE SET
    slug = EXCLUDED.slug,
    name = EXCLUDED.name,
    mode = EXCLUDED.mode,
    shared_records_within_center = EXCLUDED.shared_records_within_center;

INSERT INTO users_staff (id, email, full_name, role, colegiado_activo, is_active)
VALUES
    (
        '22222222-2222-4222-8222-222222222201',
        'valeria.montes@demo.sinapsa.invalid',
        'Dra. Valeria Montes',
        'DOCTOR',
        '14892',
        TRUE
    ),
    (
        '22222222-2222-4222-8222-222222222202',
        'alejandro.rodas@demo.sinapsa.invalid',
        'Dr. Alejandro Rodas',
        'DOCTOR',
        '16305',
        TRUE
    )
ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    colegiado_activo = EXCLUDED.colegiado_activo,
    is_active = EXCLUDED.is_active;

INSERT INTO doctor_memberships (id, tenant_id, user_id, specialty_code, specialty_label, is_active)
VALUES
    (
        '33333333-3333-4333-8333-333333333301',
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222201',
        'cardiology',
        'Cardiología',
        TRUE
    ),
    (
        '33333333-3333-4333-8333-333333333302',
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222202',
        'pulmonology',
        'Neumología',
        TRUE
    )
ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    user_id = EXCLUDED.user_id,
    specialty_code = EXCLUDED.specialty_code,
    specialty_label = EXCLUDED.specialty_label,
    is_active = EXCLUDED.is_active;

INSERT INTO patients (id, tenant_id, full_name, birth_date, biological_sex, phone_whatsapp)
VALUES
    (
        '44444444-4444-4444-8444-444444444401',
        '11111111-1111-4111-8111-111111111111',
        'María Elena Vásquez de León',
        '1958-04-12',
        'F',
        '+502 5500-0101'
    ),
    (
        '44444444-4444-4444-8444-444444444402',
        '11111111-1111-4111-8111-111111111111',
        'Carlos Roberto Méndez Choc',
        '1972-09-23',
        'M',
        '+502 5500-0102'
    ),
    (
        '44444444-4444-4444-8444-444444444403',
        '11111111-1111-4111-8111-111111111111',
        'Sofía Alejandra Morales Mérida',
        '1989-11-05',
        'F',
        '+502 5500-0103'
    ),
    (
        '44444444-4444-4444-8444-444444444404',
        '11111111-1111-4111-8111-111111111111',
        'Jorge Luis Cabrera Ixchop',
        '1964-02-18',
        'M',
        '+502 5500-0104'
    ),
    (
        '44444444-4444-4444-8444-444444444405',
        '11111111-1111-4111-8111-111111111111',
        'Ana Lucía Herrera Xicará',
        '1981-07-30',
        'F',
        '+502 5500-0105'
    ),
    (
        '44444444-4444-4444-8444-444444444406',
        '11111111-1111-4111-8111-111111111111',
        'Mateo Sebastián Castillo Pérez',
        '2018-06-14',
        'M',
        '+502 5500-0106'
    )
ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = EXCLUDED.full_name,
    birth_date = EXCLUDED.birth_date,
    biological_sex = EXCLUDED.biological_sex,
    phone_whatsapp = EXCLUDED.phone_whatsapp;

-- Appointments:
-- 1) Today in America/Guatemala (6 appointments across both doctors)
-- 2) Tomorrow in America/Guatemala (2 appointments only for Dr. Rodas; Dra. Montes has 0)
-- 3) Yesterday 23:30-23:55 America/Guatemala (= 05:30-05:55 UTC today) to verify civil-date boundary
-- 4) Documented fixed example date 2026-12-21 (3 afternoon appointments across both doctors)
WITH gt_today AS (
    SELECT (NOW() AT TIME ZONE 'America/Guatemala')::date AS d
),
seed_rows AS (
    -- Today (America/Guatemala)
    SELECT
        '55555555-5555-4555-8555-555555555501'::uuid AS id,
        '33333333-3333-4333-8333-333333333301'::uuid AS doctor_membership_id,
        '44444444-4444-4444-8444-444444444401'::uuid AS patient_id,
        ((d + TIME '08:00:00') AT TIME ZONE 'America/Guatemala') AS starts_at,
        ((d + TIME '08:30:00') AT TIME ZONE 'America/Guatemala') AS ends_at,
        'COMPLETED'::text AS status,
        'Control programado'::text AS visit_type
    FROM gt_today
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555502'::uuid,
        '33333333-3333-4333-8333-333333333302'::uuid,
        '44444444-4444-4444-8444-444444444402'::uuid,
        ((d + TIME '08:30:00') AT TIME ZONE 'America/Guatemala'),
        ((d + TIME '09:00:00') AT TIME ZONE 'America/Guatemala'),
        'IN_PROGRESS',
        'Seguimiento'
    FROM gt_today
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555503'::uuid,
        '33333333-3333-4333-8333-333333333301'::uuid,
        '44444444-4444-4444-8444-444444444403'::uuid,
        ((d + TIME '09:00:00') AT TIME ZONE 'America/Guatemala'),
        ((d + TIME '09:30:00') AT TIME ZONE 'America/Guatemala'),
        'CHECKED_IN',
        'Primera consulta'
    FROM gt_today
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555504'::uuid,
        '33333333-3333-4333-8333-333333333302'::uuid,
        '44444444-4444-4444-8444-444444444406'::uuid,
        ((d + TIME '09:45:00') AT TIME ZONE 'America/Guatemala'),
        ((d + TIME '10:15:00') AT TIME ZONE 'America/Guatemala'),
        'CONFIRMED',
        'Control pediátrico'
    FROM gt_today
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555505'::uuid,
        '33333333-3333-4333-8333-333333333301'::uuid,
        '44444444-4444-4444-8444-444444444404'::uuid,
        ((d + TIME '10:30:00') AT TIME ZONE 'America/Guatemala'),
        ((d + TIME '11:00:00') AT TIME ZONE 'America/Guatemala'),
        'SCHEDULED',
        'Revisión de estudios'
    FROM gt_today
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555506'::uuid,
        '33333333-3333-4333-8333-333333333302'::uuid,
        '44444444-4444-4444-8444-444444444405'::uuid,
        ((d + TIME '11:15:00') AT TIME ZONE 'America/Guatemala'),
        ((d + TIME '11:45:00') AT TIME ZONE 'America/Guatemala'),
        'CANCELLED',
        'Evaluación respiratoria'
    FROM gt_today

    -- Tomorrow (America/Guatemala): only Dr. Rodas has appointments; Dra. Montes has 0
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555507'::uuid,
        '33333333-3333-4333-8333-333333333302'::uuid,
        '44444444-4444-4444-8444-444444444401'::uuid,
        (((d + 1) + TIME '09:00:00') AT TIME ZONE 'America/Guatemala'),
        (((d + 1) + TIME '09:30:00') AT TIME ZONE 'America/Guatemala'),
        'CONFIRMED',
        'Control programado'
    FROM gt_today
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555508'::uuid,
        '33333333-3333-4333-8333-333333333302'::uuid,
        '44444444-4444-4444-8444-444444444404'::uuid,
        (((d + 1) + TIME '10:00:00') AT TIME ZONE 'America/Guatemala'),
        (((d + 1) + TIME '10:30:00') AT TIME ZONE 'America/Guatemala'),
        'SCHEDULED',
        'Seguimiento'
    FROM gt_today

    -- Yesterday late-night boundary in America/Guatemala (23:30-23:55 GT = 05:30-05:55 UTC next day)
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555509'::uuid,
        '33333333-3333-4333-8333-333333333301'::uuid,
        '44444444-4444-4444-8444-444444444405'::uuid,
        (((d - 1) + TIME '23:30:00') AT TIME ZONE 'America/Guatemala'),
        (((d - 1) + TIME '23:55:00') AT TIME ZONE 'America/Guatemala'),
        'COMPLETED',
        'Turno nocturno'
    FROM gt_today

    -- Documented fixed example date: 2026-12-21
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555510'::uuid,
        '33333333-3333-4333-8333-333333333301'::uuid,
        '44444444-4444-4444-8444-444444444401'::uuid,
        ((DATE '2026-12-21' + TIME '14:00:00') AT TIME ZONE 'America/Guatemala'),
        ((DATE '2026-12-21' + TIME '14:30:00') AT TIME ZONE 'America/Guatemala'),
        'CONFIRMED',
        'Control programado'
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555511'::uuid,
        '33333333-3333-4333-8333-333333333302'::uuid,
        '44444444-4444-4444-8444-444444444402'::uuid,
        ((DATE '2026-12-21' + TIME '14:45:00') AT TIME ZONE 'America/Guatemala'),
        ((DATE '2026-12-21' + TIME '15:15:00') AT TIME ZONE 'America/Guatemala'),
        'SCHEDULED',
        'Primera consulta'
    UNION ALL
    SELECT
        '55555555-5555-4555-8555-555555555512'::uuid,
        '33333333-3333-4333-8333-333333333301'::uuid,
        '44444444-4444-4444-8444-444444444403'::uuid,
        ((DATE '2026-12-21' + TIME '15:30:00') AT TIME ZONE 'America/Guatemala'),
        ((DATE '2026-12-21' + TIME '16:00:00') AT TIME ZONE 'America/Guatemala'),
        'CONFIRMED',
        'Revisión de estudios'
)
INSERT INTO appointments (
    id,
    tenant_id,
    doctor_membership_id,
    patient_id,
    starts_at,
    ends_at,
    status,
    visit_type
)
SELECT
    id,
    '11111111-1111-4111-8111-111111111111'::uuid,
    doctor_membership_id,
    patient_id,
    starts_at,
    ends_at,
    status,
    visit_type
FROM seed_rows
ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    doctor_membership_id = EXCLUDED.doctor_membership_id,
    patient_id = EXCLUDED.patient_id,
    starts_at = EXCLUDED.starts_at,
    ends_at = EXCLUDED.ends_at,
    status = EXCLUDED.status,
    visit_type = EXCLUDED.visit_type;
