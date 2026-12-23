export function crmHead(title: string, description: string) {
  return { meta: [{ title: `${title} — Agente Secreto CRM` }, { name: "description", content: description }, { property: "og:title", content: `${title} — Agente Secreto CRM` }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
}