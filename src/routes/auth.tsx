import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Building2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — SkyTower Jacaré CRM" },
      { name: "description", content: "Acesse o CRM comercial do SkyTower Jacaré e gerencie leads e chaves de API." },
      { property: "og:title", content: "Entrar — SkyTower Jacaré CRM" },
      { property: "og:description", content: "Acesse o CRM comercial do SkyTower Jacaré e gerencie leads e chaves de API." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState<"google" | "lovable" | null>(null);
  const [awaitingEmailConfirm, setAwaitingEmailConfirm] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void navigate({ to: "/crm", replace: true });
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        void navigate({ to: "/crm", replace: true });
      }
    });
    return () => subscription.unsubscribe();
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

  async function handleSignUp(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      toast.error("Informe um e-mail válido e senha com ao menos 6 caracteres.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth` },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data.session) {
      toast.success("Conta criada com sucesso.");
      void navigate({ to: "/crm", replace: true });
    } else {
      setAwaitingEmailConfirm(true);
      toast.success("Conta criada! Confirme o link enviado ao seu e-mail para entrar.");
    }
  }

  async function handleOAuth(provider: "google" | "lovable") {
    setSocialBusy(provider);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setSocialBusy(null);
      toast.error(result.error.message || "Não foi possível entrar agora.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <Link to="/" className="mb-8 flex items-center gap-2.5 text-foreground">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <p className="text-base font-semibold leading-tight">SkyTower Jacaré</p>
          <p className="text-xs text-muted-foreground">CRM Comercial</p>
        </div>
      </Link>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="font-serif text-2xl font-normal">Acesso ao CRM</CardTitle>
          <CardDescription>Entre para gerenciar os leads do SkyTower Jacaré e suas chaves de API.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-2.5">
            <Button type="button" variant="outline" disabled={socialBusy !== null} onClick={() => void handleOAuth("google")}>
              {socialBusy === "google" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Google
            </Button>
            <Button type="button" variant="outline" disabled={socialBusy !== null} onClick={() => void handleOAuth("lovable")}>
              {socialBusy === "lovable" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Lovable
            </Button>
          </div>

          <div className="relative flex items-center justify-center">
            <span className="w-full border-t border-border" />
            <span className="bg-card px-3 text-xs text-muted-foreground">ou com e-mail</span>
            <span className="w-full border-t border-border" />
          </div>

          {awaitingEmailConfirm ? (
            <div className="rounded-md border border-border bg-secondary/60 p-4 text-sm text-foreground">
              Enviamos um link de confirmação para <strong>{email}</strong>. Abra seu e-mail para ativar a conta e fazer login.
            </div>
          ) : (
            <Tabs defaultValue="login">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Entrar</TabsTrigger>
                <TabsTrigger value="signup">Criar conta</TabsTrigger>
              </TabsList>
              <TabsContent value="login" className="pt-4">
                <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">E-mail</Label>
                    <Input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="corretor@imobiliaria.com.br" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="login-password">Senha</Label>
                    <Input id="login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  </div>
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Entrar
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="signup" className="pt-4">
                <form onSubmit={(e) => void handleSignUp(e)} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email">E-mail</Label>
                    <Input id="signup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="corretor@imobiliaria.com.br" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password">Senha (mín. 6 caracteres)</Label>
                    <Input id="signup-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
                  </div>
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Criar conta
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>
    </div>
  );
}