export type CalendarView = "mes" | "semana";

export const WEEKDAY_LABELS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;

/** Data local no formato AAAA-MM-DD. */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Segunda-feira da semana da data (semana começa na segunda). */
export function startOfWeek(date: Date): Date {
  const weekday = (date.getDay() + 6) % 7;
  return addDays(date, -weekday);
}

/** Dias exibidos na visão escolhida: 6 semanas para o mês, 7 dias para a semana. */
export function visibleDays(view: CalendarView, anchor: Date): Date[] {
  const first =
    view === "mes"
      ? startOfWeek(new Date(anchor.getFullYear(), anchor.getMonth(), 1))
      : startOfWeek(anchor);
  return Array.from({ length: view === "mes" ? 42 : 7 }, (_, i) => addDays(first, i));
}

/** Intervalo [from, to) em ISO para buscar as atividades dos dias visíveis. */
export function visibleRange(view: CalendarView, anchor: Date): { from: string; to: string } {
  const days = visibleDays(view, anchor);
  return { from: days[0]!.toISOString(), to: addDays(days[days.length - 1]!, 1).toISOString() };
}

export function shiftAnchor(view: CalendarView, anchor: Date, step: number): Date {
  return view === "mes"
    ? new Date(anchor.getFullYear(), anchor.getMonth() + step, 1)
    : addDays(anchor, step * 7);
}

export function periodTitle(view: CalendarView, anchor: Date): string {
  if (view === "mes") {
    const title = anchor.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return title.charAt(0).toUpperCase() + title.slice(1);
  }
  const days = visibleDays("semana", anchor);
  const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  return `${fmt(days[0]!)} – ${fmt(days[6]!)} de ${days[6]!.getFullYear()}`;
}

/** Agrupa atividades pelo dia local de início, em ordem de horário. */
export function groupByDay<T extends { [key: string]: unknown }>(
  rows: readonly T[],
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  const sorted = [...rows]
    .filter((r) => typeof r["starts_at"] === "string")
    .sort((a, b) => String(a["starts_at"]).localeCompare(String(b["starts_at"])));
  for (const row of sorted) {
    const key = dayKey(new Date(String(row["starts_at"])));
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

/** Valor inicial de "Início" (datetime-local) ao criar uma atividade clicando num dia. */
export function defaultStartForDay(day: Date, now = new Date()): string {
  const hour = dayKey(day) === dayKey(now) ? Math.min(now.getHours() + 1, 23) : 9;
  return `${dayKey(day)}T${String(hour).padStart(2, "0")}:00`;
}
