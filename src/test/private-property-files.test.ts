import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { downloadPrivatePropertyFile } from "@/lib/private-property-files";

describe("Downloads privados de imóveis", () => {
  it("verifica o acesso em cada download, inclusive após revogação", async () => {
    const blob = new Blob(["private file"]);
    const download = vi.fn().mockResolvedValueOnce({ data: blob, error: null }).mockResolvedValueOnce({ data: null, error: { message: "internal storage policy" } });
    const client = { storage: { from: vi.fn(() => ({ download })) } } as unknown as SupabaseClient<Database>;
    expect(await downloadPrivatePropertyFile(client, "workspace/property/file.pdf")).toBe(blob);
    await expect(downloadPrivatePropertyFile(client, "workspace/property/file.pdf")).rejects.toThrow("Verifique seu acesso ao empreendimento.");
    expect(download).toHaveBeenCalledTimes(2);
    expect(download).toHaveBeenNthCalledWith(2, "workspace/property/file.pdf", { cacheNonce: expect.any(String) }, { cache: "no-store" });
    expect(download.mock.calls[0]?.[1]).not.toEqual(download.mock.calls[1]?.[1]);
  });
});