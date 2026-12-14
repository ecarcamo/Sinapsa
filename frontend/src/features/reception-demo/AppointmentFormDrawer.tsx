import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type {
  AppointmentItem,
  DoctorSummary,
} from "../../shared/api/appointments";
import {
  formatGuatemalaTime,
  guatemalaTodayIso,
} from "../../shared/utils/date";
import {
  addMinutesToTime,
  buildGuatemalaTimestamp,
  type DemoPatient,
  diffMinutesFromTimes,
  DURATION_PRESETS,
  findDoctorSlotConflict,
  VISIT_TYPE_OPTIONS,
} from "./demoData";

export interface AppointmentBookingPayload {
  patientId: string;
  doctorId: string;
  startsAt: string;
  endsAt: string;
  visitType: string;
}

export interface AppointmentReschedulePayload {
  appointmentId: string;
  doctorId: string;
  startsAt: string;
  endsAt: string;
}

interface AppointmentFormDrawerProps {
  mode: "create" | "reschedule";
  isOpen: boolean;
  doctors: readonly DoctorSummary[];
  patients: readonly DemoPatient[];
  appointments: readonly AppointmentItem[];
  initialDate: string;
  initialDoctorId?: string | null;
  initialPatientId?: string | null;
  targetAppointment?: AppointmentItem | null;
  restoreFocusTo?: HTMLElement | null;
  onClose: () => void;
  onCreateAppointment: (payload: AppointmentBookingPayload) => void;
  onRescheduleAppointment: (payload: AppointmentReschedulePayload) => void;
}

export function AppointmentFormDrawer({
  mode,
  isOpen,
  doctors,
  patients,
  appointments,
  initialDate,
  initialDoctorId,
  initialPatientId,
  targetAppointment,
  restoreFocusTo,
  onClose,
  onCreateAppointment,
  onRescheduleAppointment,
}: AppointmentFormDrawerProps) {
  const titleId = useId();
  const patientSelectId = useId();
  const doctorSelectId = useId();
  const dateInputId = useId();
  const startTimeInputId = useId();
  const endTimeInputId = useId();
  const visitTypeSelectId = useId();

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const restoreTargetRef = useRef<HTMLElement | null>(null);

  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [dateIso, setDateIso] = useState(initialDate);
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("09:00");
  const [visitType, setVisitType] = useState<string>(VISIT_TYPE_OPTIONS[0]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const target = restoreTargetRef.current;
        restoreTargetRef.current = null;
        if (target && target.isConnected) {
          target.focus();
        }
      }
      return;
    }

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      restoreTargetRef.current =
        restoreFocusTo ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);

      setErrorMessage(null);
      if (mode === "reschedule" && targetAppointment) {
        setPatientId(targetAppointment.patient_id);
        setDoctorId(targetAppointment.doctor_id);
        setDateIso(guatemalaTodayIso(new Date(targetAppointment.starts_at)));
        setStartTime(formatGuatemalaTime(targetAppointment.starts_at));
        setEndTime(formatGuatemalaTime(targetAppointment.ends_at));
        setVisitType(targetAppointment.visit_type);
      } else {
        setPatientId(initialPatientId ?? "");
        setDoctorId(initialDoctorId ?? doctors[0]?.id ?? "");
        setDateIso(initialDate);
        setStartTime("08:30");
        setEndTime("09:00");
        setVisitType(VISIT_TYPE_OPTIONS[0]);
      }

      closeButtonRef.current?.focus();
    }
  }, [
    doctors,
    initialDate,
    initialDoctorId,
    initialPatientId,
    isOpen,
    mode,
    restoreFocusTo,
    targetAppointment,
  ]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const currentDuration = diffMinutesFromTimes(startTime, endTime);

  const handleStartTimeChange = (nextStart: string) => {
    const activeDuration =
      currentDuration !== null && currentDuration > 0 ? currentDuration : 30;
    setStartTime(nextStart);
    const computedEnd = addMinutesToTime(nextStart, activeDuration);
    if (computedEnd) {
      setEndTime(computedEnd);
    }
    setErrorMessage(null);
  };

  const handleSelectDuration = (minutes: number) => {
    const computedEnd = addMinutesToTime(startTime, minutes);
    if (computedEnd) {
      setEndTime(computedEnd);
      setErrorMessage(null);
    } else {
      setErrorMessage("La cita debe finalizar dentro del mismo día.");
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (mode === "create" && !patientId) {
      setErrorMessage("Selecciona un paciente para reservar la cita.");
      return;
    }
    if (!doctorId) {
      setErrorMessage("Selecciona un profesional.");
      return;
    }
    if (!dateIso || !startTime || !endTime) {
      setErrorMessage("Completa fecha, hora de inicio y hora de fin.");
      return;
    }

    const durationMinutes = diffMinutesFromTimes(startTime, endTime);
    if (durationMinutes === null || durationMinutes <= 0) {
      setErrorMessage("La hora de fin debe ser posterior a la hora de inicio.");
      return;
    }

    const startsAt = buildGuatemalaTimestamp(dateIso, startTime);
    const endsAt = buildGuatemalaTimestamp(dateIso, endTime);

    const conflict = findDoctorSlotConflict({
      appointments,
      doctorId,
      startsAt,
      endsAt,
      excludeAppointmentId:
        mode === "reschedule" ? targetAppointment?.id : undefined,
    });

    if (conflict) {
      setErrorMessage(conflict.message);
      return;
    }

    if (mode === "reschedule" && targetAppointment) {
      onRescheduleAppointment({
        appointmentId: targetAppointment.id,
        doctorId,
        startsAt,
        endsAt,
      });
      return;
    }

    onCreateAppointment({
      patientId,
      doctorId,
      startsAt,
      endsAt,
      visitType,
    });
  };

  const isReschedule = mode === "reschedule" && targetAppointment !== null;

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="detail-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="drawer-header">
          <div className="drawer-header-text">
            <p className="drawer-eyebrow">
              {isReschedule ? "Reprogramación de cita" : "Nueva reserva en demo"}
            </p>
            <h2 id={titleId} className="drawer-title">
              {isReschedule ? "Reprogramar cita" : "Nueva cita"}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="drawer-close-btn"
            aria-label={
              isReschedule
                ? "Cerrar formulario de reprogramación"
                : "Cerrar formulario de nueva cita"
            }
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6L18 18M18 6L6 18" />
            </svg>
          </button>
        </div>

        <form className="drawer-form" onSubmit={handleSubmit} noValidate>
          <div className="drawer-body">
            {errorMessage && (
              <div className="form-alert" role="alert">
                {errorMessage}
              </div>
            )}

            {isReschedule && targetAppointment ? (
              <div className="reschedule-context">
                <span className="reschedule-context-label">Paciente</span>
                <strong className="reschedule-context-value">
                  {targetAppointment.patient_name}
                </strong>
                <span className="reschedule-context-sub">
                  {targetAppointment.visit_type}
                </span>
              </div>
            ) : (
              <div className="form-field">
                <label htmlFor={patientSelectId}>Paciente</label>
                <select
                  id={patientSelectId}
                  value={patientId}
                  onChange={(event) => {
                    setPatientId(event.target.value);
                    setErrorMessage(null);
                  }}
                >
                  <option value="">Seleccionar paciente…</option>
                  {patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field">
              <label htmlFor={doctorSelectId}>Profesional</label>
              <select
                id={doctorSelectId}
                value={doctorId}
                onChange={(event) => {
                  setDoctorId(event.target.value);
                  setErrorMessage(null);
                }}
              >
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.full_name} · {doctor.specialty_label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor={dateInputId}>Fecha</label>
              <input
                id={dateInputId}
                type="date"
                value={dateIso}
                onChange={(event) => {
                  setDateIso(event.target.value);
                  setErrorMessage(null);
                }}
              />
            </div>

            <div className="form-row-two">
              <div className="form-field">
                <label htmlFor={startTimeInputId}>Hora de inicio</label>
                <input
                  id={startTimeInputId}
                  type="time"
                  value={startTime}
                  onChange={(event) => handleStartTimeChange(event.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor={endTimeInputId}>Hora de fin</label>
                <input
                  id={endTimeInputId}
                  type="time"
                  value={endTime}
                  onChange={(event) => {
                    setEndTime(event.target.value);
                    setErrorMessage(null);
                  }}
                />
              </div>
            </div>

            <div className="form-field">
              <span className="field-label">
                Duración rápida
                {currentDuration !== null && currentDuration > 0
                  ? ` · ${currentDuration} min`
                  : ""}
              </span>
              <div
                className="duration-pills"
                role="group"
                aria-label="Duración rápida"
              >
                {DURATION_PRESETS.map((minutes) => {
                  const isActive = currentDuration === minutes;
                  return (
                    <button
                      key={minutes}
                      type="button"
                      className={`duration-pill${isActive ? " is-active" : ""}`}
                      aria-pressed={isActive}
                      onClick={() => handleSelectDuration(minutes)}
                    >
                      {minutes} min
                    </button>
                  );
                })}
              </div>
            </div>

            {!isReschedule && (
              <div className="form-field">
                <label htmlFor={visitTypeSelectId}>Tipo de consulta</label>
                <select
                  id={visitTypeSelectId}
                  value={visitType}
                  onChange={(event) => setVisitType(event.target.value)}
                >
                  {VISIT_TYPE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="drawer-footer">
            <button type="submit" className="btn-primary">
              {isReschedule ? "Guardar reprogramación" : "Confirmar cita"}
            </button>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
