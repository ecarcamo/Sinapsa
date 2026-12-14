import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  fetchDailyAgenda,
  type DailyAgendaResponse,
  type DoctorSummary,
} from "../../shared/api/appointments";
import {
  formatDurationMinutes,
  formatGuatemalaTime,
  formatSpanishCompactDate,
  formatSpanishLongDate,
  guatemalaTodayIso,
  shiftIsoDate,
} from "../../shared/utils/date";
import { AppointmentDetailDrawer } from "./AppointmentDetailDrawer";
import { formatDoctorTabLabels } from "./doctorLabels";
import { DEMO_RECEPTION_USER, NavigationRail } from "./NavigationRail";
import { getStatusPresentation } from "./statusLabels";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: DailyAgendaResponse };

const FALLBACK_CENTER_NAME = "Centro médico local";

interface AgendaPageProps {
  onOpenReceptionDemo?: () => void;
}

export function AgendaPage({ onOpenReceptionDemo }: AgendaPageProps = {}) {
  const todayIso = guatemalaTodayIso();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null);
  const [cachedDoctors, setCachedDoctors] = useState<DoctorSummary[]>([]);
  const [cachedCenterName, setCachedCenterName] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const rowTriggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const detailTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadState({ status: "loading" });

    fetchDailyAgenda({ date: selectedDate ?? undefined }, controller.signal)
      .then((data) => {
        setCachedDoctors(data.doctors);
        setCachedCenterName(data.center.name);
        setSelectedDoctorId((current) =>
          current && !data.doctors.some((doctor) => doctor.id === current)
            ? null
            : current,
        );
        setLoadState({ status: "ready", data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : "No se pudo conectar con el servidor local.";
        setLoadState({ status: "error", message });
      });

    return () => controller.abort();
  }, [selectedDate, reloadNonce]);

  const activeDate =
    selectedDate ??
    (loadState.status === "ready" ? loadState.data.date : todayIso);
  const doctors =
    loadState.status === "ready" ? loadState.data.doctors : cachedDoctors;
  const rawCenterName =
    loadState.status === "ready" ? loadState.data.center.name : cachedCenterName;
  const centerName = rawCenterName?.trim() || FALLBACK_CENTER_NAME;

  const doctorTabLabels = useMemo(
    () => formatDoctorTabLabels(doctors),
    [doctors],
  );

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) ?? null,
    [doctors, selectedDoctorId],
  );

  const appointments =
    loadState.status === "ready" ? loadState.data.appointments : [];

  const appointmentCountsByDoctor = useMemo(() => {
    const counts = new Map<string, number>();
    if (loadState.status !== "ready") {
      return counts;
    }
    for (const appointment of loadState.data.appointments) {
      counts.set(
        appointment.doctor_id,
        (counts.get(appointment.doctor_id) ?? 0) + 1,
      );
    }
    return counts;
  }, [loadState]);

  const visibleAppointments = useMemo(() => {
    if (loadState.status !== "ready") {
      return [];
    }
    if (!selectedDoctorId) {
      return loadState.data.appointments;
    }
    return loadState.data.appointments.filter(
      (appointment) => appointment.doctor_id === selectedDoctorId,
    );
  }, [loadState, selectedDoctorId]);

  const selectedAppointment = useMemo(
    () =>
      selectedAppointmentId
        ? visibleAppointments.find(
            (appointment) => appointment.id === selectedAppointmentId,
          ) ?? null
        : null,
    [selectedAppointmentId, visibleAppointments],
  );

  const handleOpenAppointment = useCallback(
    (appointmentId: string, triggerEl: HTMLElement | null) => {
      detailTriggerRef.current = triggerEl;
      setSelectedAppointmentId(appointmentId);
    },
    [],
  );

  const handleCloseAppointment = useCallback(() => {
    setSelectedAppointmentId(null);
  }, []);

  const handleSelectDoctor = useCallback((doctorId: string | null) => {
    setSelectedAppointmentId(null);
    setSelectedDoctorId(doctorId);
  }, []);

  const handlePrevDay = useCallback(() => {
    setSelectedAppointmentId(null);
    setSelectedDate(shiftIsoDate(activeDate, -1));
  }, [activeDate]);

  const handleNextDay = useCallback(() => {
    setSelectedAppointmentId(null);
    setSelectedDate(shiftIsoDate(activeDate, 1));
  }, [activeDate]);

  const handleToday = useCallback(() => {
    setSelectedAppointmentId(null);
    setSelectedDate(guatemalaTodayIso());
  }, []);

  const handleRetry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const handleTabListKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const tabIds: Array<string | null> = [null, ...doctors.map((d) => d.id)];
      if (tabIds.length <= 1) {
        return;
      }

      const currentIndex = Math.max(0, tabIds.indexOf(selectedDoctorId));
      let nextIndex: number | null = null;

      if (event.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % tabIds.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + tabIds.length) % tabIds.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabIds.length - 1;
      }

      if (nextIndex === null) {
        return;
      }

      event.preventDefault();
      handleSelectDoctor(tabIds[nextIndex]);
      const tabButtons =
        tabListRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      tabButtons?.[nextIndex]?.focus();
    },
    [doctors, handleSelectDoctor, selectedDoctorId],
  );

  const openNativeDatePicker = useCallback((input: HTMLInputElement) => {
    try {
      input.showPicker?.();
    } catch {
      // Fall back to browser's native input interaction when showPicker is unsupported
    }
  }, []);

  const isToday = activeDate === todayIso;
  const compactDateLabel = formatSpanishCompactDate(activeDate);
  const longDateLabel = formatSpanishLongDate(activeDate);
  const isReady = loadState.status === "ready";

  const profileDemoLink = useMemo(
    () => ({
      label: "Probar demo interactiva de recepción",
      href: "/demo/recepcion",
      onClick: () => {
        if (onOpenReceptionDemo) {
          onOpenReceptionDemo();
        } else {
          window.location.assign("/demo/recepcion");
        }
      },
    }),
    [onOpenReceptionDemo],
  );

  return (
    <div className="app-shell">
      <NavigationRail
        centerName={centerName}
        userName={DEMO_RECEPTION_USER.name}
        userInitial={DEMO_RECEPTION_USER.initial}
        userRole={DEMO_RECEPTION_USER.role}
        profileLink={profileDemoLink}
      />

      <main className="workspace">
        <header className="topbar">
          <div className="header-identity">
            <p className="clinic-name">{centerName}</p>
            <h1 className="page-title" id="agenda-title">
              Agenda
            </h1>
            <p className="header-greeting">
              Bienvenida, {DEMO_RECEPTION_USER.name}
            </p>
          </div>

          <div className="date-toolbar">
            {!isToday && (
              <button
                type="button"
                className="today-btn"
                onClick={handleToday}
                title="Volver a hoy"
              >
                Hoy
              </button>
            )}

            <div
              className="date-stepper"
              role="group"
              aria-label="Navegación de fecha"
            >
              <button
                type="button"
                className="date-step-btn"
                onClick={handlePrevDay}
                aria-label="Día anterior"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 6L9 12L15 18" />
                </svg>
              </button>

              <div className="date-picker-trigger">
                <span className="date-picker-display" aria-hidden="true">
                  <svg
                    className="date-calendar-icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
                    <path d="M8 3.2V6.4M16 3.2V6.4M3.5 9.8H20.5" />
                  </svg>
                  <span>{compactDateLabel}</span>
                </span>
                <input
                  type="date"
                  className="date-native-input"
                  value={activeDate}
                  aria-label={`Seleccionar fecha (${longDateLabel})`}
                  onClick={(event) => openNativeDatePicker(event.currentTarget)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      openNativeDatePicker(event.currentTarget);
                    }
                  }}
                  onChange={(event) => {
                    if (event.target.value) {
                      setSelectedAppointmentId(null);
                      setSelectedDate(event.target.value);
                    }
                  }}
                />
              </div>

              <button
                type="button"
                className="date-step-btn"
                onClick={handleNextDay}
                aria-label="Día siguiente"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 6L15 12L9 18" />
                </svg>
              </button>
            </div>
          </div>
        </header>

        <div
          ref={tabListRef}
          className="doctor-tabs"
          role="tablist"
          aria-label="Filtrar por profesional"
          onKeyDown={handleTabListKeyDown}
        >
          <button
            type="button"
            role="tab"
            className="doctor-tab"
            aria-selected={selectedDoctorId === null}
            aria-controls="agenda-schedule-panel"
            tabIndex={selectedDoctorId === null ? 0 : -1}
            onClick={() => handleSelectDoctor(null)}
          >
            <span className="doctor-tab-label">Todos</span>{" "}
            {isReady && (
              <span className="doctor-tab-count">{appointments.length}</span>
            )}
          </button>

          {doctors.map((doctor) => {
            const isSelected = selectedDoctorId === doctor.id;
            const tabLabel = doctorTabLabels.get(doctor.id) ?? doctor.full_name;
            const count = appointmentCountsByDoctor.get(doctor.id) ?? 0;

            return (
              <button
                key={doctor.id}
                type="button"
                role="tab"
                className="doctor-tab"
                aria-selected={isSelected}
                aria-controls="agenda-schedule-panel"
                tabIndex={isSelected ? 0 : -1}
                title={`${doctor.full_name} · ${doctor.specialty_label}`}
                onClick={() => handleSelectDoctor(doctor.id)}
              >
                <span className="doctor-tab-label">{tabLabel}</span>{" "}
                {isReady && <span className="doctor-tab-count">{count}</span>}
              </button>
            );
          })}
        </div>

        <section
          id="agenda-schedule-panel"
          className="schedule-panel"
          aria-labelledby="agenda-title"
        >
          {loadState.status === "loading" && (
            <div
              className="state-box"
              role="status"
              aria-live="polite"
              aria-busy="true"
            >
              <p className="state-title">Cargando citas del día…</p>
              <p className="state-desc">
                Consultando la agenda del centro en horario de Guatemala.
              </p>
            </div>
          )}

          {loadState.status === "error" && (
            <div className="state-box state-error" role="alert">
              <p className="state-title">No se pudo cargar la agenda</p>
              <p className="state-desc">{loadState.message}</p>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleRetry}
              >
                Reintentar
              </button>
            </div>
          )}

          {loadState.status === "ready" && visibleAppointments.length === 0 && (
            <div className="empty-state" role="status">
              <h2 className="empty-title">Sin citas para esta fecha</h2>
              <p className="empty-desc">
                {selectedDoctor
                  ? `${selectedDoctor.full_name} no tiene citas programadas para el ${longDateLabel.toLowerCase()}.`
                  : `No hay citas registradas para el ${longDateLabel.toLowerCase()}.`}
              </p>
              {(selectedDoctor !== null || !isToday) && (
                <div className="empty-actions">
                  {selectedDoctor !== null && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleSelectDoctor(null)}
                    >
                      Ver todos los médicos
                    </button>
                  )}
                  {!isToday && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleToday}
                    >
                      Ir a hoy
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {loadState.status === "ready" && visibleAppointments.length > 0 && (
            <div className="table-wrap">
              <table className="agenda-table">
                <caption className="sr-only">
                  Agenda médica del {longDateLabel}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="col-time">
                      Horario
                    </th>
                    <th scope="col">Paciente</th>
                    <th scope="col">Profesional</th>
                    <th scope="col" className="col-status">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleAppointments.map((appointment) => {
                    const statusInfo = getStatusPresentation(appointment.status);
                    const isCancelled = appointment.status === "CANCELLED";
                    const startLabel = formatGuatemalaTime(appointment.starts_at);
                    const endLabel = formatGuatemalaTime(appointment.ends_at);
                    const durationLabel = formatDurationMinutes(
                      appointment.starts_at,
                      appointment.ends_at,
                    );

                    const isRowSelected = selectedAppointmentId === appointment.id;

                    return (
                      <tr
                        key={appointment.id}
                        className={`agenda-row is-clickable${isCancelled ? " is-cancelled" : ""}${isRowSelected ? " is-selected" : ""}`}
                        onClick={() =>
                          handleOpenAppointment(
                            appointment.id,
                            rowTriggerRefs.current.get(appointment.id) ?? null,
                          )
                        }
                      >
                        <td className="cell-time">
                          <span>
                            {startLabel} – {endLabel}
                          </span>
                          <span className="time-duration">{durationLabel}</span>
                        </td>
                        <td className="cell-patient">
                          <button
                            ref={(el) => {
                              if (el) {
                                rowTriggerRefs.current.set(appointment.id, el);
                              } else {
                                rowTriggerRefs.current.delete(appointment.id);
                              }
                            }}
                            type="button"
                            className="row-select-btn"
                            aria-haspopup="dialog"
                            aria-expanded={isRowSelected}
                            aria-label={`Ver detalle de ${appointment.patient_name}, ${startLabel} a ${endLabel}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleOpenAppointment(
                                appointment.id,
                                event.currentTarget,
                              );
                            }}
                          >
                            <span className="patient-name">
                              {appointment.patient_name}
                            </span>
                            <span className="patient-sub">
                              {appointment.visit_type}
                            </span>
                          </button>
                        </td>
                        <td className="cell-doctor">
                          <span>{appointment.doctor_name}</span>
                          <span className="doctor-spec">
                            {appointment.doctor_specialty}
                          </span>
                        </td>
                        <td className="cell-status">
                          <span className={`status-tag ${statusInfo.className}`}>
                            {statusInfo.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <AppointmentDetailDrawer
        appointment={selectedAppointment}
        onClose={handleCloseAppointment}
        restoreFocusTo={detailTriggerRef.current}
      />
    </div>
  );
}
