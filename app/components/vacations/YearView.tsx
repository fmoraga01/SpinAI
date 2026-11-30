"use client";

import { Vacation } from "@/lib/types";
import { addMonths, businessDaysInRange, dayNumber, isSameMonth, monthGridDays, monthLabel, startOfYear, todayISO } from "@/lib/vacationDates";

interface Props {
  yearIso: string;
  vacations: Vacation[];
  teamSize: number;
  onJumpToMonth: (monthIso: string) => void;
}

function buildDayCounts(vacations: Vacation[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const v of vacations) {
    for (const day of businessDaysInRange(v.startDate, v.endDate)) {
      map.set(day, (map.get(day) ?? 0) + 1);
    }
  }
  return map;
}

function intensityColor(count: number, teamSize: number): string {
  if (count === 0) return "transparent";
  const ratio = teamSize > 0 ? count / teamSize : 0;
  if (ratio >= 0.4 || count >= 4) return "#F87171";
  if (count >= 2) return "#F59E0B";
  return "#2C40FF99";
}

export default function YearView({ yearIso, vacations, teamSize, onJumpToMonth }: Props) {
  const yearStart = startOfYear(yearIso);
  const dayCounts = buildDayCounts(vacations);
  const today = todayISO();
  const months = Array.from({ length: 12 }, (_, i) => addMonths(yearStart, i));

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4" style={{ gap: 14 }}>
      {months.map((monthIso) => {
        const days = monthGridDays(monthIso);
        return (
          <button
            key={monthIso}
            onClick={() => onJumpToMonth(monthIso)}
            style={{
              background: "var(--color-surface-elevated)",
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-md)",
              padding: "10px 10px 12px",
              textAlign: "left",
              cursor: "pointer",
            }}
          >
            <p style={{ fontSize: 12, fontWeight: 700, color: "var(--color-text-primary)", textTransform: "capitalize", margin: "0 0 6px" }}>
              {monthLabel(monthIso)}
            </p>
            <div className="grid grid-cols-7" style={{ gap: 2 }}>
              {days.map((iso) => {
                const inMonth = isSameMonth(iso, monthIso);
                const count = dayCounts.get(iso) ?? 0;
                const isToday = iso === today;
                return (
                  <div
                    key={iso}
                    title={count > 0 ? `${count} ausente${count === 1 ? "" : "s"}` : undefined}
                    style={{
                      aspectRatio: "1",
                      borderRadius: 2,
                      fontSize: 7,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: inMonth ? (count > 0 ? "#fff" : "#4B5563") : "#1f2333",
                      background: inMonth ? intensityColor(count, teamSize) : "transparent",
                      outline: isToday ? "1px solid var(--color-primary)" : "none",
                      opacity: inMonth ? 1 : 0.3,
                    }}
                  >
                    {inMonth ? dayNumber(iso) : ""}
                  </div>
                );
              })}
            </div>
          </button>
        );
      })}
    </div>
  );
}
