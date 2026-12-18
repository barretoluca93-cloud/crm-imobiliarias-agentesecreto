import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  dayKey,
  groupByDay,
  periodTitle,
  shiftAnchor,
  visibleDays,
  visibleRange,
  WEEKDAY_LABELS,
  type CalendarView,
} from "@/lib/activity-calendar";
import { text, type Lookups, type RecordRow } from "@/lib/operations";
import { getActivitiesInRangeFn } from "@/lib/operations.functions";

const MAX_CHIPS_PER_DAY = 3;

function statusClass(row: RecordRow): string {
  const status = text(row, "status");
  if (status === "Concluída") return "bg-muted text-muted-foreground line-through";
  if (status === "Cancelada") return "bg-muted/60 text-muted-foreground/70 line-through";
  return "bg-primary/10 text-foreground hover:bg-primary/20";
}

function timeLabel(row: RecordRow): string {
  return new Date(text(row, "starts_at")).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ActivityCalendar({
  workspaceId,
  lookups,
  canEdit,
  onOpen,
  onCreate,
}: {
  workspaceId: string;
  lookups: Lookups;
  canEdit: boolean;
  onOpen: (row: RecordRow) => void;
  onCreate: (start: Date) => void;
}) {
  const [view, setView] = useState<CalendarView>("mes");
  const [anchor, setAnchor] = useState(() => new Date());
  const range = visibleRange(view, anchor);
  const { data, isFetching, isError } = useQuery({
    queryKey: ["crm", "activities-range", workspaceId, range.from, range.to],
    queryFn: () => getActivitiesInRangeFn({ data: { workspaceId, ...range } }),
    placeholderData: (previous) => previous,
  });
  const days = visibleDays(view, anchor);
  const byDay = useMemo(() => groupByDay(data?.rows ?? []), [data]);
  const today = dayKey(new Date());
  const leadName = (row: RecordRow) =>
    lookups.leads
      .find((l) => l.id === text(row, "lead_id"))
      ?.label.split(" — ")
      .slice(1)
      .join(" — ");

  function chip(row: RecordRow, compact: boolean) {
    const lead = leadName(row);
    return (
      <button
        key={row.id}
        type="button"
        onClick={() => onOpen(row)}
        title={[timeLabel(row), text(row, "activity_type"), text(row, "title"), lead]
          .filter(Boolean)
          .join(" · ")}
        className={`block w-full rounded px-1.5 py-1 text-left text-xs transition-colors ${statusClass(row)}`}
      >
        <span className="font-medium tabular-nums">{timeLabel(row)}</span>{" "}
        <span className={compact ? "" : "font-medium"}>{text(row, "title")}</span>
        {!compact ? (
          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
            {[text(row, "activity_type"), lead].filter(Boolean).join(" · ")}
          </span>
        ) : null}
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Período anterior"
          onClick={() => setAnchor((a) => shiftAnchor(view, a, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="outline" onClick={() => setAnchor(new Date())}>
          Hoje
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Próximo período"
          onClick={() => setAnchor((a) => shiftAnchor(view, a, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <h2 className="ml-1 text-lg font-semibold" aria-live="polite">
          {periodTitle(view, anchor)}
        </h2>
        {isFetching ? <span className="text-xs text-muted-foreground">Carregando…</span> : null}
        <ToggleGroup
          type="single"
          variant="outline"
          value={view}
          onValueChange={(v) => {
            if (v) setView(v as CalendarView);
          }}
          className="ml-auto"
          aria-label="Visão do calendário"
        >
          <ToggleGroupItem value="mes">Mês</ToggleGroupItem>
          <ToggleGroupItem value="semana">Semana</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {isError ? (
        <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">
          Não foi possível carregar a agenda deste período.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <div className="grid min-w-[720px] grid-cols-7">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="border-b border-border px-2 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {label}
            </div>
          ))}
          {days.map((day) => {
            const key = dayKey(day);
            const rows = byDay.get(key) ?? [];
            const outside = view === "mes" && day.getMonth() !== anchor.getMonth();
            const shown = view === "mes" ? rows.slice(0, MAX_CHIPS_PER_DAY) : rows;
            return (
              <div
                key={key}
                className={`group flex flex-col gap-1 border-b border-r border-border p-1.5 [&:nth-child(7n)]:border-r-0 ${view === "mes" ? "min-h-28" : "min-h-80"} ${outside ? "bg-muted/30" : ""}`}
                aria-label={`${day.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}, ${rows.length} atividades`}
                role="group"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs ${key === today ? "bg-primary font-semibold text-primary-foreground" : outside ? "text-muted-foreground/70" : "text-muted-foreground"}`}
                  >
                    {view === "semana"
                      ? day.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
                      : day.getDate()}
                  </span>
                  {canEdit ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
                      aria-label={`Nova atividade em ${day.toLocaleDateString("pt-BR")}`}
                      onClick={() => onCreate(day)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
                {shown.map((row) => chip(row, view === "mes"))}
                {rows.length > shown.length ? (
                  <button
                    type="button"
                    className="px-1.5 text-left text-xs font-medium text-primary hover:underline"
                    onClick={() => {
                      setView("semana");
                      setAnchor(day);
                    }}
                  >
                    +{rows.length - shown.length} mais
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {!isFetching && (data?.rows.length ?? 0) === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays aria-hidden="true" className="h-4 w-4" />
          Nenhuma atividade neste período.
        </p>
      ) : null}
    </div>
  );
}
