import { Vacation } from "@/lib/types";
import { todayISO } from "@/lib/vacationDates";

interface Props {
  memberCount: number;
  vacations: Vacation[];
}

interface Stat {
  label: string;
  value: number;
  accent: string;
  icon: React.ReactNode;
}

function CardIcon({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        width: 36,
        height: 36,
        borderRadius: "var(--radius-md)",
        background: color + "18",
        border: `1px solid ${color}44`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        color,
      }}
    >
      {children}
    </div>
  );
}

export default function SummaryCards({ memberCount, vacations }: Props) {
  const today = todayISO();

  const onVacationToday = new Set(
    vacations
      .filter((v) => v.startDate <= today && v.endDate >= today)
      .map((v) => v.memberId ?? v.memberName)
  ).size;

  const upcoming = vacations.filter((v) => v.startDate > today).length;
  const pending = vacations.filter((v) => v.status === "pendiente").length;

  const stats: Stat[] = [
    {
      label: "Integrantes del equipo",
      value: memberCount,
      accent: "#2C40FF",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      label: "De vacaciones ahora",
      value: onVacationToday,
      accent: "#22C55E",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M8 14s1.5 2 4 2 4-2 4-2" />
          <line x1="9" y1="9" x2="9.01" y2="9" />
          <line x1="15" y1="9" x2="15.01" y2="9" />
        </svg>
      ),
    },
    {
      label: "Próximas vacaciones",
      value: upcoming,
      accent: "#06B6D4",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      ),
    },
    {
      label: "Pendientes de aprobación",
      value: pending,
      accent: "#F59E0B",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((s) => (
        <div
          key={s.label}
          className="flex items-center gap-3"
          style={{
            background: "var(--color-surface-elevated)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            padding: "14px 16px",
          }}
        >
          <CardIcon color={s.accent}>{s.icon}</CardIcon>
          <div>
            <p style={{ fontSize: 20, fontWeight: 700, color: "var(--color-text-primary)", lineHeight: "24px", margin: 0 }}>
              {s.value}
            </p>
            <p style={{ fontSize: 12, color: "#9CA3AF", margin: 0 }}>{s.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
