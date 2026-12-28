const ALLOWED_ORIGINS = new Set([
  "https://v0-fact-knowledge-tool.vercel.app",
  "http://localhost:5173",
]);

const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": origin,
      "Vary": "Origin",
    },
  });

function validEmail(value: unknown): value is string {
  return typeof value === "string"
    && value.length <= 254
    && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value.trim());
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

    const body = await req.json();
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
    ].join("\\n");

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
