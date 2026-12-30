import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const ALLOWED_ORIGINS = new Set([
  "https://v0-fact-knowledge-tool.vercel.app",
  "http://localhost:5173",
]);

const json = (
  body: unknown,
  status = 200,
  origin = "",
  extraHeaders: Record<string, string> = {},
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": origin,
      "Vary": "Origin",
      ...extraHeaders,
    },
  });

async function readBodyWithLimit(req: Request, maxBytes: number): Promise<string | null> {
  if (!req.body) return "";

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

function validEmail(value: unknown): value is string {
  return typeof value === "string"
    && value.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export async function handleRequest(req: Request): Promise<Response> {
  const origin = req.headers.get("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(origin)) return json({ error: "Origem não autorizada." }, 403);

  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Vary": "Origin",
      },
    });
  }
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405, origin);

  try {
    const contentLength = Number(req.headers.get("Content-Length") ?? "0");
    if (contentLength > 12_000) return json({ error: "Pedido demasiado grande." }, 413, origin);

    // Enforce the limit while reading: Content-Length may be absent or forged.
    const rawBody = await readBodyWithLimit(req, 12_000);
    if (rawBody === null) return json({ error: "Pedido demasiado grande." }, 413, origin);
    const body = JSON.parse(rawBody);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Pedido inválido." }, 400, origin);
    }

    const data = body as Record<string, unknown>;
    // Honeypot: silently accept automated submissions without forwarding them.
    if (typeof data.website === "string" && data.website.trim()) {
      return json({ accepted: true }, 200, origin);
    }

    const name = typeof data.name === "string" ? data.name.trim() : "";
    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    const organisation = typeof data.organisation === "string" ? data.organisation.trim() : "";
    const subject = typeof data.subject === "string" ? data.subject.trim() : "";
    const message = typeof data.message === "string" ? data.message.trim() : "";

    const allowedSubjects = new Set([
      "Pedido de demonstração",
      "Informações sobre o FKT Core",
      "Informações sobre aplicações FKT",
      "Parcerias e outros assuntos",
    ]);

    if (name.length < 2 || name.length > 120 || !validEmail(email)
      || organisation.length > 160 || !allowedSubjects.has(subject)
      || message.length < 10 || message.length > 4000) {
      return json({ error: "Verifique os campos do formulário." }, 400, origin);
    }

    // Supabase's hosted Edge gateway logs CF-Connecting-IP. Use it only as a
    // best-effort rate-limit key, never as an authentication or authorization claim.
    // Local development has no Cloudflare gateway, so it uses one shared loopback bucket.
    const clientIp = req.headers.get("cf-connecting-ip")?.trim()
      || (origin === "http://localhost:5173" ? "127.0.0.1" : "");
    if (!clientIp || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error("public_contact_rate_limit_not_configured");
      return json({ error: "O serviço de contacto está temporariamente indisponível." }, 503, origin);
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: rateLimitRows, error: rateLimitError } = await supabaseAdmin.rpc(
      "fkt_public_contact_rate_limit",
      { _client_ip: clientIp, _email: email },
    );
    const rateLimit = Array.isArray(rateLimitRows) ? rateLimitRows[0] : null;
    if (rateLimitError || !rateLimit || typeof rateLimit.allowed !== "boolean") {
      console.error("public_contact_rate_limit_check_failed", {
        code: typeof rateLimitError?.code === "string" ? rateLimitError.code : "unknown",
      });
      return json({ error: "O serviço de contacto está temporariamente indisponível." }, 503, origin);
    }
    if (!rateLimit.allowed) {
      const retryAfter = Number.isInteger(rateLimit.retry_after_seconds)
        ? Math.max(1, rateLimit.retry_after_seconds)
        : 900;
      return json(
        { error: "Foram recebidos demasiados pedidos. Tente novamente mais tarde." },
        429,
        origin,
        { "Retry-After": String(retryAfter) },
      );
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("INVITATIONS_FROM_EMAIL");
    if (!resendKey || !fromEmail) {
      console.error("public_contact_email_not_configured");
      return json({ error: "O serviço de contacto está temporariamente indisponível." }, 503, origin);
    }

    const text = [
      "Novo pedido recebido através do formulário público FKT.",
      "",
      `Nome: ${name}`,
      `Email: ${email}`,
      `Organização/actividade: ${organisation || "Não indicada"}`,
      `Assunto: ${subject}`,
      "",
      "Mensagem:",
      message,
    ].join("\n");

    const delivery = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: ["brandadministration@gmail.com"],
        reply_to: email,
        subject: `[FKT] ${subject}`,
        text,
      }),
    });

    if (!delivery.ok) {
      console.error("public_contact_email_provider_rejected");
      return json({ error: "Não foi possível enviar o pedido. Tente novamente mais tarde." }, 502, origin);
    }

    return json({ accepted: true }, 200, origin);
  } catch {
    console.error("public_contact_request_failed");
    return json({ error: "Não foi possível processar o pedido." }, 400, origin);
  }
}

if (import.meta.main) Deno.serve(handleRequest);
