import { useEffect } from "react";
import { brandCssVars, fontStack, loadBrandFont } from "@/lib/branding";

const DEFAULT_NAME = "Agente Secreto CRM";

type Branding = { company_name: string | null; brand_primary: string | null; brand_accent: string | null; brand_font: string | null; brand_logo: string | null };

/** Aplica nome, cores, fonte e logo do empreendimento à página inteira e desfaz tudo ao trocar ou sair. */
export function useWorkspaceBranding(b: Branding) {
  const { company_name, brand_primary, brand_accent, brand_font, brand_logo } = b;
  useEffect(() => {
    const root = document.documentElement;
    const cleanups: Array<() => void> = [];

    const vars = brandCssVars(brand_primary, brand_accent);
    for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value);
    cleanups.push(() => { for (const key of Object.keys(vars)) root.style.removeProperty(key); });

    const stack = fontStack(brand_font);
    if (stack) {
      loadBrandFont(brand_font);
      root.style.setProperty("--font-sans", stack);
      root.style.setProperty("--font-serif", stack);
      document.body.style.fontFamily = stack;
      cleanups.push(() => { root.style.removeProperty("--font-sans"); root.style.removeProperty("--font-serif"); document.body.style.fontFamily = ""; });
    }

    const name = company_name?.trim();
    if (name) {
      const apply = () => { if (document.title.includes(DEFAULT_NAME)) document.title = document.title.replaceAll(DEFAULT_NAME, name); };
      apply();
      const observer = new MutationObserver(apply);
      observer.observe(document.head, { subtree: true, childList: true, characterData: true });
      cleanups.push(() => { observer.disconnect(); document.title = document.title.replaceAll(name, DEFAULT_NAME); });
    }

    if (brand_logo) {
      const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
      const previous = links.map((link) => link.href);
      const added = links.length ? null : document.head.appendChild(Object.assign(document.createElement("link"), { rel: "icon" }));
      for (const link of added ? [added] : links) link.href = brand_logo;
      cleanups.push(() => { added?.remove(); links.forEach((link, i) => { link.href = previous[i] ?? link.href; }); });
    }

    return () => { for (const undo of cleanups.reverse()) undo(); };
  }, [company_name, brand_primary, brand_accent, brand_font, brand_logo]);
}
