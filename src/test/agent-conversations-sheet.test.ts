import { describe, expect, it, vi } from "vitest";
import { conversationsToSheet, type AgentConversation } from "@/lib/agent-conversations";
import { exportConversations } from "@/lib/agent-conversations.server";
import { recordsToCsv } from "@/lib/export-data";

const row = (i: number): AgentConversation =>
  ({
    id: `c${i}`,
    workspace_id: "w",
    lead_id: "l1",
    agent_name: "Agente Secreto",
    external_id: null,
    occurred_at: "2026-12-18T13:30:00Z",
    channel: "WhatsApp",
    conversation: "Cliente: =oi",
    summary: "Quer visitar",
    initial_sentiment: "Neutro",
    final_sentiment: "Positivo",
    improvement_tips: "Enviar fotos",
    resolution: "Visita marcada",
    status: "Resolvida",
    created_at: "",
    updated_at: "",
  }) as AgentConversation;

/** Cliente falso do Supabase que devolve `total` linhas em páginas. */
function fakeDb(total: number) {
  const ranges: [number, number][] = [];
  const db = {
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        gte: () => q,
        lte: () => q,
        or: () => q,
        range: (from: number, to: number) => {
          ranges.push([from, to]);
          return q;
        },
        then: (resolve: (v: unknown) => void) => {
          const [from, to] = ranges.at(-1)!;
          const data = Array.from(
            { length: Math.max(0, Math.min(to, total - 1) - from + 1) },
            (_, k) => row(from + k),
          );
          resolve({ data, count: total, error: null });
        },
      };
      return q;
    },
  };
  return { db: db as never, ranges };
}

describe("planilha das conversas", () => {
  it("usa cabeçalhos em português, nome do lead e o texto completo protegido contra fórmulas", () => {
    const [sheet] = conversationsToSheet([row(1)], () => "STJ-0001 — Ana");
    expect(sheet).toMatchObject({
      Data: "18/12/2026, 10:30",
      Lead: "STJ-0001 — Ana",
      Canal: "WhatsApp",
      "Dicas de melhoria": "Enviar fotos",
      "Conversa completa": "Cliente: =oi",
    });
    const csv = recordsToCsv([sheet!]);
    expect(csv.split("\r\n")[0]).toContain('"Sentimento inicial";"Sentimento final"');
    expect(csv).toContain('"Cliente: =oi"');
  });

  it("exporta todas as páginas até o fim", async () => {
    const { db, ranges } = fakeDb(2300);
    const result = await exportConversations(db, "w", { search: "" });
    expect(result.rows).toHaveLength(2300);
    expect(result.truncated).toBe(false);
    expect(ranges[0]).toEqual([0, 999]);
  });

  it("para em 10.000 linhas e avisa que cortou", async () => {
    const { db } = fakeDb(12000);
    const result = await exportConversations(db, "w", { search: "" });
    expect(result.rows).toHaveLength(10000);
    expect(result.truncated).toBe(true);
  });
});
