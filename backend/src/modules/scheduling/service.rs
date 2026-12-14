use chrono::Utc;
use uuid::Uuid;

use crate::shared::error::AppError;

use super::domain::{
    guatemala_day_bounds, parse_civil_date, to_guatemala_offset, AppointmentItem,
    AppointmentStatus, CenterSummary, DailyAgendaResponse, DoctorSummary, GUATEMALA_TIMEZONE,
};
use super::repo::SchedulingRepository;

pub struct SchedulingService<R> {
    repo: R,
    center_slug: String,
}

impl<R: SchedulingRepository> SchedulingService<R> {
    pub fn new(repo: R, center_slug: impl Into<String>) -> Self {
        Self {
            repo,
            center_slug: center_slug.into(),
        }
    }

    pub async fn health_check(&self) -> Result<(), AppError> {
        self.repo.ping().await?;
        Ok(())
    }

    pub async fn get_daily_agenda(
        &self,
        date_param: Option<&str>,
        doctor_id: Option<Uuid>,
    ) -> Result<DailyAgendaResponse, AppError> {
        let now_utc = Utc::now();
        let date = parse_civil_date(date_param, now_utc)
            .map_err(|err| AppError::BadRequest(err.to_string()))?;
        let (start_utc, end_utc) =
            guatemala_day_bounds(date).map_err(|err| AppError::BadRequest(err.to_string()))?;

        let center_row = self
            .repo
            .find_center_by_slug(&self.center_slug)
            .await?
            .ok_or_else(|| {
                AppError::NotFound(format!(
                    "No se encontró el centro configurado '{}'.",
                    self.center_slug
                ))
            })?;

        let doctor_rows = self.repo.list_center_doctors(center_row.id).await?;
        let doctors: Vec<DoctorSummary> = doctor_rows
            .into_iter()
            .map(|row| DoctorSummary {
                id: row.id,
                full_name: row.full_name,
                specialty_code: row.specialty_code,
                specialty_label: row.specialty_label,
            })
            .collect();

        if let Some(requested_doctor_id) = doctor_id {
            if !doctors.iter().any(|d| d.id == requested_doctor_id) {
                return Err(AppError::NotFound(format!(
                    "El médico '{}' no pertenece al centro configurado.",
                    requested_doctor_id
                )));
            }
        }

        let appointment_rows = self
            .repo
            .list_appointments_in_range(center_row.id, start_utc, end_utc, doctor_id)
            .await?;

        let mut appointments = Vec::with_capacity(appointment_rows.len());
        for row in appointment_rows {
            let status = AppointmentStatus::try_from(row.status.as_str())
                .map_err(|err| AppError::Internal(err.to_string()))?;
            appointments.push(AppointmentItem {
                id: row.id,
                doctor_id: row.doctor_id,
                doctor_name: row.doctor_name,
                doctor_specialty: row.doctor_specialty,
                patient_id: row.patient_id,
                patient_name: row.patient_name,
                starts_at: to_guatemala_offset(row.starts_at),
                ends_at: to_guatemala_offset(row.ends_at),
                status,
                visit_type: row.visit_type,
            });
        }

        Ok(DailyAgendaResponse {
            date,
            timezone: GUATEMALA_TIMEZONE,
            center: CenterSummary {
                id: center_row.id,
                slug: center_row.slug,
                name: center_row.name,
            },
            doctors,
            appointments,
        })
    }
}
