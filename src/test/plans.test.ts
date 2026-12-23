import { describe, expect, it } from "vitest";
import { canUseAiAssistant, canUseReports, getPlan, planLimitMessage } from "@/lib/plans";

describe("planos", () => {
  it("Recruta: 1 empreendimento, 50 leads ativos, 2 usuários", () => {
    expect(getPlan("recruta").limits).toEqual({ workspaces: 1, leads: 50, users: 2 });
  });
  it("Agente: 3 empreendimentos, 1.000 leads, 5 usuários", () => {
    expect(getPlan("agente").limits).toEqual({ workspaces: 3, leads: 1000, users: 5 });
  });
  it("Comando é ilimitado", () => {
    expect(getPlan("comando").limits).toEqual({ workspaces: null, leads: null, users: null });
  });
  it("plano desconhecido cai no Recruta", () => {
    expect(getPlan("x").id).toBe("recruta");
  });
  it("Recruta não tem relatórios nem assistente IA", () => {
    expect(canUseReports("recruta")).toBe(false);
    expect(canUseAiAssistant("recruta")).toBe(false);
    expect(canUseReports("agente")).toBe(true);
    expect(canUseAiAssistant("agente")).toBe(false);
    expect(canUseAiAssistant("comando")).toBe(true);
  });
  it("traduz o erro de limite", () => {
    expect(planLimitMessage("PLAN_LIMIT:leads:50")).toContain("até 50 leads");
    expect(planLimitMessage("outro erro")).toBeNull();
  });
});
