import { describe, expect, it } from "vitest";
import { businessDaysInRange, countBusinessDays, monthGridDays, startOfWeek } from "./vacationDates";

describe("businessDaysInRange / countBusinessDays", () => {
  it("counts a single weekday as 1 día hábil", () => {
    // 2026-11-30 es lunes
    expect(countBusinessDays("2026-11-30", "2026-11-30")).toBe(1);
  });

  it("excludes sábado y domingo de un rango que los cruza", () => {
    // lunes 2026-11-30 a domingo 2026-12-06: deben contar 5 (lun-vie)
    expect(countBusinessDays("2026-11-30", "2026-12-06")).toBe(5);
  });

  it("devuelve 0 para un rango que cae completo en fin de semana", () => {
    // sábado 2026-12-05 a domingo 2026-12-06
    expect(countBusinessDays("2026-12-05", "2026-12-06")).toBe(0);
  });

  it("devuelve 0 cuando la fecha de término es anterior a la de inicio", () => {
    expect(countBusinessDays("2026-12-05", "2026-11-30")).toBe(0);
  });

  it("incluye ambos extremos del rango", () => {
    const days = businessDaysInRange("2026-11-30", "2026-12-02");
    expect(days).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
  });
});

describe("monthGridDays", () => {
  it("siempre empieza en lunes y cubre 42 días", () => {
    const days = monthGridDays("2026-11-15");
    expect(days).toHaveLength(42);
    expect(days[0]).toBe(startOfWeek(days[0]));
  });
});
