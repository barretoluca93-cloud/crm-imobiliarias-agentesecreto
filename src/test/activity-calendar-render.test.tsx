import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ range: vi.fn() }));
vi.mock("@/lib/operations.functions", () => ({ getActivitiesInRangeFn: mocks.range }));

import { ActivityCalendar } from "@/components/ActivityCalendar";

describe("ActivityCalendar", () => {
  it("mostra as atividades do mês, abre ao clicar e cria no dia escolhido", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 18, 10) });
    const visit = {
      id: "a1",
      title: "Visita decorado",
      activity_type: "Visita",
      status: "Pendente",
      lead_id: "l1",
      starts_at: new Date(2026, 11, 18, 15).toISOString(),
    };
    mocks.range.mockResolvedValue({ rows: [visit], access: { canEdit: true, isOwner: true } });
    const onOpen = vi.fn(),
      onCreate = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ActivityCalendar
          workspaceId="w1"
          lookups={{ leads: [{ id: "l1", label: "STJ-0001 — Ana" }], properties: [], brokers: [] }}
          canEdit
          onOpen={onOpen}
          onCreate={onCreate}
        />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Dezembro de 2026")).toBeTruthy();
    const range = mocks.range.mock.calls[0]?.[0].data;
    expect(new Date(range.from).getDate()).toBe(30);
    fireEvent.click(await screen.findByText("Visita decorado"));
    expect(onOpen).toHaveBeenCalledWith(visit);
    fireEvent.click(screen.getByRole("button", { name: "Nova atividade em 20/12/2026" }));
    expect((onCreate.mock.calls[0]?.[0] as Date).getDate()).toBe(20);
    fireEvent.click(screen.getByRole("radio", { name: "Semana" }));
    expect(await screen.findByText(/14 de dez\.? – 20 de dez\.? de 2026/)).toBeTruthy();
    vi.useRealTimers();
  });
});
