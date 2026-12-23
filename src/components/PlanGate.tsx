import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";
import type { ReactNode } from "react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import { accountPlanQueryOptions } from "@/lib/crm-queries";
import { getPlan, type PlanId } from "@/lib/plans";

export function PlanGate({ allowed, feature, children, availableIn = "nos planos Agente e Comando" }: { allowed: (plan: PlanId) => boolean; feature: string; children: ReactNode; availableIn?: string }) {
  const { workspaceId } = useWorkspace();
  const { data, isPending } = useQuery(accountPlanQueryOptions(workspaceId));
  if (isPending) return null;
  const plan = getPlan(data?.plan);
  if (allowed(plan.id)) return <>{children}</>;
  return (
    <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-8 text-center">
      <LockKeyhole aria-hidden="true" className="mx-auto mb-4 h-8 w-8 text-primary" />
      <h1 className="text-2xl font-semibold">{feature} não está no plano {plan.name}</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">Disponível {availableIn}. Fale com o Agente Secreto para mudar de plano.</p>
      <Button asChild className="mt-6"><Link to="/plano">Ver planos</Link></Button>
    </div>
  );
}
