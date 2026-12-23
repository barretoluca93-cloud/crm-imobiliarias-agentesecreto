import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useServerFn: () => mocks.ask,
}));
vi.mock("@/lib/assistant.functions", () => ({ askAssistantFn: vi.fn() }));
vi.mock("@/components/WorkspaceProvider", () => ({
  useWorkspace: () => ({
    workspaceId: "b0000000-0000-4000-8000-000000000001",
    workspace: { name: "SkyTower" },
  }),
}));
vi.mock("@/components/PlanGate", () => ({
  PlanGate: ({ children }: { children: React.ReactNode }) => children,
}));

import { Route } from "@/routes/_authenticated/agente";

describe("tela do Assistente", () => {
  it("envia a pergunta, mostra a resposta e o erro quando falha", async () => {
    const Page = Route.options.component as React.ComponentType;
    mocks.ask
      .mockResolvedValueOnce({ reply: "Arraste o cartão na aba Quadro." })
      .mockRejectedValueOnce(new Error("O Assistente de IA faz parte do plano Comando."));
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Como movo um lead de etapa no funil?" }));
    expect(await screen.findByText("Arraste o cartão na aba Quadro.")).toBeTruthy();
    expect(mocks.ask).toHaveBeenCalledWith({
      data: {
        workspaceId: "b0000000-0000-4000-8000-000000000001",
        messages: [{ role: "user", content: "Como movo um lead de etapa no funil?" }],
      },
    });
    fireEvent.change(screen.getByLabelText("Mensagem para o assistente"), {
      target: { value: "E agora?" },
    });
    fireEvent.keyDown(screen.getByLabelText("Mensagem para o assistente"), { key: "Enter" });
    expect((await screen.findByRole("alert")).textContent).toContain("plano Comando");
    expect(mocks.ask.mock.calls[1]?.[0].data.messages).toHaveLength(2);
    expect(mocks.ask.mock.calls[1]?.[0].data.messages.every((m: { role: string }) => m.role === "user")).toBe(true);
  });
});
