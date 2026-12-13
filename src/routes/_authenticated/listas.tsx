import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/listas")({
  beforeLoad: () => { throw redirect({ to: "/leads", search: { aba: "listas" }, statusCode: 301 }); },
});
