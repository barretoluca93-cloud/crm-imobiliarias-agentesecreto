import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import logoFull from "@/assets/agente-secreto-logo.png.asset.json";

export function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void navigate({ to: "/crm", replace: true });
      }
    });
  }, [navigate]);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Informe e-mail e senha.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      toast.error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
      return;
    }
    toast.success("Acesso liberado.");
    void navigate({ to: "/crm", replace: true });
  }

  return (
    <main className="agente-secreto-login flex min-h-screen flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-7xl items-center gap-3 px-6 py-6 sm:px-10">
        <img src={logoFull.url} alt="" width={864} height={686} fetchPriority="high" className="h-14 w-16 object-contain" />
        <span className="text-xl font-bold tracking-tight">Agente Secreto<span className="text-primary">.</span></span>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-6 py-10 sm:px-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20">
        <section className="min-w-0">
          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">Sua operação imobiliária.<br /><span className="text-primary">Uma nova missão.</span></h1>
          <p className="mt-6 max-w-lg text-base leading-8 text-muted-foreground">Leads, equipe e empreendimentos em um só lugar. O CRM imobiliário oferecido como solução extra pelo Agente Secreto.</p>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-border pt-6 text-sm text-muted-foreground"><span>Gestão comercial</span><span>Funis personalizados</span><span>Contas por empreendimento</span></div>
        </section>
        <section aria-labelledby="login-title" className="min-w-0 rounded-2xl border border-border bg-card p-6 sm:p-9">
          <LockKeyhole aria-hidden="true" className="mb-5 h-6 w-6 text-primary" />
          <h2 id="login-title" className="text-2xl font-semibold">Acesse seu CRM</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Use o e-mail e a senha recebidos do Agente Secreto para entrar na sua conta.</p>
          <form onSubmit={(e) => void handleSignIn(e)} className="mt-7 space-y-5">
            <div className="space-y-2"><Label htmlFor="login-email">E-mail</Label><Input id="login-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@imobiliaria.com.br" className="h-12 bg-background" required /></div>
            <div className="space-y-2"><Label htmlFor="login-password">Senha</Label><Input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 bg-background" required /></div>
            <Button type="submit" className="h-12 w-full font-semibold" disabled={busy}>{busy ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : null}{busy ? "Entrando..." : "Entrar"}{!busy ? <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" /> : null}</Button>
          </form>
          <p className="mt-6 border-t border-border pt-5 text-xs leading-6 text-muted-foreground">Ainda não recebeu seu acesso? Fale com o responsável pela entrega da sua conta no Agente Secreto.</p>
        </section>
      </div>
      <footer className="mx-auto w-full max-w-7xl px-6 py-6 text-xs text-muted-foreground sm:px-10">Agente Secreto · CRM para imobiliárias</footer>
    </main>
  );
}
