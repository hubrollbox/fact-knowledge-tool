import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Método não permitido." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "Sessão inválida." }, 401);
    if (!(req.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
      return jsonResponse({ error: "Pedido inválido." }, 415);
    }

    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || !isUuid((body as Record<string, unknown>).photo_id)) {
      return jsonResponse({ error: "Identificador da fotografia inválido." }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) throw new Error("Supabase configuration missing");

    const userClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: userData, error: authError } = await userClient.auth.getUser(authorization.slice(7));
    if (authError || !userData.user) return jsonResponse({ error: "Sessão inválida ou expirada." }, 401);

    // Caller-JWT SELECT applies account approval, Works entitlement, workspace
    // membership and removed_at filtering through the live RLS policies.
    const { data: photo, error: photoError } = await userClient
      .from("obras_fotos")
      .select("storage_path")
      .eq("id", (body as Record<string, string>).photo_id)
      .is("removed_at", null)
      .maybeSingle();

    if (photoError) {
      console.error("works_photo_permission_check_failed", photoError.code ?? "unknown");
      return jsonResponse({ error: "Não foi possível validar o acesso à fotografia." }, 403);
    }
    if (!photo) return jsonResponse({ error: "Fotografia indisponível ou sem autorização." }, 404);

    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: file, error: downloadError } = await admin.storage
      .from("obras-fotos")
      .download(photo.storage_path);
    if (downloadError || !file) {
      console.error("works_photo_storage_download_failed");
      return jsonResponse({ error: "A fotografia não está disponível." }, 404);
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      console.error("works_photo_mime_type_invalid");
      return jsonResponse({ error: "O formato da fotografia não é permitido." }, 415);
    }

    return new Response(file.stream(), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": file.type,
        "Content-Length": String(file.size),
        "Cache-Control": "private, no-store, max-age=0",
        "Pragma": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    console.error("works_photo_download_failed", error instanceof Error ? error.name : "unknown");
    return jsonResponse({ error: "Não foi possível descarregar a fotografia." }, 500);
  }
});
