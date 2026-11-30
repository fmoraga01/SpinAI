// Utilidades de fecha compartidas por las vistas del calendario de vacaciones.
// Todas las fechas se manejan como strings ISO "yyyy-mm-dd" (sin hora) para
// evitar desfases de zona horaria al comparar/formatear.

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISO(s: string): Date {
  return new Date(s + "T12:00:00");
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function isBusinessDay(iso: string): boolean {
  const day = parseISO(iso).getDay();
  return day !== 0 && day !== 6;
}

// Días hábiles (lunes a viernes) entre start y end, ambos incluidos.
export function businessDaysInRange(start: string, end: string): string[] {
  if (end < start) return [];
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    if (isBusinessDay(cur)) out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

// Cantidad de días hábiles — usado tanto server-side (app/api/team/vacations,
// para calcular business_days al guardar) como client-side (preview en vivo
// del formulario de alta/edición).
export function countBusinessDays(start: string, end: string): number {
  return businessDaysInRange(start, end).length;
}

export function startOfMonth(iso: string): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function endOfMonth(iso: string): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

// Lunes de la semana que contiene `iso`.
export function startOfWeek(iso: string): string {
  const d = parseISO(iso);
  const dow = d.getDay(); // 0=domingo
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return toISO(d);
}

export function startOfYear(iso: string): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), 0, 1));
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + months, 1));
}

export function addYears(iso: string, years: number): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear() + years, d.getMonth(), 1));
}

export function todayISO(): string {
  return toISO(new Date());
}

const MONTH_NAMES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const WEEKDAY_SHORT = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

export function monthLabel(iso: string): string {
  const d = parseISO(iso);
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export function weekdayShort(index0Mon: number): string {
  return WEEKDAY_SHORT[index0Mon];
}

export function dayNumber(iso: string): number {
  return parseISO(iso).getDate();
}

export function isSameMonth(iso: string, refIso: string): boolean {
  const a = parseISO(iso);
  const b = parseISO(refIso);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function formatRangeShort(start: string, end: string): string {
  const s = parseISO(start);
  const e = parseISO(end);
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (start === end) return s.toLocaleDateString("es-CL", { day: "numeric", month: "long" });
  if (sameMonth) {
    return `${s.getDate()} – ${e.toLocaleDateString("es-CL", opts)}`;
  }
  return `${s.toLocaleDateString("es-CL", opts)} – ${e.toLocaleDateString("es-CL", opts)}`;
}

// Devuelve las 42 celdas (6 semanas x 7 días) que cubren el mes de `monthIso`,
// empezando siempre un lunes, para un grid mensual estable.
export function monthGridDays(monthIso: string): string[] {
  const firstOfMonth = startOfMonth(monthIso);
  const gridStart = startOfWeek(firstOfMonth);
  const days: string[] = [];
  let cur = gridStart;
  for (let i = 0; i < 42; i++) {
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return days;
}

export function weekDays(weekStartIso: string): string[] {
  const days: string[] = [];
  let cur = weekStartIso;
  for (let i = 0; i < 7; i++) {
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return days;
}
