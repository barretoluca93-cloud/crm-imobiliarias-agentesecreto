import { OperationsScreen } from "@/components/OperationsScreen";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function WorkspacePropertiesDialog({ open, onOpenChange, workspaceName }: { open: boolean; onOpenChange: (open: boolean) => void; workspaceName: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] w-[calc(100vw-2rem)] max-w-[1400px] flex-col overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-6 py-5 pr-12">
          <DialogTitle>Imóveis de {workspaceName}</DialogTitle>
          <DialogDescription>Cadastre e gerencie as unidades deste empreendimento, incluindo características, disponibilidade e arquivos.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto px-4 py-5 sm:px-6">
          {open ? <OperationsScreen resource="imoveis" embedded /> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
