function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// Legacy Stripe webhook could activate module entitlements using the former
// Stripe price map. It is disabled until a module-specific billing flow for
// the approved FKT commercial model is implemented and validated.
Deno.serve((req: Request) => {
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  return response({
    error: "O webhook Stripe legado foi descontinuado. Não são processados eventos de cobrança.",
  }, 410);
});
