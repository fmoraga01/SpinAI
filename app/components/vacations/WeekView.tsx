"use client";

import { useState } from "react";
import { Vacation } from "@/lib/types";
import { colorForMember } from "@/lib/vacationColors";
import { businessDaysInRange, dayNumber, isBusinessDay, todayISO, weekDays, weekdayShort } from "@/lib/vacationDates";

interface DayEntry {
  vacation: Vacation;
  color: string;
}

interface Props {
  weekStartIso: string;
  vacations: Vacation[];
  onDaySelect: (startIso: string, endIso: string) => void;
  onVacationClick: (vacation: Vacation) => void;
}

// 3+ ausencias el mismo día se marcan como baja disponibilidad, sin importar
// el tamaño del equipo (un % del total casi nunca se alcanzaba en la práctica).
const LOW_AVAILABILITY_THRESHOLD = 3;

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

export default function WeekView({ weekStartIso, vacations, onDaySelect, onVacationClick }: Props) {
  const [dragStart, setDragStart] = useState<string | null>(null);
  const [dragEnd, setDragEnd] = useState<string | null>(null);

  const days = weekDays(weekStartIso);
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
    <div onMouseUp={finishDrag} onMouseLeave={() => { if (dragStart) finishDrag(); }}>
      <div className="grid grid-cols-7" style={{ gap: 8 }}>
        {days.map((iso) => {
          const entries = dayMap.get(iso) ?? [];
          const weekend = !isBusinessDay(iso);
          const isToday = iso === today;
          const selected = inDragRange(iso);
          const absentCount = entries.length;
          const lowAvailability = absentCount >= LOW_AVAILABILITY_THRESHOLD;
          const coincide = absentCount >= 2;

          return (
            <div
              key={iso}
              onMouseDown={(e) => { if (weekend) return; e.preventDefault(); setDragStart(iso); setDragEnd(iso); }}
              onMouseEnter={() => { if (dragStart && !weekend) setDragEnd(iso); }}
              style={{
                minHeight: 220,
                background: selected ? "#2C40FF1f" : weekend ? "var(--color-surface)" : "var(--color-surface-elevated)",
                border: "1px solid " + (isToday ? "#2C40FF55" : "var(--color-border)"),
                borderRadius: "var(--radius-md)",
                padding: "8px 8px",
                opacity: weekend ? 0.55 : 1,
                cursor: weekend ? "default" : "pointer",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p style={{ fontSize: 10, fontWeight: 600, color: "#4B5563", textTransform: "uppercase", margin: 0, letterSpacing: "0.04em" }}>
                    {weekdayShort(days.indexOf(iso))}
                  </p>
                  <p style={{ fontSize: 15, fontWeight: 700, color: isToday ? "var(--color-primary)" : "var(--color-text-primary)", margin: 0 }}>
                    {dayNumber(iso)}
                  </p>
                </div>
                {absentCount > 0 && (
                  <span
                    style={{
                      fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 999,
                      color: lowAvailability ? "#F87171" : coincide ? "#F59E0B" : "#4B5563",
                      background: lowAvailability ? "#F8717122" : coincide ? "#F59E0B22" : "transparent",
                    }}
                  >
                    {absentCount}
                  </span>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
                {entries.map(({ vacation, color }) => (
                  <button
                    key={vacation.id}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); onVacationClick(vacation); }}
                    style={{
                      fontSize: 11, fontWeight: 600, textAlign: "left", color: "#fff",
                      padding: "4px 6px", borderRadius: 4,
                      background: color + "cc",
                      border: "1px solid " + color,
                      cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                    }}
                  >
                    {vacation.memberName}
                  </button>
                ))}
                {!weekend && entries.length === 0 && (
                  <p style={{ fontSize: 11, color: "#374151", margin: "4px 0 0" }}>—</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
