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

// The former endpoint created a paid platform-level Solo/Pro/Enterprise
// subscription. That commercial model has been superseded: only individual
// modules are chargeable, while FKT Core remains free. Module checkout is not
// implemented yet, so this endpoint must not create legacy base subscriptions.
Deno.serve((req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  return response({
    error: "A subscrição base foi descontinuada. O FKT Core é gratuito e a contratação de módulos ainda não está disponível online.",
  }, 410);
});
