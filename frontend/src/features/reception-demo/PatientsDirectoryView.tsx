import { useId, useMemo, useState } from "react";
import type { AppointmentItem } from "../../shared/api/appointments";
import {
  formatDurationMinutes,
  formatGuatemalaTime,
  formatSpanishCompactDate,
  guatemalaTodayIso,
} from "../../shared/utils/date";
import { getStatusPresentation } from "../agenda/statusLabels";
import {
  type DemoPatient,
  filterCenterPatients,
  getUpcomingPatientAppointments,
} from "./demoData";

interface PatientsDirectoryViewProps {
  centerId: string;
  patients: readonly DemoPatient[];
  appointments: readonly AppointmentItem[];
  todayIso: string;
  onJumpToAppointment: (appointment: AppointmentItem) => void;
  onBookForPatient: (patientId: string) => void;
}

export function PatientsDirectoryView({
  centerId,
  patients,
  appointments,
  todayIso,
  onJumpToAppointment,
  onBookForPatient,
}: PatientsDirectoryViewProps) {
  const searchInputId = useId();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    patients.find((p) => p.center_id === centerId)?.id ?? null,
  );

  const filteredPatients = useMemo(
    () => filterCenterPatients(patients, centerId, searchQuery),
    [centerId, patients, searchQuery],
  );

  const activePatient = useMemo(() => {
    if (filteredPatients.length === 0) {
      return null;
    }
    return (
      filteredPatients.find((p) => p.id === selectedPatientId) ??
      filteredPatients[0]
    );
  }, [filteredPatients, selectedPatientId]);

  const upcomingCountByPatient = useMemo(() => {
    const counts = new Map<string, number>();
    for (const patient of filteredPatients) {
      counts.set(
        patient.id,
        getUpcomingPatientAppointments(appointments, patient.id, todayIso)
          .length,
      );
    }
    return counts;
  }, [appointments, filteredPatients, todayIso]);

  const activeUpcomingAppointments = useMemo(() => {
    if (!activePatient) {
      return [];
    }
    return getUpcomingPatientAppointments(
      appointments,
      activePatient.id,
      todayIso,
    );
  }, [activePatient, appointments, todayIso]);

  return (
    <section className="patients-directory" aria-label="Directorio de pacientes">
      <div className="patients-search-bar">
        <label htmlFor={searchInputId} className="sr-only">
          Buscar paciente por nombre
        </label>
        <div className="search-input-wrap">
          <svg
            className="search-icon"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16L20.2 20.2" />
          </svg>
          <input
            id={searchInputId}
            type="search"
            className="patients-search-input"
            placeholder="Buscar paciente por nombre o apellido…"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery("")}
            >
              Limpiar
            </button>
          )}
        </div>
        <span className="patients-result-count">
          {filteredPatients.length}{" "}
          {filteredPatients.length === 1 ? "paciente" : "pacientes"}
        </span>
      </div>

      {filteredPatients.length === 0 ? (
        <div className="empty-state" role="status">
          <h2 className="empty-title">No se encontraron pacientes</h2>
          <p className="empty-desc">
            No hay pacientes ficticios en este centro que coincidan con “
            {searchQuery.trim()}”.
          </p>
          <div className="empty-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setSearchQuery("")}
            >
              Limpiar búsqueda
            </button>
          </div>
        </div>
      ) : (
        <div className="patients-grid">
          <ul className="patients-list" aria-label="Listado de pacientes">
            {filteredPatients.map((patient) => {
              const isSelected = activePatient?.id === patient.id;
              const upcomingCount = upcomingCountByPatient.get(patient.id) ?? 0;

              return (
                <li key={patient.id}>
                  <button
                    type="button"
                    className={`patient-list-item${isSelected ? " is-selected" : ""}`}
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => setSelectedPatientId(patient.id)}
                  >
                    <span className="patient-list-name">{patient.full_name}</span>
                    <span className="patient-list-meta">
                      <span>{patient.phone_whatsapp}</span>
                      <span>
                        {upcomingCount === 0
                          ? "Sin próximas citas"
                          : upcomingCount === 1
                            ? "1 próxima cita"
                            : `${upcomingCount} próximas citas`}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {activePatient && (
            <article
              className="patient-detail-card"
              aria-label={`Ficha administrativa de ${activePatient.full_name}`}
            >
              <div className="patient-detail-header">
                <div>
                  <h2 className="patient-detail-name">
                    {activePatient.full_name}
                  </h2>
                  <p className="patient-detail-sub">
                    WhatsApp: {activePatient.phone_whatsapp} · Nac.:{" "}
                    {activePatient.birth_date}
                  </p>
                  {activePatient.guardian_name && (
                    <p className="patient-detail-sub">
                      Tutor: {activePatient.guardian_name}
                    </p>
                  )}
                  {activePatient.admin_note && (
                    <p className="patient-detail-note">
                      {activePatient.admin_note}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onBookForPatient(activePatient.id)}
                >
                  Nueva cita
                </button>
              </div>

              <div className="patient-appointments-section">
                <h3 className="patient-section-title">
                  Próximas citas ({activeUpcomingAppointments.length})
                </h3>

                {activeUpcomingAppointments.length === 0 ? (
                  <p className="patient-empty-appointments">
                    Este paciente no tiene citas próximas programadas.
                  </p>
                ) : (
                  <ul className="upcoming-list">
                    {activeUpcomingAppointments.map((appointment) => {
                      const statusInfo = getStatusPresentation(
                        appointment.status,
                      );
                      const dateIso = guatemalaTodayIso(
                        new Date(appointment.starts_at),
                      );
                      const dateLabel = formatSpanishCompactDate(dateIso);
                      const startLabel = formatGuatemalaTime(
                        appointment.starts_at,
                      );
                      const endLabel = formatGuatemalaTime(appointment.ends_at);
                      const durationLabel = formatDurationMinutes(
                        appointment.starts_at,
                        appointment.ends_at,
                      );

                      return (
                        <li key={appointment.id} className="upcoming-item">
                          <div className="upcoming-item-info">
                            <div className="upcoming-item-top">
                              <span className="upcoming-date">
                                {dateLabel} · {startLabel} – {endLabel} (
                                {durationLabel})
                              </span>
                              <span
                                className={`status-tag ${statusInfo.className}`}
                              >
                                {statusInfo.label}
                              </span>
                            </div>
                            <p className="upcoming-doctor">
                              {appointment.doctor_name} ·{" "}
                              {appointment.doctor_specialty}
                            </p>
                            <p className="upcoming-visit">
                              {appointment.visit_type}
                            </p>
                          </div>

                          <button
                            type="button"
                            className="btn-secondary upcoming-jump-btn"
                            onClick={() => onJumpToAppointment(appointment)}
                          >
                            Ver en agenda
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
