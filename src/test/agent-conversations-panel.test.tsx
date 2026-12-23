import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ list: vi.fn(), exportAll: vi.fn(), download: vi.fn() }));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useServerFn: (fn: string) =>
    fn === "list" ? mocks.list : fn === "export" ? mocks.exportAll : vi.fn(),
}));
vi.mock("@/lib/agent-conversations.functions", () => ({
  listAgentConversationsFn: "list",
  exportAgentConversationsFn: "export",
  getAgentConversationFn: "get",
  saveAgentConversationFn: "save",
  deleteAgentConversationFn: "delete",
}));
vi.mock("@/lib/crm.functions", () => ({ getWorkspaceDataFn: vi.fn() }));
vi.mock("@/lib/export-data", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  downloadData: mocks.download,
}));
vi.mock("@/components/WorkspaceProvider", () => ({
  useWorkspace: () => ({ workspaceId: "w1", workspace: { name: "SkyTower" } }),
}));

import { AgentConversationsPanel } from "@/components/AgentConversationsPanel";
import { workspaceQueryOptions } from "@/lib/crm-queries";

const conv = {
  id: "c1",
  workspace_id: "w1",
  lead_id: "l1",
  agent_name: "Agente Secreto",
  external_id: "wa-1",
  occurred_at: "2026-12-18T13:30:00Z",
  channel: "WhatsApp",
  summary: "Quer visitar",
  initial_sentiment: "Neutro",
  final_sentiment: "Positivo",
  improvement_tips: "Enviar fotos",
  resolution: "Visita marcada",
  status: "Resolvida",
  created_at: "",
  updated_at: "",
};

describe("planilha de conversas no app", () => {
  it("mostra todas as colunas e exporta o CSV", async () => {
    mocks.list.mockResolvedValue({
      rows: [conv],
      total: 1,
      limit: 25,
      offset: 0,
      has_more: false,
      access: { canRead: true, canEdit: true, canDelete: true },
    });
    mocks.exportAll.mockResolvedValue({
      rows: [{ ...conv, conversation: "Cliente: oi" }],
      truncated: false,
    });
    const client = new QueryClient();
    client.setQueryData(workspaceQueryOptions("w1").queryKey, {
      leads: [{ id: "l1", code: "STJ-0001", nome: "Ana" }],
    } as never);
    render(
      <QueryClientProvider client={client}>
        <AgentConversationsPanel />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Enviar fotos")).toBeTruthy();
    for (const header of ["ID externo", "Sentimento inicial", "Dicas de melhoria", "Resolução"])
      expect(screen.getByRole("columnheader", { name: header })).toBeTruthy();
    expect(screen.getByText("STJ-0001 — Ana")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Exportar planilha/ }));
    await vi.waitFor(() => expect(mocks.download).toHaveBeenCalled());
    const [filename, csv] = mocks.download.mock.calls[0]!;
    expect(filename).toMatch(/^conversas-do-agente-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(csv).toContain('"STJ-0001 — Ana"');
    expect(csv).toContain('"Cliente: oi"');
    expect(mocks.exportAll).toHaveBeenCalledWith({ data: { workspaceId: "w1", search: "" } });
  });
});
