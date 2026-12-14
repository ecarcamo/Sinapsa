use std::future::Future;

use chrono::{DateTime, Utc};
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

#[derive(Debug, Clone, FromRow)]
pub struct CenterRow {
    pub id: Uuid,
    pub slug: String,
    pub name: String,
}

#[derive(Debug, Clone, FromRow)]
pub struct DoctorRow {
    pub id: Uuid,
    pub full_name: String,
    pub specialty_code: String,
    pub specialty_label: String,
}

#[derive(Debug, Clone, FromRow)]
pub struct AppointmentRow {
    pub id: Uuid,
    pub doctor_id: Uuid,
    pub doctor_name: String,
    pub doctor_specialty: String,
    pub patient_id: Uuid,
    pub patient_name: String,
    pub starts_at: DateTime<Utc>,
    pub ends_at: DateTime<Utc>,
    pub status: String,
    pub visit_type: String,
}

pub trait SchedulingRepository {
    fn ping(&self) -> impl Future<Output = Result<(), sqlx::Error>> + Send;

    fn find_center_by_slug(
        &self,
        slug: &str,
    ) -> impl Future<Output = Result<Option<CenterRow>, sqlx::Error>> + Send;

    fn list_center_doctors(
        &self,
        tenant_id: Uuid,
    ) -> impl Future<Output = Result<Vec<DoctorRow>, sqlx::Error>> + Send;

    fn list_appointments_in_range(
        &self,
        tenant_id: Uuid,
        starts_at_inclusive: DateTime<Utc>,
        ends_at_exclusive: DateTime<Utc>,
        doctor_id: Option<Uuid>,
    ) -> impl Future<Output = Result<Vec<AppointmentRow>, sqlx::Error>> + Send;
}

#[derive(Debug, Clone)]
pub struct PgSchedulingRepo {
    pool: PgPool,
}

impl PgSchedulingRepo {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl SchedulingRepository for PgSchedulingRepo {
    async fn ping(&self) -> Result<(), sqlx::Error> {
        sqlx::query("SELECT 1")
            .execute(&self.pool)
            .await
            .map(|_| ())
    }

    async fn find_center_by_slug(&self, slug: &str) -> Result<Option<CenterRow>, sqlx::Error> {
        sqlx::query_as::<_, CenterRow>(
            r#"
            SELECT id, slug, name
            FROM tenants
            WHERE slug = $1
            "#,
        )
        .bind(slug)
        .fetch_optional(&self.pool)
        .await
    }

    async fn list_center_doctors(&self, tenant_id: Uuid) -> Result<Vec<DoctorRow>, sqlx::Error> {
        sqlx::query_as::<_, DoctorRow>(
            r#"
            SELECT
                dm.id,
                u.full_name,
                dm.specialty_code,
                dm.specialty_label
            FROM doctor_memberships dm
            INNER JOIN users_staff u ON u.id = dm.user_id
            WHERE dm.tenant_id = $1
              AND dm.is_active = TRUE
              AND u.is_active = TRUE
            ORDER BY u.full_name ASC, dm.id ASC
            "#,
        )
        .bind(tenant_id)
        .fetch_all(&self.pool)
        .await
    }

    async fn list_appointments_in_range(
        &self,
        tenant_id: Uuid,
        starts_at_inclusive: DateTime<Utc>,
        ends_at_exclusive: DateTime<Utc>,
        doctor_id: Option<Uuid>,
    ) -> Result<Vec<AppointmentRow>, sqlx::Error> {
        sqlx::query_as::<_, AppointmentRow>(
            r#"
            SELECT
                a.id,
                a.doctor_membership_id AS doctor_id,
                u.full_name AS doctor_name,
                dm.specialty_label AS doctor_specialty,
                a.patient_id,
                p.full_name AS patient_name,
                a.starts_at,
                a.ends_at,
                a.status,
                a.visit_type
            FROM appointments a
            INNER JOIN doctor_memberships dm ON dm.id = a.doctor_membership_id
            INNER JOIN users_staff u ON u.id = dm.user_id
            INNER JOIN patients p ON p.id = a.patient_id
            WHERE a.tenant_id = $1
              AND a.starts_at >= $2
              AND a.starts_at < $3
              AND ($4::uuid IS NULL OR a.doctor_membership_id = $4)
            ORDER BY a.starts_at ASC, a.id ASC
            "#,
        )
        .bind(tenant_id)
        .bind(starts_at_inclusive)
        .bind(ends_at_exclusive)
        .bind(doctor_id)
        .fetch_all(&self.pool)
        .await
    }
}
