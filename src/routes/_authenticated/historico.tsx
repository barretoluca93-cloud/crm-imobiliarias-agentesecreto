import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AuditDialog } from "@/components/AuditDialog";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { auditActorLabel, auditEntityLabel, auditOperationLabel, auditRecordTitle } from "@/lib/audit";
import { accessQueryOptions } from "@/lib/crm-queries";
import { auditOptions } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/historico")({
  head: () => crmHead("Histórico de alterações", "Veja quem alterou leads, imóveis e configurações, inclusive pela API."),
  component: HistoryPage,
});

function HistoryPage() {
  const { workspaceId, workspace } = useWorkspace();
  const { data: access } = useQuery(accessQueryOptions(workspaceId));
  const [page, setPage] = useState(1);
  const [recordId, setRecordId] = useState<string | null>(null);
  const { data, error, isPending } = useQuery({ ...auditOptions(workspaceId, undefined, page), enabled: !!access?.isOwner });
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 50));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-3xl font-semibold">Histórico de alterações</h1>
        <p className="mt-2 text-sm text-muted-foreground">Quem cadastrou, alterou ou excluiu leads, imóveis e configurações de {workspace.name}, inclusive pela API.</p>
      </header>
      {access && !access.isOwner ? <p className="text-sm text-muted-foreground">Somente proprietários podem ver o histórico de alterações.</p> : error ? <p role="alert">{error.message}</p> : isPending ? <p>Carregando histórico...</p> : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Área</TableHead><TableHead>Registro</TableHead><TableHead>Ação</TableHead><TableHead>Por</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {data?.rows.length === 0 ? <TableRow><TableCell colSpan={6} className="py-14 text-center text-muted-foreground">Nenhuma alteração registrada ainda.</TableCell></TableRow> : data?.rows.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="whitespace-nowrap text-sm">{new Date(String(event["created_at"])).toLocaleString("pt-BR")}</TableCell>
                    <TableCell className="text-sm">{auditEntityLabel(event["entity"])}</TableCell>
                    <TableCell className="max-w-56 truncate text-sm">{auditRecordTitle(event)}</TableCell>
                    <TableCell><Badge variant="outline">{auditOperationLabel(event["operation"])}</Badge></TableCell>
                    <TableCell className="max-w-64 truncate text-sm">{auditActorLabel(event)}</TableCell>
                    <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => setRecordId(String(event["record_id"]))}>Ver alterações</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-end gap-2 text-sm">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
            <span>Página {page} de {pages}</span>
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Próxima</Button>
          </div>
        </>
      )}
      <AuditDialog workspaceId={workspaceId} recordId={recordId} onClose={() => setRecordId(null)} />
    </div>
  );
}
