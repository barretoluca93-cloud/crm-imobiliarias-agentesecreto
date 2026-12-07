import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { removeWorkspace, workspaceRemovalSchema } from "@/lib/workspace-removal";

const input = { workspaceId: "10000000-0000-0000-0000-000000000002", confirmationName: "Residencial Parque" };
describe("Remoção de empreendimento", () => {
  it("remove somente a conta autorizada e envia sua confirmação exata", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ error: null });
    await expect(removeWorkspace({ rpc } as unknown as SupabaseClient<Database>, input)).resolves.toEqual({ deletedId: input.workspaceId });
    expect(rpc).toHaveBeenNthCalledWith(1, "crm_workspace_is_owner", { _workspace_id: input.workspaceId });
    expect(rpc).toHaveBeenNthCalledWith(2, "delete_crm_workspace", { _workspace_id: input.workspaceId, _confirmation_name: "Residencial Parque" });
  });
  it("bloqueia a remoção sem permissão de Proprietário naquela conta", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    await expect(removeWorkspace({ rpc } as unknown as SupabaseClient<Database>, input)).rejects.toThrow("Somente Proprietários");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("não remove quando a verificação de acesso falha", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "denied" } });
    await expect(removeWorkspace({ rpc } as unknown as SupabaseClient<Database>, input)).rejects.toThrow("Somente Proprietários");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("não informa sucesso quando a confirmação é recusada pelo banco", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ error: { message: "wrong name" } });
    await expect(removeWorkspace({ rpc } as unknown as SupabaseClient<Database>, input)).rejects.toThrow("Confira o nome");
  });
  it("exige o identificador da conta e uma confirmação não vazia", () => {
    expect(workspaceRemovalSchema.safeParse({ ...input, confirmationName: "" }).success).toBe(false);
    expect(workspaceRemovalSchema.safeParse({ ...input, workspaceId: "" }).success).toBe(false);
  });
});