"use client";

import { useEffect, useMemo, useState } from "react";
import { TeamMember, Vacation, VacationStatus } from "@/lib/types";
import { addVacation, loadData, loadVacations, removeVacation, updateVacation, VacationInput } from "@/lib/storage";
import { addDays, addMonths, addYears, businessDaysInRange, monthLabel, startOfMonth, startOfWeek, startOfYear, todayISO } from "@/lib/vacationDates";
import SummaryCards from "./SummaryCards";
import FiltersBar from "./FiltersBar";
import ViewHeader, { CalendarViewMode } from "./ViewHeader";
import MonthView from "./MonthView";
import WeekView from "./WeekView";
import YearView from "./YearView";
import VacationModal from "./VacationModal";

type ModalState =
  | { kind: "create"; draftRange: { start: string; end: string } }
  | { kind: "edit"; vacation: Vacation }
  | null;

export default function VacationsPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [vacations, setVacations] = useState<Vacation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mode, setMode] = useState<CalendarViewMode>("mes");
  const [cursor, setCursor] = useState(todayISO());

  const [selectedMemberIds, setSelectedMemberIds] = useState<Set<string> | null>(null);
  const [selectedStatuses, setSelectedStatuses] = useState<Set<VacationStatus>>(new Set(["pendiente", "aprobada"]));

  const [modal, setModal] = useState<ModalState>(null);

  async function refresh() {
    const [team, v] = await Promise.all([loadData(), loadVacations()]);
    setMembers(team.members);
    setVacations(v);
  }

  useEffect(() => {
    Promise.all([loadData(), loadVacations()])
      .then(([team, v]) => {
        setMembers(team.members);
        setVacations(v);
        setLoadError(null);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "No se pudieron cargar las vacaciones");
        setLoading(false);
      });
  }, []);

  const filteredVacations = useMemo(() => {
    return vacations.filter((v) => {
      if (!selectedStatuses.has(v.status)) return false;
      if (selectedMemberIds !== null) {
        if (!v.memberId || !selectedMemberIds.has(v.memberId)) return false;
      }
      return true;
    });
  }, [vacations, selectedMemberIds, selectedStatuses]);

  const membersWithVacations = useMemo(() => {
    const idsWithVacations = new Set(vacations.map((v) => v.memberId).filter((id): id is string => !!id));
    return members.filter((m) => idsWithVacations.has(m.id));
  }, [members, vacations]);

  const periodValue = cursor.slice(0, 7); // "yyyy-mm"

  function handlePeriodChange(yyyyMm: string) {
    setCursor(`${yyyyMm}-01`);
    setMode("mes");
  }

  function nearestVacationStart(memberId: string): string | null {
    const memberVacations = vacations.filter((v) => v.memberId === memberId);
    if (memberVacations.length === 0) return null;
    const today = todayISO();
    const upcoming = memberVacations.filter((v) => v.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (upcoming.length > 0) return upcoming[0].startDate;
    const past = [...memberVacations].sort((a, b) => b.startDate.localeCompare(a.startDate));
    return past[0].startDate;
  }

  function toggleMember(id: string) {
    const isDeselecting = selectedMemberIds !== null && selectedMemberIds.has(id);
    if (isDeselecting) {
      setSelectedMemberIds(null);
      setCursor(todayISO());
      setMode("mes");
      return;
    }

    setSelectedMemberIds(new Set([id]));
    const nearest = nearestVacationStart(id);
    setCursor(nearest ? startOfMonth(nearest) : todayISO());
    setMode("mes");
  }

  function toggleStatus(status: VacationStatus) {
    setSelectedStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
  }

  function handlePrev() {
    if (mode === "mes") setCursor((c) => addMonths(c, -1));
    else if (mode === "semana") setCursor((c) => addDays(startOfWeek(c), -7));
    else setCursor((c) => addYears(c, -1));
  }

  function handleNext() {
    if (mode === "mes") setCursor((c) => addMonths(c, 1));
    else if (mode === "semana") setCursor((c) => addDays(startOfWeek(c), 7));
    else setCursor((c) => addYears(c, 1));
  }

  function handleToday() {
    setCursor(todayISO());
  }

  function handleDaySelect(start: string, end: string) {
    setModal({ kind: "create", draftRange: { start, end } });
  }

  function handleVacationClick(vacation: Vacation) {
    setModal({ kind: "edit", vacation });
  }

  function conflictCountFor(start: string, end: string, excludeId?: string): number {
    const days = new Set(businessDaysInRange(start, end));
    const overlapping = new Set<string>();
    for (const v of vacations) {
      if (v.id === excludeId) continue;
      const vDays = businessDaysInRange(v.startDate, v.endDate);
      if (vDays.some((d) => days.has(d))) overlapping.add(v.memberId ?? v.memberName);
    }
    return overlapping.size;
  }

  async function handleSave(id: string | null, input: VacationInput) {
    if (id) await updateVacation(id, input);
    else await addVacation(input);
    await refresh();
  }

  async function handleDelete(id: string) {
    await removeVacation(id);
    await refresh();
  }

  const label = mode === "mes" ? monthLabel(cursor) : mode === "año" ? cursor.slice(0, 4) : weekRangeLabel(cursor);

  return (
    <div className="max-w-6xl mx-auto px-6" style={{ paddingTop: 32, paddingBottom: 64 }}>
      <div style={{ marginBottom: 24 }}>
        <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--color-primary)", marginBottom: 6 }}>
          Equipo
        </p>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: "var(--color-text-primary)", margin: 0, letterSpacing: "-0.01em" }}>
          Vacaciones del equipo
        </h1>
        <p style={{ fontSize: 14, color: "var(--color-text-secondary)", marginTop: 6 }}>
          Visualiza, planifica y coordina las vacaciones de cada integrante.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center" style={{ padding: "80px 0" }}>
          <div
            style={{
              width: 22, height: 22, border: "2px solid var(--color-border)",
              borderTopColor: "var(--color-primary)", borderRadius: "50%", animation: "spin 0.7s linear infinite",
            }}
          />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      ) : loadError ? (
        <div style={{ padding: "24px", borderRadius: "var(--radius-md)", border: "1px solid #F8717144", background: "#F8717111", color: "#F87171", fontSize: 13 }}>
          {loadError}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <SummaryCards memberCount={members.length} vacations={vacations} />

          <FiltersBar
            members={membersWithVacations}
            selectedMemberIds={selectedMemberIds}
            onToggleMember={toggleMember}
            onSelectAllMembers={() => {
              setSelectedMemberIds(null);
              setCursor(todayISO());
              setMode("mes");
            }}
            selectedStatuses={selectedStatuses}
            onToggleStatus={toggleStatus}
            periodValue={periodValue}
            onPeriodChange={handlePeriodChange}
          />

          <div
            style={{
              background: "var(--color-surface-elevated)",
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-md)",
              padding: 18,
            }}
          >
            <div style={{ marginBottom: 16 }}>
              <ViewHeader
                label={label}
                mode={mode}
                onModeChange={setMode}
                onPrev={handlePrev}
                onNext={handleNext}
                onToday={handleToday}
                onAdd={() => setModal({ kind: "create", draftRange: { start: todayISO(), end: todayISO() } })}
              />
            </div>

            {mode === "mes" && (
              <MonthView
                monthIso={startOfMonth(cursor)}
                vacations={filteredVacations}
                teamSize={members.length}
                onDaySelect={handleDaySelect}
                onVacationClick={handleVacationClick}
              />
            )}
            {mode === "semana" && (
              <WeekView
                weekStartIso={startOfWeek(cursor)}
                vacations={filteredVacations}
                teamSize={members.length}
                onDaySelect={handleDaySelect}
                onVacationClick={handleVacationClick}
              />
            )}
            {mode === "año" && (
              <YearView
                yearIso={startOfYear(cursor)}
                vacations={filteredVacations}
                teamSize={members.length}
                onJumpToMonth={(monthIso) => { setCursor(monthIso); setMode("mes"); }}
              />
            )}
          </div>
        </div>
      )}

      {modal && (
        <VacationModal
          members={members}
          vacation={modal.kind === "edit" ? modal.vacation : null}
          draftRange={modal.kind === "create" ? modal.draftRange : null}
          conflictCount={
            modal.kind === "create"
              ? conflictCountFor(modal.draftRange.start, modal.draftRange.end)
              : conflictCountFor(modal.vacation.startDate, modal.vacation.endDate, modal.vacation.id)
          }
          onClose={() => setModal(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}

function weekRangeLabel(cursor: string): string {
  const start = startOfWeek(cursor);
  const end = addDays(start, 6);
  return `${start.slice(8, 10)}/${start.slice(5, 7)} – ${end.slice(8, 10)}/${end.slice(5, 7)}/${end.slice(0, 4)}`;
}
