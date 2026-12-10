import { describe, expect, it } from "vitest";
import { readAllPages } from "@/lib/paginated-reads.server";

describe("Leitura paginada de vínculos", () => {
  it("busca a página seguinte em vez de descartar registros após os primeiros 1.000", async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => index);
    const result = await readAllPages(async (from, to) => ({ data: rows.slice(from, to + 1), error: null }));
    expect(result).toHaveLength(1001);
    expect(result[1000]).toBe(1000);
  });
  it("interrompe a leitura e informa uma falha da consulta", async () => {
    await expect(readAllPages(async () => ({ data: null, error: { message: "falha" } }))).rejects.toThrow("falha");
  });
});
