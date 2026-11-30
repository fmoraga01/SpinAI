"use client";

import { useEffect, useRef, useState } from "react";
import { TeamMember, Vacation } from "@/lib/types";
import { VacationInput } from "@/lib/storage";
import { colorForMember } from "@/lib/vacationColors";
import { countBusinessDays, formatRangeShort } from "@/lib/vacationDates";
import { focusHandlers, inputStyle } from "./formStyles";

interface Props {
  members: TeamMember[];
  vacation: Vacation | null; // null = creando una nueva
  draftRange: { start: string; end: string } | null;
  conflictCount: number; // personas ya de vacaciones que se solapan con el rango elegido
  onClose: () => void;
  onSave: (id: string | null, input: VacationInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

// Mismo patrón que StatusSelect (app/proyectos/ProjectForm.tsx) y MemberSelect
// (app/components/TemplateEditor.tsx): botón + lista de opciones propia, en
// vez de un <select> nativo (cuyo menú desplegado no se puede restylear en
// ningún navegador).
function memberOptionStyle(selected: boolean, isLast: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    textAlign: "left",
    padding: "7px 10px",
    fontSize: 12,
    cursor: "pointer",
    background: selected ? "#2C40FF12" : "transparent",
    color: selected ? "var(--color-primary)" : "var(--color-text-primary)",
    border: "none",
    borderBottom: isLast ? "none" : "1px solid var(--color-border)",
  };
}

function MemberSelect({ members, value, onChange }: { members: TeamMember[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = members.find((m) => m.id === value) ?? null;

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => members.length > 0 && setOpen((o) => !o)}
        disabled={members.length === 0}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          background: "var(--color-surface-elevated)",
          border: `1px solid ${open ? "var(--color-primary)" : "var(--color-border)"}`,
          borderRadius: "var(--radius-md)",
          padding: "8px 12px",
          fontSize: 13,
          color: selected ? "var(--color-text-primary)" : "#6B7280",
          cursor: members.length === 0 ? "default" : "pointer",
          transition: "border-color 150ms",
        }}
      >
        <span className="flex items-center gap-2" style={{ overflow: "hidden" }}>
          {selected && (
            <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: colorForMember(selected.id, selected.name) }} />
          )}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {selected ? selected.name : "Sin integrantes"}
          </span>
        </span>
        <span
          style={{
            fontSize: 9,
            color: "#6B7280",
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 150ms",
          }}
        >
          ▾
        </span>
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 20,
            background: "var(--color-surface-elevated)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-md)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
            maxHeight: 180,
            overflowY: "auto",
          }}
        >
          {members.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => { onChange(m.id); setOpen(false); }}
              style={memberOptionStyle(value === m.id, i === members.length - 1)}
              onMouseEnter={(e) => { if (value !== m.id) e.currentTarget.style.background = "var(--color-surface)"; }}
              onMouseLeave={(e) => { if (value !== m.id) e.currentTarget.style.background = "transparent"; }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: colorForMember(m.id, m.name) }} />
              {m.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function VacationModal({ members, vacation, draftRange, conflictCount, onClose, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState(vacation === null);
  const [memberId, setMemberId] = useState(vacation?.memberId ?? members[0]?.id ?? "");
  const [startDate, setStartDate] = useState(vacation?.startDate ?? draftRange?.start ?? "");
  const [endDate, setEndDate] = useState(vacation?.endDate ?? draftRange?.end ?? "");
  const [notes, setNotes] = useState(vacation?.notes ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const businessDays = startDate && endDate ? countBusinessDays(startDate, endDate) : 0;
  const invalidRange = startDate && endDate && endDate < startDate;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const member = members.find((m) => m.id === memberId);
    if (!member || !startDate || !endDate || invalidRange) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(vacation?.id ?? null, {
        memberId: member.id,
        memberName: member.name,
        startDate,
        endDate,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la solicitud");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!vacation) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    setSaving(true);
    try {
      await onDelete(vacation.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar");
      setSaving(false);
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 60,
        background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(440px, 100%)",
          background: "var(--color-surface)",
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-md)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
          overflow: "hidden",
        }}
      >
        <div className="flex items-center justify-between" style={{ padding: "14px 18px", borderBottom: "1px solid var(--color-border)" }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: "var(--color-text-primary)", margin: 0 }}>
            {vacation ? (editing ? "Editar vacaciones" : "Detalle de vacaciones") : "Agregar vacaciones"}
          </h3>
          <button
            onClick={onClose}
            style={{ width: 28, height: 28, borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)", background: "transparent", color: "#9CA3AF", cursor: "pointer" }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: 18 }}>
          {!editing && vacation ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div
                  style={{
                    width: 36, height: 36, borderRadius: "50%", flexShrink: 0,
                    background: colorForMember(vacation.memberId, vacation.memberName),
                    color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 700, fontSize: 13,
                  }}
                >
                  {vacation.memberName.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                </div>
                <div>
                  <p style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)", margin: 0 }}>{vacation.memberName}</p>
                  <p style={{ fontSize: 12, color: "#9CA3AF", margin: 0, textTransform: "capitalize" }}>{formatRangeShort(vacation.startDate, vacation.endDate)}</p>
                </div>
              </div>

              <div className="flex items-center gap-4" style={{ fontSize: 12, color: "#9CA3AF" }}>
                <span>{vacation.businessDays} días hábiles</span>
              </div>

              {vacation.notes && (
                <p style={{ fontSize: 13, color: "var(--color-text-secondary)", background: "var(--color-surface-elevated)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)", padding: "8px 10px", margin: 0 }}>
                  {vacation.notes}
                </p>
              )}

              <div className="flex items-center gap-2" style={{ marginTop: 4 }}>
                <button
                  onClick={() => setEditing(true)}
                  style={{ flex: 1, padding: "8px 0", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)", background: "var(--color-surface-elevated)", color: "var(--color-text-primary)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                >
                  Editar
                </button>
                <button
                  onClick={handleDelete}
                  disabled={saving}
                  style={{
                    flex: 1, padding: "8px 0", borderRadius: "var(--radius-md)",
                    border: "1px solid " + (confirmDelete ? "#F87171" : "var(--color-border)"),
                    background: confirmDelete ? "#F8717122" : "var(--color-surface-elevated)",
                    color: confirmDelete ? "#F87171" : "var(--color-text-primary)",
                    fontSize: 13, fontWeight: 600, cursor: "pointer",
                  }}
                >
                  {confirmDelete ? "¿Eliminar?" : "Eliminar"}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Integrante</label>
                <MemberSelect members={members} value={memberId} onChange={setMemberId} />
              </div>

              <div className="flex gap-3">
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Fecha de inicio</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    style={inputStyle}
                    required
                    {...focusHandlers()}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Fecha de término</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    style={inputStyle}
                    required
                    {...focusHandlers()}
                  />
                </div>
              </div>

              {invalidRange ? (
                <p style={{ fontSize: 12, color: "#F87171", margin: 0 }}>La fecha de término debe ser posterior a la de inicio.</p>
              ) : (
                <p style={{ fontSize: 12, color: "#9CA3AF", margin: 0 }}>
                  {businessDays} día{businessDays === 1 ? "" : "s"} hábil{businessDays === 1 ? "" : "es"} (lunes a viernes)
                </p>
              )}

              {conflictCount > 0 && (
                <p style={{ fontSize: 12, color: "#F59E0B", margin: 0, background: "#F59E0B14", border: "1px solid #F59E0B33", borderRadius: "var(--radius-md)", padding: "6px 10px" }}>
                  ⚠ {conflictCount} integrante{conflictCount === 1 ? "" : "s"} más ya tiene vacaciones en este período.
                </p>
              )}

              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Comentarios (opcional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  style={{ ...inputStyle, resize: "vertical" }}
                  placeholder="Observaciones..."
                  {...focusHandlers()}
                />
              </div>

              {error && <p style={{ fontSize: 12, color: "#F87171", margin: 0 }}>{error}</p>}

              <div className="flex items-center gap-2" style={{ marginTop: 4 }}>
                {vacation && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    style={{
                      padding: "8px 14px", borderRadius: "var(--radius-md)",
                      border: "1px solid var(--color-border)", background: "transparent",
                      color: "#9CA3AF", fontSize: 13, fontWeight: 500, cursor: "pointer",
                      transition: "background 150ms ease",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "var(--color-border)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || !memberId || !startDate || !endDate || !!invalidRange}
                  style={{
                    flex: 1, padding: "8px 0", borderRadius: "var(--radius-md)",
                    border: "1px solid var(--color-primary)", background: "var(--color-primary)",
                    color: "#fff", fontSize: 13, fontWeight: 600,
                    cursor: saving ? "wait" : "pointer",
                    opacity: saving ? 0.7 : 1,
                    boxShadow: "var(--shadow-glow-sm)",
                    transition: "box-shadow 150ms ease",
                  }}
                  onMouseEnter={(e) => { if (!saving) e.currentTarget.style.boxShadow = "var(--shadow-glow)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-glow-sm)"; }}
                >
                  {saving ? "Guardando..." : vacation ? "Guardar cambios" : "Agregar vacaciones"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
