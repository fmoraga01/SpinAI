"use client";

import { useState } from "react";
import { Vacation } from "@/lib/types";
import { colorForMember } from "@/lib/vacationColors";
import { businessDaysInRange, dayNumber, isSameMonth, monthGridDays, todayISO, weekdayShort } from "@/lib/vacationDates";

interface DayEntry {
  vacation: Vacation;
  color: string;
}

interface Props {
  monthIso: string;
  vacations: Vacation[];
  teamSize: number;
  onDaySelect: (startIso: string, endIso: string) => void;
  onVacationClick: (vacation: Vacation) => void;
}

function buildDayMap(vacations: Vacation[]): Map<string, DayEntry[]> {
  const map = new Map<string, DayEntry[]>();
  for (const v of vacations) {
    const color = colorForMember(v.memberId, v.memberName);
    for (const day of businessDaysInRange(v.startDate, v.endDate)) {
      const list = map.get(day) ?? [];
      list.push({ vacation: v, color });
      map.set(day, list);
    }
  }
  return map;
}

export default function MonthView({ monthIso, vacations, teamSize, onDaySelect, onVacationClick }: Props) {
  const [dragStart, setDragStart] = useState<string | null>(null);
  const [dragEnd, setDragEnd] = useState<string | null>(null);

  const days = monthGridDays(monthIso);
  const dayMap = buildDayMap(vacations);
  const today = todayISO();

  function finishDrag() {
    if (dragStart && dragEnd) {
      const start = dragStart < dragEnd ? dragStart : dragEnd;
      const end = dragStart < dragEnd ? dragEnd : dragStart;
      onDaySelect(start, end);
    }
    setDragStart(null);
    setDragEnd(null);
  }

  const inDragRange = (iso: string) => {
    if (!dragStart || !dragEnd) return false;
    const lo = dragStart < dragEnd ? dragStart : dragEnd;
    const hi = dragStart < dragEnd ? dragEnd : dragStart;
    return iso >= lo && iso <= hi;
  };

  return (
    <div
      onMouseUp={finishDrag}
      onMouseLeave={() => { if (dragStart) finishDrag(); }}
      style={{ userSelect: dragStart ? "none" : "auto" }}
    >
      <div className="grid grid-cols-7" style={{ gap: 1, marginBottom: 6 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "#4B5563", textTransform: "uppercase", letterSpacing: "0.04em", padding: "2px 0" }}>
            {weekdayShort(i)}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7" style={{ gap: 1, background: "var(--color-border)", border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)", overflow: "hidden" }}>
        {days.map((iso) => {
          const entries = dayMap.get(iso) ?? [];
          const inMonth = isSameMonth(iso, monthIso);
          const isToday = iso === today;
          const absentCount = entries.length;
          const lowAvailability = teamSize > 0 && absentCount / teamSize >= 0.4 && absentCount >= 2;
          const coincide = absentCount >= 2;
          const selected = inDragRange(iso);
          const visible = entries.slice(0, 3);
          const extra = entries.length - visible.length;

          return (
            <div
              key={iso}
              onMouseDown={(e) => { e.preventDefault(); setDragStart(iso); setDragEnd(iso); }}
              onMouseEnter={() => { if (dragStart) setDragEnd(iso); }}
              style={{
                minHeight: 92,
                background: selected ? "#2C40FF1f" : inMonth ? "var(--color-surface-elevated)" : "var(--color-surface)",
                padding: "6px 5px",
                display: "flex",
                flexDirection: "column",
                gap: 3,
                cursor: "pointer",
                opacity: inMonth ? 1 : 0.4,
                position: "relative",
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  style={{
                    fontSize: 11, fontWeight: isToday ? 700 : 500,
                    color: isToday ? "#fff" : "var(--color-text-secondary)",
                    background: isToday ? "var(--color-primary)" : "transparent",
                    width: 18, height: 18, borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}
                >
                  {dayNumber(iso)}
                </span>
                {absentCount > 0 && (
                  <span
                    title={coincide ? "Coinciden varios integrantes" : undefined}
                    style={{
                      fontSize: 9, fontWeight: 700, lineHeight: "14px", padding: "0 5px", borderRadius: 999,
                      color: lowAvailability ? "#F87171" : coincide ? "#F59E0B" : "#4B5563",
                      background: lowAvailability ? "#F8717122" : coincide ? "#F59E0B22" : "transparent",
                      border: lowAvailability || coincide ? `1px solid ${lowAvailability ? "#F8717155" : "#F59E0B55"}` : "none",
                    }}
                  >
                    {absentCount} {absentCount === 1 ? "ausente" : "ausentes"}
                  </span>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {visible.map(({ vacation, color }) => (
                  <button
                    key={vacation.id}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); onVacationClick(vacation); }}
                    title={`${vacation.memberName} · ${vacation.status}`}
                    style={{
                      fontSize: 10, fontWeight: 600, textAlign: "left",
                      padding: "2px 5px", borderRadius: 4, color: "#fff",
                      background: color + (vacation.status === "pendiente" ? "55" : "cc"),
                      border: "1px solid " + color,
                      borderStyle: vacation.status === "pendiente" ? "dashed" : "solid",
                      cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                    }}
                  >
                    {vacation.memberName}
                  </button>
                ))}
                {extra > 0 && (
                  <span style={{ fontSize: 9, color: "#4B5563", paddingLeft: 5 }}>+{extra} más</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-4" style={{ marginTop: 10, fontSize: 11, color: "#4B5563" }}>
        <span className="flex items-center gap-1.5"><span style={{ width: 10, height: 10, borderRadius: 3, border: "1px solid #6B7280", background: "#6B7280cc" }} />Aprobada</span>
        <span className="flex items-center gap-1.5"><span style={{ width: 10, height: 10, borderRadius: 3, border: "1px dashed #6B7280", background: "#6B728055" }} />Pendiente de aprobación</span>
        <span className="flex items-center gap-1.5"><span style={{ width: 8, height: 8, borderRadius: 999, background: "#F59E0B" }} />2+ coinciden</span>
        <span className="flex items-center gap-1.5"><span style={{ width: 8, height: 8, borderRadius: 999, background: "#F87171" }} />Baja disponibilidad</span>
        <span>Arrastra sobre los días para crear una solicitud</span>
      </div>
    </div>
  );
}
