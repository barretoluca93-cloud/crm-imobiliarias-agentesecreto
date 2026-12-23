import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import logoFull from "@/assets/agente-secreto-logo.png.asset.json";

export const Route = createFileRoute("/redefinir-senha")({
  ssr: false,
  head: () => ({
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", type: "image/png", href: "/agente-secreto-icon.png" },
    ],
    meta: [
      { title: "Redefinir senha — Agente Secreto CRM" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

/** Destination of the password-recovery e-mail: the link signs the user in, and this page sets the new password. */
function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let settled = false;
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        session &&
        (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION")
      ) {
        settled = true;
        setStatus("ready");
      }
    });
    // The session from the e-mail link can take a moment to be read from the address bar.
    const timer = window.setTimeout(() => {
      void supabase.auth.getSession().then(({ data }) => {
        if (!settled) setStatus(data.session ? "ready" : "invalid");
      });
    }, 1500);
    return () => {
      listener.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 6) {
      toast.error("A nova senha precisa ter ao menos 6 caracteres.");
      return;
    }
    if (password !== confirmation) {
      toast.error("As senhas não são iguais.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes("different from the old")
          ? "Escolha uma senha diferente da anterior."
          : "Não foi possível salvar a nova senha. Peça um novo link e tente de novo.",
      );
      return;
    }
    toast.success("Senha alterada.");
    void navigate({ to: "/crm", replace: true });
  }

  return (
    <main className="agente-secreto-login flex min-h-screen flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center gap-3 px-6 py-6 sm:px-10">
        <Link to="/auth" className="flex items-center gap-3">
          <img
            src={logoFull.url}
            alt=""
            width={864}
            height={686}
            className="h-11 w-12 object-contain"
          />
          <span className="text-lg font-bold">
            Agente Secreto<span className="text-primary">.</span>
          </span>
        </Link>
      </header>
      <div className="mx-auto flex w-full max-w-md flex-1 items-center px-6 py-10">
        <section
          aria-labelledby="reset-title"
          className="w-full rounded-2xl border border-border bg-card p-6 sm:p-9"
        >
          <LockKeyhole aria-hidden="true" className="mb-5 h-6 w-6 text-primary" />
          <h1 id="reset-title" className="text-2xl font-semibold">
            Criar nova senha
          </h1>
          {status === "checking" ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              Conferindo o link...
            </p>
          ) : status === "invalid" ? (
            <div className="mt-3 space-y-4 text-sm leading-6 text-muted-foreground">
              <p>
                Este link expirou ou já foi usado. Volte à tela de acesso e peça um novo em “Esqueci
                minha senha”.
              </p>
              <Button asChild className="w-full">
                <Link to="/auth">Voltar para o acesso</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="new-password">Nova senha</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-12 bg-background"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Repita a nova senha</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  className="h-12 bg-background"
                  required
                />
              </div>
              <Button type="submit" className="h-12 w-full font-semibold" disabled={busy}>
                {busy ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : null}
                {busy ? "Salvando..." : "Salvar nova senha"}
              </Button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
