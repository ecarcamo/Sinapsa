import { useEffect, useRef, useState } from "react";

export const DEMO_RECEPTION_USER = {
  name: "Ana",
  initial: "A",
  role: "Recepción",
} as const;

export type RailSection = "agenda" | "patients";

export interface ProfileLinkAction {
  label: string;
  href: string;
  onClick: () => void;
}

interface NavigationRailProps {
  centerName: string;
  userName?: string;
  userInitial?: string;
  userRole?: string;
  activeSection?: RailSection;
  patientsEnabled?: boolean;
  onSelectSection?: (section: RailSection) => void;
  profileModeLabel?: string;
  profileNote?: string;
  profileLink?: ProfileLinkAction;
}

export function NavigationRail({
  centerName,
  userName = DEMO_RECEPTION_USER.name,
  userInitial = DEMO_RECEPTION_USER.initial,
  userRole = DEMO_RECEPTION_USER.role,
  activeSection = "agenda",
  patientsEnabled = false,
  onSelectSection,
  profileModeLabel = "Modo demo · Solo lectura",
  profileNote = "Perfil ficticio de demostración. Sin inicio de sesión ni ajustes editables.",
  profileLink,
}: NavigationRailProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileDockRef = useRef<HTMLDivElement | null>(null);
  const profileBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isProfileOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        profileDockRef.current &&
        event.target instanceof Node &&
        !profileDockRef.current.contains(event.target)
      ) {
        setIsProfileOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
        profileBtnRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProfileOpen]);

  return (
    <aside className="rail-wrap" aria-label="Navegación de módulos">
      <nav className="nav-capsule" aria-label="Módulos principales">
        <div className="nav-item">
          <button
            type="button"
            className={`nav-btn${activeSection === "agenda" ? " is-active" : ""}`}
            aria-label={
              activeSection === "agenda" ? "Agenda (módulo activo)" : "Agenda"
            }
            aria-current={activeSection === "agenda" ? "page" : undefined}
            onClick={() => onSelectSection?.("agenda")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
              <path d="M8 3.2V6.4M16 3.2V6.4M3.5 9.8H20.5" />
              <path d="M8 13.8H12.5M8 17H15.5" />
            </svg>
          </button>
          <span className="nav-tooltip" role="tooltip">
            Agenda
          </span>
        </div>

        <div className="nav-item">
          <button
            type="button"
            className="nav-btn"
            aria-label="Bandeja de WhatsApp (disponible en próximo hito)"
            aria-disabled="true"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4.5 12.5V6.8A2.3 2.3 0 0 1 6.8 4.5H17.2A2.3 2.3 0 0 1 19.5 6.8V12.5" />
              <path d="M4.5 12.5H8.6L10.1 15H13.9L15.4 12.5H19.5V17.2A2.3 2.3 0 0 1 17.2 19.5H6.8A2.3 2.3 0 0 1 4.5 17.2V12.5Z" />
            </svg>
          </button>
          <span className="nav-tooltip" role="tooltip">
            Bandeja <span className="nav-tooltip-sub">· Próximamente</span>
          </span>
        </div>

        <div className="nav-item">
          <button
            type="button"
            className={`nav-btn${patientsEnabled && activeSection === "patients" ? " is-active" : ""}`}
            aria-label={
              !patientsEnabled
                ? "Pacientes y tutores (disponible en próximo hito)"
                : activeSection === "patients"
                  ? "Pacientes (módulo activo)"
                  : "Pacientes"
            }
            aria-disabled={patientsEnabled ? undefined : "true"}
            aria-current={
              patientsEnabled && activeSection === "patients" ? "page" : undefined
            }
            onClick={
              patientsEnabled ? () => onSelectSection?.("patients") : undefined
            }
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="9.2" cy="8.5" r="3.2" />
              <path d="M3.8 18.8C4.2 15.6 6.4 14 9.2 14C12 14 14.2 15.6 14.6 18.8" />
              <path d="M15.4 6.2A2.7 2.7 0 0 1 15.4 11.4" />
              <path d="M16.8 14.3C18.8 14.7 20.1 16.2 20.4 18.8" />
            </svg>
          </button>
          <span className="nav-tooltip" role="tooltip">
            {patientsEnabled ? (
              "Pacientes"
            ) : (
              <>
                Pacientes <span className="nav-tooltip-sub">· Próximamente</span>
              </>
            )}
          </span>
        </div>

        <div className="nav-item">
          <button
            type="button"
            className="nav-btn"
            aria-label="Configuración del centro (disponible en próximo hito)"
            aria-disabled="true"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4.5 7.5H13.5M17.5 7.5H19.5" />
              <circle cx="15.5" cy="7.5" r="2" />
              <path d="M4.5 16.5H6.5M10.5 16.5H19.5" />
              <circle cx="8.5" cy="16.5" r="2" />
            </svg>
          </button>
          <span className="nav-tooltip" role="tooltip">
            Configuración <span className="nav-tooltip-sub">· Próximamente</span>
          </span>
        </div>
      </nav>

      <div className="profile-dock" ref={profileDockRef}>
        <div className="nav-item">
          <button
            ref={profileBtnRef}
            type="button"
            className="profile-bubble"
            aria-label="Perfil"
            aria-expanded={isProfileOpen}
            aria-controls="demo-profile-panel"
            aria-haspopup="dialog"
            onClick={() => setIsProfileOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8.5" r="3.4" />
              <path d="M5.5 19.2C6.2 15.7 8.7 14 12 14C15.3 14 17.8 15.7 18.5 19.2" />
            </svg>
          </button>
          {!isProfileOpen && (
            <span className="nav-tooltip" role="tooltip">
              Perfil
            </span>
          )}
        </div>

        {isProfileOpen && (
          <div
            id="demo-profile-panel"
            className="profile-panel"
            role="dialog"
            aria-label="Perfil de demostración"
          >
            <div className="profile-panel-header">
              <span className="profile-avatar" aria-hidden="true">
                {userInitial}
              </span>
              <div className="profile-identity">
                <span className="profile-name">{userName}</span>
                <span className="profile-mode">
                  {userRole} · {profileModeLabel}
                </span>
              </div>
            </div>
            <p className="profile-center">{centerName}</p>
            <p className="profile-tz">Hora local · America/Guatemala</p>
            <p className="profile-note">{profileNote}</p>
            {profileLink && (
              <a
                href={profileLink.href}
                className="profile-demo-link"
                onClick={(event) => {
                  event.preventDefault();
                  setIsProfileOpen(false);
                  profileLink.onClick();
                }}
              >
                {profileLink.label}
              </a>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
