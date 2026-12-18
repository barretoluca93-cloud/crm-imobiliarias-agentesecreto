import { describe, expect, it } from "vitest";
import {
  dayKey,
  defaultStartForDay,
  groupByDay,
  periodTitle,
  shiftAnchor,
  startOfWeek,
  visibleDays,
  visibleRange,
} from "@/lib/activity-calendar";

describe("calendário da agenda", () => {
  it("monta o mês em 6 semanas começando na segunda", () => {
    const days = visibleDays("mes", new Date(2026, 11, 18));
    expect(days).toHaveLength(42);
    expect(dayKey(days[0]!)).toBe("2026-11-30");
    expect(days[0]!.getDay()).toBe(1);
    expect(days.some((d) => dayKey(d) === "2026-12-31")).toBe(true);
  });

  it("monta a semana de segunda a domingo, inclusive quando a data é domingo", () => {
    expect(dayKey(startOfWeek(new Date(2026, 11, 20)))).toBe("2026-12-14");
    expect(visibleDays("semana", new Date(2026, 11, 18)).map(dayKey)).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
  });

  it("busca do primeiro ao dia seguinte ao último visível", () => {
    const range = visibleRange("semana", new Date(2026, 11, 18));
    expect(Date.parse(range.to) - Date.parse(range.from)).toBe(7 * 86_400_000);
    expect(new Date(range.from).getDate()).toBe(14);
  });

  it("avança por mês ou por semana", () => {
    expect(dayKey(shiftAnchor("mes", new Date(2026, 0, 31), 1))).toBe("2026-02-01");
    expect(dayKey(shiftAnchor("semana", new Date(2026, 11, 28), 1))).toBe("2027-01-04");
    expect(periodTitle("mes", new Date(2026, 11, 1))).toBe("Dezembro de 2026");
  });

  it("agrupa por dia local em ordem de horário e ignora início vazio", () => {
    const a = { id: "a", starts_at: new Date(2026, 11, 18, 15).toISOString() };
    const b = { id: "b", starts_at: new Date(2026, 11, 18, 9).toISOString() };
    const c = { id: "c", starts_at: null };
    const groups = groupByDay([a, b, c]);
    expect(groups.get("2026-12-18")?.map((r) => r.id)).toEqual(["b", "a"]);
    expect(groups.size).toBe(1);
  });

  it("sugere 9h em outros dias e a próxima hora hoje", () => {
    const now = new Date(2026, 11, 18, 14, 30);
    expect(defaultStartForDay(new Date(2026, 11, 20), now)).toBe("2026-12-20T09:00");
    expect(defaultStartForDay(new Date(2026, 11, 18), now)).toBe("2026-12-18T15:00");
  });
});
