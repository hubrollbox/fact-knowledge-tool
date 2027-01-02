const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Legacy Stripe checkout used a pre-modular price map without the approved
// Solo/Pro module tiers, annual discount and multi-module discount rules.
// Module checkout is not yet implemented for the approved commercial model.
Deno.serve((req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  return response({
    error: "O checkout Stripe legado foi descontinuado. A contratação online dos módulos ainda não está disponível.",
  }, 410);
});
