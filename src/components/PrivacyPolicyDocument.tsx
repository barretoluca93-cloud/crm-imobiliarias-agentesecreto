import { formatPolicyDate, privacyPolicySections } from "@/lib/privacy-policy";

/** Texto completo da Política de Privacidade, usado na página pública. */
export function PrivacyPolicyDocument() {
  const sections = privacyPolicySections();
  return (
    <article className="max-w-3xl">
      <h1 className="text-3xl font-semibold sm:text-4xl">
        Política de Privacidade e Proteção de Dados
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Versão de {formatPolicyDate()}. Lei Geral de Proteção de Dados (Lei 13.709/2018).
      </p>
      <nav aria-label="Seções da política" className="mt-8 border-y border-border py-5">
        <ol className="list-decimal gap-x-10 space-y-1.5 pl-5 text-sm sm:columns-2 [&>li]:break-inside-avoid">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="text-foreground/85 hover:text-primary hover:underline"
              >
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map((s, i) => (
        <section key={s.id} id={s.id} className="scroll-mt-6 pt-9">
          <h2 className="text-xl font-semibold">
            <span className="crm-num mr-2 text-muted-foreground">{i + 1}.</span>
            {s.title}
          </h2>
          {s.blocks.map((b, j) =>
            b.type === "p" ? (
              <p key={j} className="mt-3 leading-7 text-foreground/90">
                {b.text}
              </p>
            ) : (
              <ul key={j} className="mt-3 list-disc space-y-2 pl-5 leading-7 text-foreground/90">
                {b.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ),
          )}
        </section>
      ))}
    </article>
  );
}
