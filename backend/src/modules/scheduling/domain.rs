use chrono::{DateTime, FixedOffset, LocalResult, NaiveDate, TimeZone, Utc};
use chrono_tz::America::Guatemala;
use serde::{Deserialize, Serialize};
use thiserror::Error;
use uuid::Uuid;

pub const GUATEMALA_TIMEZONE: &str = "America/Guatemala";

#[derive(Debug, Error, PartialEq, Eq)]
pub enum SchedulingDomainError {
    #[error("Fecha inválida '{0}'. Usa el formato YYYY-MM-DD.")]
    InvalidDate(String),
    #[error("La fecha '{0}' está fuera del rango soportado.")]
    DateOutOfRange(NaiveDate),
    #[error("Estado de cita desconocido: '{0}'.")]
    UnknownStatus(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AppointmentStatus {
    Scheduled,
    Confirmed,
    CheckedIn,
    InProgress,
    Completed,
    Cancelled,
    NoShow,
}

impl TryFrom<&str> for AppointmentStatus {
    type Error = SchedulingDomainError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        match value {
            "SCHEDULED" => Ok(Self::Scheduled),
            "CONFIRMED" => Ok(Self::Confirmed),
            "CHECKED_IN" => Ok(Self::CheckedIn),
            "IN_PROGRESS" => Ok(Self::InProgress),
            "COMPLETED" => Ok(Self::Completed),
            "CANCELLED" => Ok(Self::Cancelled),
            "NO_SHOW" => Ok(Self::NoShow),
            other => Err(SchedulingDomainError::UnknownStatus(other.to_string())),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CenterSummary {
    pub id: Uuid,
    pub slug: String,
    pub name: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct DoctorSummary {
    pub id: Uuid,
    pub full_name: String,
    pub specialty_code: String,
    pub specialty_label: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct AppointmentItem {
    pub id: Uuid,
    pub doctor_id: Uuid,
    pub doctor_name: String,
    pub doctor_specialty: String,
    pub patient_id: Uuid,
    pub patient_name: String,
    pub starts_at: DateTime<FixedOffset>,
    pub ends_at: DateTime<FixedOffset>,
    pub status: AppointmentStatus,
    pub visit_type: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct DailyAgendaResponse {
    pub date: NaiveDate,
    pub timezone: &'static str,
    pub center: CenterSummary,
    pub doctors: Vec<DoctorSummary>,
    pub appointments: Vec<AppointmentItem>,
}

/// Returns today's civil date in `America/Guatemala`.
pub fn guatemala_today(now_utc: DateTime<Utc>) -> NaiveDate {
    now_utc.with_timezone(&Guatemala).date_naive()
}

/// Parses an optional `YYYY-MM-DD` date string, defaulting to today in `America/Guatemala`.
pub fn parse_civil_date(
    raw: Option<&str>,
    now_utc: DateTime<Utc>,
) -> Result<NaiveDate, SchedulingDomainError> {
    match raw.map(str::trim).filter(|s| !s.is_empty()) {
        None => Ok(guatemala_today(now_utc)),
        Some(value) => NaiveDate::parse_from_str(value, "%Y-%m-%d")
            .map_err(|_| SchedulingDomainError::InvalidDate(value.to_string())),
    }
}

/// Computes the half-open UTC interval `[start, end)` corresponding to `date` in `America/Guatemala`.
pub fn guatemala_day_bounds(
    date: NaiveDate,
) -> Result<(DateTime<Utc>, DateTime<Utc>), SchedulingDomainError> {
    let start_naive = date
        .and_hms_opt(0, 0, 0)
        .ok_or(SchedulingDomainError::DateOutOfRange(date))?;
    let next_date = date
        .succ_opt()
        .ok_or(SchedulingDomainError::DateOutOfRange(date))?;
    let end_naive = next_date
        .and_hms_opt(0, 0, 0)
        .ok_or(SchedulingDomainError::DateOutOfRange(date))?;

    let start_gt = match Guatemala.from_local_datetime(&start_naive) {
        LocalResult::Single(dt) | LocalResult::Ambiguous(dt, _) => dt,
        LocalResult::None => return Err(SchedulingDomainError::DateOutOfRange(date)),
    };
    let end_gt = match Guatemala.from_local_datetime(&end_naive) {
        LocalResult::Single(dt) | LocalResult::Ambiguous(dt, _) => dt,
        LocalResult::None => return Err(SchedulingDomainError::DateOutOfRange(date)),
    };

    Ok((start_gt.with_timezone(&Utc), end_gt.with_timezone(&Utc)))
}

/// Converts a UTC timestamp into `America/Guatemala` fixed offset (`-06:00`).
pub fn to_guatemala_offset(dt_utc: DateTime<Utc>) -> DateTime<FixedOffset> {
    dt_utc.with_timezone(&Guatemala).fixed_offset()
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::TimeZone;

    #[test]
    fn guatemala_today_respects_utc_minus_6_boundary() {
        // 2026-12-14 05:30:00 UTC is 2026-12-13 23:30:00 in America/Guatemala
        let before_gt_midnight = Utc.with_ymd_and_hms(2026, 12, 14, 5, 30, 0).unwrap();
        assert_eq!(
            guatemala_today(before_gt_midnight),
            NaiveDate::from_ymd_opt(2026, 12, 13).unwrap()
        );

        // 2026-12-14 06:00:00 UTC is 2026-12-14 00:00:00 in America/Guatemala
        let at_gt_midnight = Utc.with_ymd_and_hms(2026, 12, 14, 6, 0, 0).unwrap();
        assert_eq!(
            guatemala_today(at_gt_midnight),
            NaiveDate::from_ymd_opt(2026, 12, 14).unwrap()
        );
    }

    #[test]
    fn guatemala_day_bounds_cover_exact_24h_utc_window() {
        let date = NaiveDate::from_ymd_opt(2026, 12, 13).unwrap();
        let (start, end) = guatemala_day_bounds(date).unwrap();

        assert_eq!(start, Utc.with_ymd_and_hms(2026, 12, 13, 6, 0, 0).unwrap());
        assert_eq!(end, Utc.with_ymd_and_hms(2026, 12, 14, 6, 0, 0).unwrap());
    }

    #[test]
    fn parse_civil_date_handles_valid_empty_and_invalid_inputs() {
        let now = Utc.with_ymd_and_hms(2026, 12, 14, 5, 45, 0).unwrap();

        assert_eq!(
            parse_civil_date(None, now).unwrap(),
            NaiveDate::from_ymd_opt(2026, 12, 13).unwrap()
        );
        assert_eq!(
            parse_civil_date(Some("  "), now).unwrap(),
            NaiveDate::from_ymd_opt(2026, 12, 13).unwrap()
        );
        assert_eq!(
            parse_civil_date(Some("2026-12-21"), now).unwrap(),
            NaiveDate::from_ymd_opt(2026, 12, 21).unwrap()
        );
        assert!(matches!(
            parse_civil_date(Some("13-12-2026"), now),
            Err(SchedulingDomainError::InvalidDate(_))
        ));
        assert!(matches!(
            parse_civil_date(Some("2026-02-30"), now),
            Err(SchedulingDomainError::InvalidDate(_))
        ));
    }

    #[test]
    fn to_guatemala_offset_formats_with_minus_six() {
        let utc_dt = Utc.with_ymd_and_hms(2026, 12, 13, 14, 30, 0).unwrap();
        let gt_dt = to_guatemala_offset(utc_dt);
        assert_eq!(gt_dt.to_rfc3339(), "2026-12-13T08:30:00-06:00");
    }
}
