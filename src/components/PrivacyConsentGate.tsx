import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  formatPolicyDate,
  PRIVACY_POLICY_PATH,
  privacyAcceptanceMetadata,
} from "@/lib/privacy-policy";

/**
 * Pede o aceite da versão atual da política para quem entrou sem tê-la aceitado
 * (contas antigas, convidados ou quando a política muda). O aceite fica nos metadados do usuário.
 */
export function PrivacyConsentGate({
  accepted,
  onSignOut,
}: {
  accepted: boolean;
  onSignOut: () => void;
}) {
  const [done, setDone] = useState(accepted);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  if (done) return null;

  async function accept() {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ data: privacyAcceptanceMetadata() });
    setBusy(false);
    if (error) {
      toast.error("Não foi possível registrar o aceite. Tente novamente.");
      return;
    }
    setDone(true);
    toast.success("Aceite registrado.");
  }

  return (
    <Dialog open>
      <DialogContent
        className="max-w-lg [&>button]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <ShieldCheck aria-hidden="true" className="mb-1 h-6 w-6 text-primary" />
          <DialogTitle>Política de Privacidade</DialogTitle>
          <DialogDescription className="leading-6">
            Para continuar usando o CRM, leia e aceite a Política de Privacidade e Proteção de Dados
            (versão de {formatPolicyDate()}). Ela explica quais dados guardamos, para quê, com quem
            compartilhamos e como exercer seus direitos pela LGPD.
          </DialogDescription>
        </DialogHeader>
        <Link
          to={PRIVACY_POLICY_PATH}
          target="_blank"
          className="text-sm font-semibold text-primary hover:underline"
        >
          Ler a política completa
        </Link>
        <div className="flex items-start gap-3">
          <Checkbox
            id="gate-accept-privacy"
            checked={checked}
            onCheckedChange={(v) => setChecked(v === true)}
            className="mt-0.5"
          />
          <Label htmlFor="gate-accept-privacy" className="font-normal leading-6">
            Li e aceito a Política de Privacidade e Proteção de Dados.
          </Label>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onSignOut} disabled={busy}>
            Sair
          </Button>
          <Button onClick={() => void accept()} disabled={!checked || busy}>
            {busy ? "Registrando..." : "Aceitar e continuar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
