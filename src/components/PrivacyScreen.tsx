import { Link } from "@tanstack/react-router";
import { formatPolicyDate, PRIVACY_POLICY_PATH } from "@/lib/privacy-policy";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { OperationsScreen } from "@/components/OperationsScreen";
import { AuditDialog } from "@/components/AuditDialog";
import { auditActorLabel, auditEntityLabel, auditOperationLabel, auditRecordTitle } from "@/lib/audit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { workspaceQueryOptions } from "@/lib/crm-queries";
import { insightsOptions, auditOptions } from "@/lib/operations-queries";
import { eraseLeadDataFn } from "@/lib/operations.functions";
import { retentionCutoff, lastLeadActivity } from "@/lib/crm-insights";
import { downloadData, recordsToCsv } from "@/lib/export-data";
import type { CrmLeadRow } from "@/lib/crm-constants";
import { exportWorkspaceDataFn } from '@/lib/workspace-export.functions';
export function PrivacyScreen() {
  const { workspaceId, workspace } = useWorkspace();
  const { data: base } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const { data: insights } = useSuspenseQuery(insightsOptions(workspaceId));
  const { data: audit } = useQuery({ ...auditOptions(workspaceId), enabled: base.access.isOwner });
  const queryClient = useQueryClient(), erase = useServerFn(eraseLeadDataFn);
  const exportData = useServerFn(exportWorkspaceDataFn);
  async function exportJson() {
    setBusy(true);
    try { const data = await exportData({data:{workspaceId}}); downloadData(`crm-${workspace.name}.json`,JSON.stringify(data,null,2),'application/json'); }
    catch(error) {toast.error(error instanceof Error?error.message:'Não foi possível exportar.');}
    finally {setBusy(false);}
  }
  const [target, setTarget] = useState<CrmLeadRow | null>(null), [confirmation, setConfirmation] = useState(""), [busy, setBusy] = useState(false), [auditId, setAuditId] = useState<string | null>(null);
  if (!base.access.isOwner) return <p className="text-muted-foreground">Área exclusiva dos Proprietários deste empreendimento.</p>;
  const cutoff = retentionCutoff(new Date(), workspace.retention_months);
  const candidates = base.leads.filter((lead) => lastLeadActivity(lead, insights.activities) <= cutoff);
  return <div className="mx-auto max-w-[1500px] space-y-5"><div><h1 className="text-3xl font-semibold">Privacidade & LGPD</h1><p className="mt-2 text-sm text-muted-foreground">Texto público da <Link to={PRIVACY_POLICY_PATH} target="_blank" className="font-medium text-primary hover:underline">Política de Privacidade</Link>, versão de {formatPolicyDate()}. Todo usuário aceita essa versão ao criar a conta ou no primeiro acesso depois de uma mudança.</p></div><Tabs defaultValue="retencao"><TabsList className="flex h-auto flex-wrap justify-start"><TabsTrigger value="retencao">Retenção</TabsTrigger><TabsTrigger value="consentimentos">Consentimentos</TabsTrigger><TabsTrigger value="solicitacoes">Solicitações</TabsTrigger><TabsTrigger value="alteracoes">Alterações</TabsTrigger><TabsTrigger value="exportacao">Exportação & Política</TabsTrigger></TabsList>
    <TabsContent value="retencao" className="space-y-4 pt-4"><div className="border-b border-border pb-4"><h2 className="text-lg font-semibold">Revisão de leads inativos</h2><p className="mt-2 text-sm text-muted-foreground">Prazo: {workspace.retention_months} meses sem atividade · última atividade até {cutoff.split('-').reverse().join('/')} · {candidates.length} leads para revisão.</p></div><div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Lead</TableHead><TableHead>Última atividade</TableHead><TableHead>Etapa</TableHead><TableHead>Próxima ação</TableHead><TableHead /></TableRow></TableHeader><TableBody>{candidates.map((lead) => <TableRow key={lead.id}><TableCell>{lead.code} — {lead.nome}</TableCell><TableCell>{lastLeadActivity(lead, insights.activities)}</TableCell><TableCell>{lead.etapa_funil}</TableCell><TableCell>{lead.proxima_acao} {lead.data_proxima_acao}</TableCell><TableCell><Button variant="outline" size="sm" onClick={() => { setConfirmation(""); setTarget(lead); }}><Trash2 className="mr-2 h-4 w-4" />Eliminar dados</Button></TableCell></TableRow>)}{candidates.length === 0 ? <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">Nenhum lead precisa de revisão.</TableCell></TableRow> : null}</TableBody></Table></div></TabsContent>
    <TabsContent value="consentimentos"><OperationsScreen resource="consentimentos" /></TabsContent><TabsContent value="solicitacoes"><OperationsScreen resource="solicitacoes" /></TabsContent>
    <TabsContent value="alteracoes" className="pt-4"><Table><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Cadastro</TableHead><TableHead>Ação</TableHead><TableHead>Por</TableHead><TableHead /></TableRow></TableHeader><TableBody>{audit?.rows.map((event) => <TableRow key={event.id}><TableCell>{new Date(String(event['created_at'])).toLocaleString('pt-BR')}</TableCell><TableCell>{auditEntityLabel(event['entity'])} · {auditRecordTitle(event)}</TableCell><TableCell>{auditOperationLabel(event['operation'])}</TableCell><TableCell>{auditActorLabel(event)}</TableCell><TableCell><Button variant="outline" size="sm" onClick={() => setAuditId(String(event['record_id']))}>Ver alterações</Button></TableCell></TableRow>)}</TableBody></Table></TabsContent>
    <TabsContent value="exportacao" className="space-y-6 pt-4"><section className="space-y-3 border-b border-border pb-6"><h2 className="text-lg font-semibold">Exportação do empreendimento</h2><div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => downloadData(`leads-${workspace.name}.csv`, recordsToCsv(base.leads as unknown as Record<string, unknown>[]), 'text/csv;charset=utf-8')}><Download className="mr-2 h-4 w-4" />Leads em CSV</Button><Button variant="outline" disabled={busy} onClick={() => void exportJson()}><Download className="mr-2 h-4 w-4" />Dados do empreendimento em JSON</Button></div></section><section className="space-y-3"><h2 className="text-lg font-semibold">Política de retenção</h2><p className="text-sm text-muted-foreground">Leads sem atividade há dois meses entram em revisão. A eliminação depende de confirmação do Proprietário e de avaliação das obrigações legais e contratuais; não é automática.</p><h2 className="pt-3 text-lg font-semibold">Backups do Lovable Cloud</h2><p className="text-sm text-muted-foreground">O Lovable Cloud oferece backups diários do banco, com retenção de aproximadamente 14 dias. Fotos, vídeos e documentos não estão incluídos nos backups do banco. A disponibilidade de cada cópia deve ser conferida em Mais → Banco de dados → Gerenciar → Backups.</p></section></TabsContent>
  </Tabs>
  <Dialog open={!!target} onOpenChange={(open) => { if (!open && !busy) setTarget(null); }}><DialogContent><DialogHeader><DialogTitle>Eliminar dados de {target?.nome}</DialogTitle><DialogDescription>Esta ação remove permanentemente o lead, suas atividades, propostas, consentimentos, solicitações e histórico de alterações nesta conta. Verifique antes se há obrigação legal de retenção.</DialogDescription></DialogHeader><Label htmlFor="erase-confirmation">Digite o nome exato do lead</Label><Input id="erase-confirmation" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} disabled={busy} /><DialogFooter><Button variant="outline" disabled={busy} onClick={() => setTarget(null)}>Cancelar</Button><Button variant="destructive" disabled={busy || !target || confirmation !== target.nome} onClick={async () => { if (!target) return; setBusy(true); try { await erase({ data: { workspaceId, leadId: target.id, confirmationName: confirmation } }); setTarget(null); await queryClient.invalidateQueries({ queryKey: ['crm'] }); toast.success('Dados eliminados.'); } catch (err) { toast.error(err instanceof Error ? err.message : 'Não foi possível eliminar os dados.'); } finally { setBusy(false); } }}><Trash2 className="mr-2 h-4 w-4" />Eliminar definitivamente</Button></DialogFooter></DialogContent></Dialog>
  <AuditDialog workspaceId={workspaceId} recordId={auditId} onClose={() => setAuditId(null)} />
  </div>;
}