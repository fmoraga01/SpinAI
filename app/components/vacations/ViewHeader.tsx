"use client";

export type CalendarViewMode = "mes" | "semana" | "año";

interface Props {
  label: string;
  mode: CalendarViewMode;
  onModeChange: (mode: CalendarViewMode) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onAdd: () => void;
}

const MODES: { value: CalendarViewMode; label: string }[] = [
  { value: "mes", label: "Mensual" },
  { value: "semana", label: "Semanal" },
  { value: "año", label: "Anual" },
];

export default function ViewHeader({ label, mode, onModeChange, onPrev, onNext, onToday, onAdd }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex items-center" style={{ gap: 4 }}>
          <button
            onClick={onPrev}
            aria-label="Anterior"
            style={{
              width: 30, height: 30, borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)", background: "var(--color-surface-elevated)",
              color: "#9CA3AF", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            ‹
          </button>
          <button
            onClick={onNext}
            aria-label="Siguiente"
            style={{
              width: 30, height: 30, borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)", background: "var(--color-surface-elevated)",
              color: "#9CA3AF", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            ›
          </button>
          <button
            onClick={onToday}
            style={{
              marginLeft: 4, padding: "6px 12px", borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)", background: "var(--color-surface-elevated)",
              color: "#9CA3AF", cursor: "pointer", fontSize: 12, fontWeight: 500,
            }}
          >
            Hoy
          </button>
        </div>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--color-text-primary)", textTransform: "capitalize", margin: 0 }}>
          {label}
        </h2>
      </div>

      <div className="flex items-center gap-3">
        <div
          className="flex items-center"
          style={{ background: "var(--color-surface-elevated)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)", padding: 3, gap: 2 }}
        >
          {MODES.map((m) => (
            <button
              key={m.value}
              onClick={() => onModeChange(m.value)}
              style={{
                padding: "5px 12px",
                borderRadius: 4,
                fontSize: 12,
                fontWeight: 600,
                color: mode === m.value ? "#fff" : "#6B7280",
                background: mode === m.value ? "var(--color-primary)" : "transparent",
                border: "none",
                cursor: "pointer",
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          onClick={onAdd}
          style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            padding: "7px 14px", borderRadius: "var(--radius-md)",
            fontSize: 13, fontWeight: 600, color: "#fff",
            background: "var(--color-primary)", border: "1px solid var(--color-primary)",
            boxShadow: "var(--shadow-glow-sm)", cursor: "pointer", whiteSpace: "nowrap",
          }}
        >
          + Agregar vacaciones
        </button>
      </div>
    </div>
  );
}
