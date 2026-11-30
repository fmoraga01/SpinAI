"use client";

import { useEffect, useState } from "react";
import { TeamMember, Vacation, VacationStatus } from "@/lib/types";
import { VacationInput } from "@/lib/storage";
import { colorForMember } from "@/lib/vacationColors";
import { countBusinessDays } from "@/lib/storage";
import { formatRangeShort } from "@/lib/vacationDates";

interface Props {
  members: TeamMember[];
  vacation: Vacation | null; // null = creando una nueva
  draftRange: { start: string; end: string } | null;
  conflictCount: number; // personas ya de vacaciones que se solapan con el rango elegido
  onClose: () => void;
  onSave: (id: string | null, input: VacationInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const inputStyle: React.CSSProperties = {
  background: "var(--color-surface)",
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-md)",
  padding: "8px 10px",
  color: "var(--color-text-primary)",
  fontSize: 13,
  width: "100%",
  outline: "none",
};

export default function VacationModal({ members, vacation, draftRange, conflictCount, onClose, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState(vacation === null);
  const [memberId, setMemberId] = useState(vacation?.memberId ?? members[0]?.id ?? "");
  const [startDate, setStartDate] = useState(vacation?.startDate ?? draftRange?.start ?? "");
  const [endDate, setEndDate] = useState(vacation?.endDate ?? draftRange?.end ?? "");
  const [status, setStatus] = useState<VacationStatus>(vacation?.status ?? "pendiente");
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
        status,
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
                <span
                  style={{
                    fontWeight: 600,
                    color: vacation.status === "aprobada" ? "#22C55E" : "#F59E0B",
                  }}
                >
                  {vacation.status === "aprobada" ? "● Aprobada" : "◐ Pendiente"}
                </span>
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
                <select value={memberId} onChange={(e) => setMemberId(e.target.value)} style={inputStyle} required>
                  {members.length === 0 && <option value="">Sin integrantes</option>}
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3">
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Fecha de inicio</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={inputStyle} required />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Fecha de término</label>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={inputStyle} required />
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
                <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Estado</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as VacationStatus)} style={inputStyle}>
                  <option value="pendiente">Pendiente</option>
                  <option value="aprobada">Aprobada</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", display: "block", marginBottom: 4 }}>Comentarios (opcional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  style={{ ...inputStyle, resize: "vertical" }}
                  placeholder="Observaciones..."
                />
              </div>

              {error && <p style={{ fontSize: 12, color: "#F87171", margin: 0 }}>{error}</p>}

              <div className="flex items-center gap-2" style={{ marginTop: 4 }}>
                {vacation && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    style={{ padding: "8px 14px", borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)", background: "transparent", color: "#9CA3AF", fontSize: 13, fontWeight: 500, cursor: "pointer" }}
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
                  }}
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
