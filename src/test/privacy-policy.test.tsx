import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signUp: vi.fn(), navigate: vi.fn() }));
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNavigate: () => mocks.navigate,
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: () => Promise.resolve({ data: { user: null } }),
      signUp: mocks.signUp,
    },
  },
}));

import {
  PRIVACY_POLICY_VERSION,
  hasAcceptedCurrentPolicy,
  privacyAcceptanceMetadata,
  privacyPolicySections,
} from "@/lib/privacy-policy";
import { AuthPage } from "@/components/AuthScreen";

describe("política de privacidade", () => {
  it("registra versão e data do aceite e reconhece só a versão atual", () => {
    const meta = privacyAcceptanceMetadata(new Date("2026-12-18T10:00:00Z"));
    expect(meta).toEqual({
      privacy_policy_version: PRIVACY_POLICY_VERSION,
      privacy_policy_accepted_at: "2026-12-18T10:00:00.000Z",
    });
    expect(hasAcceptedCurrentPolicy(meta)).toBe(true);
    expect(hasAcceptedCurrentPolicy({ privacy_policy_version: "2020-01-01" })).toBe(false);
    expect(hasAcceptedCurrentPolicy(undefined)).toBe(false);
  });

  it("cobre os temas exigidos pela LGPD", () => {
    const titles = privacyPolicySections().map((s) => s.id);
    for (const id of [
      "dados",
      "finalidades",
      "compartilhamento",
      "retencao",
      "direitos",
      "contato",
    ]) {
      expect(titles).toContain(id);
    }
  });

  it("só cria a conta depois do aceite e grava o aceite no cadastro", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AuthPage />);
    fireEvent.click(screen.getByRole("button", { name: /criar conta|cadastr/i }));
    fireEvent.change(screen.getByLabelText(/e-?mail/i), { target: { value: "a@b.com" } });
    fireEvent.change(screen.getByLabelText(/senha/i), { target: { value: "segredo123" } });
    const submit = screen.getByRole("button", { name: /^criar conta/i, hidden: false });
    expect(
      screen.getAllByRole("link", { name: /política de privacidade/i }).length,
    ).toBeGreaterThan(0);
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect((submit as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.signUp).toHaveBeenCalled());
    expect(mocks.signUp.mock.calls[0]?.[0].options.data.privacy_policy_version).toBe(
      PRIVACY_POLICY_VERSION,
    );
  });
});
