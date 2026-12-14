use std::sync::Arc;

use axum::{
    extract::{Query, State},
    routing::get,
    Json, Router,
};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::shared::error::AppError;

use super::domain::DailyAgendaResponse;
use super::repo::SchedulingRepository;
use super::service::SchedulingService;

#[derive(Debug, Deserialize)]
pub struct AppointmentsQuery {
    pub date: Option<String>,
    pub doctor_id: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
}

pub fn router<R>(service: Arc<SchedulingService<R>>) -> Router
where
    R: SchedulingRepository + Send + Sync + 'static,
{
    Router::new()
        .route("/api/health", get(health::<R>))
        .route("/api/appointments", get(list_appointments::<R>))
        .with_state(service)
}

async fn health<R>(
    State(service): State<Arc<SchedulingService<R>>>,
) -> Result<Json<HealthResponse>, AppError>
where
    R: SchedulingRepository + Send + Sync + 'static,
{
    service.health_check().await?;
    Ok(Json(HealthResponse { status: "ok" }))
}

async fn list_appointments<R>(
    State(service): State<Arc<SchedulingService<R>>>,
    Query(query): Query<AppointmentsQuery>,
) -> Result<Json<DailyAgendaResponse>, AppError>
where
    R: SchedulingRepository + Send + Sync + 'static,
{
    let doctor_id = match query
        .doctor_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        None => None,
        Some(raw_id) => {
            let parsed = Uuid::parse_str(raw_id).map_err(|_| {
                AppError::BadRequest(format!("Identificador de médico inválido: '{raw_id}'."))
            })?;
            Some(parsed)
        }
    };

    let response = service
        .get_daily_agenda(query.date.as_deref(), doctor_id)
        .await?;

    Ok(Json(response))
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use axum::{
        body::Body,
        http::{Method, Request, StatusCode},
    };
    use chrono::{DateTime, TimeZone, Utc};
    use http_body_util::BodyExt;
    use serde_json::Value;
    use tower::ServiceExt;
    use uuid::Uuid;

    use super::*;
    use crate::modules::scheduling::repo::{AppointmentRow, CenterRow, DoctorRow};

    #[derive(Clone)]
    struct InMemoryRepo {
        center: CenterRow,
        doctors: Vec<DoctorRow>,
        appointments: Vec<(Uuid, AppointmentRow)>,
    }

    impl InMemoryRepo {
        fn sample() -> Self {
            let tenant_id = Uuid::parse_str("11111111-1111-4111-8111-111111111111").unwrap();
            let doc1 = Uuid::parse_str("33333333-3333-4333-8333-333333333301").unwrap();
            let doc2 = Uuid::parse_str("33333333-3333-4333-8333-333333333302").unwrap();
            let p1 = Uuid::parse_str("44444444-4444-4444-8444-444444444401").unwrap();
            let p2 = Uuid::parse_str("44444444-4444-4444-8444-444444444402").unwrap();

            // 2026-12-13 23:30-06:00 -> 2026-12-14 05:30 UTC (belongs to 2026-12-13 in GT!)
            let dec13_late_start = Utc.with_ymd_and_hms(2026, 12, 14, 5, 30, 0).unwrap();
            let dec13_late_end = Utc.with_ymd_and_hms(2026, 12, 14, 5, 55, 0).unwrap();

            // 2026-12-14 09:00-06:00 -> 2026-12-14 15:00 UTC (belongs to 2026-12-14 in GT)
            let dec14_start = Utc.with_ymd_and_hms(2026, 12, 14, 15, 0, 0).unwrap();
            let dec14_end = Utc.with_ymd_and_hms(2026, 12, 14, 15, 30, 0).unwrap();

            // 2026-12-14 08:00-06:00 -> 2026-12-14 14:00 UTC (earlier than 09:00)
            let dec14_early_start = Utc.with_ymd_and_hms(2026, 12, 14, 14, 0, 0).unwrap();
            let dec14_early_end = Utc.with_ymd_and_hms(2026, 12, 14, 14, 30, 0).unwrap();

            Self {
                center: CenterRow {
                    id: tenant_id,
                    slug: "clinica-la-reforma".to_string(),
                    name: "Clínica Médica La Reforma · Zona 10, Guatemala".to_string(),
                },
                doctors: vec![
                    DoctorRow {
                        id: doc2,
                        full_name: "Dr. Alejandro Rodas".to_string(),
                        specialty_code: "pulmonology".to_string(),
                        specialty_label: "Neumología".to_string(),
                    },
                    DoctorRow {
                        id: doc1,
                        full_name: "Dra. Valeria Montes".to_string(),
                        specialty_code: "cardiology".to_string(),
                        specialty_label: "Cardiología".to_string(),
                    },
                ],
                appointments: vec![
                    (
                        tenant_id,
                        AppointmentRow {
                            id: Uuid::parse_str("55555555-5555-4555-8555-555555555501").unwrap(),
                            doctor_id: doc1,
                            doctor_name: "Dra. Valeria Montes".to_string(),
                            doctor_specialty: "Cardiología".to_string(),
                            patient_id: p1,
                            patient_name: "María Elena Vásquez de León".to_string(),
                            starts_at: dec13_late_start,
                            ends_at: dec13_late_end,
                            status: "COMPLETED".to_string(),
                            visit_type: "Turno nocturno".to_string(),
                        },
                    ),
                    // Intentionally stored out of chronological order to test sorting
                    (
                        tenant_id,
                        AppointmentRow {
                            id: Uuid::parse_str("55555555-5555-4555-8555-555555555503").unwrap(),
                            doctor_id: doc1,
                            doctor_name: "Dra. Valeria Montes".to_string(),
                            doctor_specialty: "Cardiología".to_string(),
                            patient_id: p2,
                            patient_name: "Carlos Roberto Méndez Choc".to_string(),
                            starts_at: dec14_start,
                            ends_at: dec14_end,
                            status: "CONFIRMED".to_string(),
                            visit_type: "Seguimiento".to_string(),
                        },
                    ),
                    (
                        tenant_id,
                        AppointmentRow {
                            id: Uuid::parse_str("55555555-5555-4555-8555-555555555502").unwrap(),
                            doctor_id: doc1,
                            doctor_name: "Dra. Valeria Montes".to_string(),
                            doctor_specialty: "Cardiología".to_string(),
                            patient_id: p1,
                            patient_name: "María Elena Vásquez de León".to_string(),
                            starts_at: dec14_early_start,
                            ends_at: dec14_early_end,
                            status: "SCHEDULED".to_string(),
                            visit_type: "Control programado".to_string(),
                        },
                    ),
                ],
            }
        }
    }

    impl SchedulingRepository for InMemoryRepo {
        async fn ping(&self) -> Result<(), sqlx::Error> {
            Ok(())
        }

        async fn find_center_by_slug(&self, slug: &str) -> Result<Option<CenterRow>, sqlx::Error> {
            if self.center.slug == slug {
                Ok(Some(self.center.clone()))
            } else {
                Ok(None)
            }
        }

        async fn list_center_doctors(
            &self,
            tenant_id: Uuid,
        ) -> Result<Vec<DoctorRow>, sqlx::Error> {
            if self.center.id == tenant_id {
                Ok(self.doctors.clone())
            } else {
                Ok(vec![])
            }
        }

        async fn list_appointments_in_range(
            &self,
            tenant_id: Uuid,
            starts_at_inclusive: DateTime<Utc>,
            ends_at_exclusive: DateTime<Utc>,
            doctor_id: Option<Uuid>,
        ) -> Result<Vec<AppointmentRow>, sqlx::Error> {
            let mut rows: Vec<AppointmentRow> = self
                .appointments
                .iter()
                .filter(|(tid, row)| {
                    *tid == tenant_id
                        && row.starts_at >= starts_at_inclusive
                        && row.starts_at < ends_at_exclusive
                        && doctor_id.map_or(true, |id| row.doctor_id == id)
                })
                .map(|(_, row)| row.clone())
                .collect();
            rows.sort_by(|a, b| a.starts_at.cmp(&b.starts_at).then_with(|| a.id.cmp(&b.id)));
            Ok(rows)
        }
    }

    async fn get_json(app: Router, uri: &str) -> (StatusCode, Value) {
        let response = app
            .oneshot(
                Request::builder()
                    .method(Method::GET)
                    .uri(uri)
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        let status = response.status();
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        let json: Value = serde_json::from_slice(&bytes).unwrap();
        (status, json)
    }

    #[tokio::test]
    async fn lists_appointments_in_chronological_order_and_respects_guatemala_date_boundary() {
        let service = Arc::new(SchedulingService::new(
            InMemoryRepo::sample(),
            "clinica-la-reforma",
        ));
        let app = router(service);

        let (status, body) = get_json(app, "/api/appointments?date=2026-12-14").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["date"], "2026-12-14");
        assert_eq!(body["timezone"], "America/Guatemala");
        assert_eq!(body["doctors"].as_array().unwrap().len(), 2);

        let appts = body["appointments"].as_array().unwrap();
        // Must NOT include the 2026-12-13 23:30-06:00 (2026-12-14 05:30Z) appointment
        assert_eq!(appts.len(), 2);
        assert_eq!(appts[0]["starts_at"], "2026-12-14T08:00:00-06:00");
        assert_eq!(appts[1]["starts_at"], "2026-12-14T09:00:00-06:00");
    }

    #[tokio::test]
    async fn filters_by_doctor_and_still_returns_all_doctors_when_empty() {
        let service = Arc::new(SchedulingService::new(
            InMemoryRepo::sample(),
            "clinica-la-reforma",
        ));
        let app = router(service);

        // Dr. Rodas has 0 appointments on 2026-12-14, but doctors list still has both doctors
        let (status, body) = get_json(
            app,
            "/api/appointments?date=2026-12-14&doctor_id=33333333-3333-4333-8333-333333333302",
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["doctors"].as_array().unwrap().len(), 2);
        assert_eq!(body["appointments"].as_array().unwrap().len(), 0);
    }

    #[tokio::test]
    async fn rejects_invalid_date_and_invalid_doctor_id() {
        let service = Arc::new(SchedulingService::new(
            InMemoryRepo::sample(),
            "clinica-la-reforma",
        ));

        let (status, _) = get_json(router(service.clone()), "/api/appointments?date=14-12-2026").await;
        assert_eq!(status, StatusCode::BAD_REQUEST);

        let (status, _) = get_json(
            router(service),
            "/api/appointments?date=2026-12-14&doctor_id=not-a-uuid",
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn write_methods_are_not_allowed() {
        let service = Arc::new(SchedulingService::new(
            InMemoryRepo::sample(),
            "clinica-la-reforma",
        ));
        let app = router(service);

        let response = app
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/api/appointments")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::METHOD_NOT_ALLOWED);
    }
}
