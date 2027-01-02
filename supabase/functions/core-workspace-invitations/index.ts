import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasFktAccountAccess } from "../_shared/account-approval.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const normalizeEmail = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
};

const sha256 = async (value: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const randomToken = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const MAX_REQUEST_BYTES = 16 * 1024;

async function readRequestBody(req: Request): Promise<unknown> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new TypeError("INVALID_CONTENT_TYPE");
  }
  const contentLength = req.headers.get("content-length");
  if (contentLength !== null &&
    (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_REQUEST_BYTES)) {
    throw new RangeError("REQUEST_TOO_LARGE");
  }
  if (!req.body) throw new SyntaxError("EMPTY_REQUEST_BODY");

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) {
        await reader.cancel("Request exceeds limit");
        throw new RangeError("REQUEST_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

type HandlerDependencies = {
  // The Supabase client is deliberately abstracted for deterministic handler tests.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  createClient: (...args: any[]) => any;
  hasAccountAccess: typeof hasFktAccountAccess;
  getEnv: (name: string) => string | undefined;
};

const defaultDependencies: HandlerDependencies = {
  createClient,
  hasAccountAccess: hasFktAccountAccess,
  getEnv: (name) => Deno.env.get(name),
};

export async function handleRequest(
  req: Request,
  dependencies: HandlerDependencies = defaultDependencies,
): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    let body: unknown;
    try {
      body = await readRequestBody(req);
    } catch (error) {
      if (error instanceof RangeError) return json({ error: "Pedido demasiado grande." }, 413);
      if (error instanceof TypeError || error instanceof SyntaxError) return json({ error: "Pedido JSON inválido." }, 400);
      throw error;
    }

    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Sessão inválida." }, 401);

    const url = dependencies.getEnv("SUPABASE_URL");
    const anonKey = dependencies.getEnv("SUPABASE_ANON_KEY");
    const serviceKey = dependencies.getEnv("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) throw new Error("Configuração Supabase incompleta.");

    const token = authorization.slice(7);
    const userClient = dependencies.createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Sessão inválida ou expirada." }, 401);
    if (!await dependencies.hasAccountAccess(() => userClient.rpc("fkt_account_access_status"))) return json({ error: "A conta não está autorizada a utilizar o FKT." }, 403);

    const { data: isGlobalAdmin, error: globalAdminError } = await userClient.rpc("is_fkt_global_admin");
    if (globalAdminError) throw globalAdminError;

    const admin = dependencies.createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const mutate = async (workspaceId: string, action: string, payload: Record<string, unknown> = {}) => {
      // Use the caller's verified JWT so auth.uid() inside the SECURITY DEFINER RPC
      // is the real session identity, never an actor ID supplied by the Edge Function.
      return await userClient.rpc("manage_core_workspace_admin_operation", {
        _workspace_id: workspaceId,
        _action: action,
        _payload: payload,
      });
    };

    if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as Record<string, unknown>).action !== "string") {
      return json({ error: "Pedido inválido." }, 400);
    }
    const requestBody = body as Record<string, unknown>;

    if (requestBody.action === "accept") {
      const rawToken = typeof requestBody.token === "string" ? requestBody.token : "";
      if (!/^[A-Za-z0-9_-]{40,60}$/.test(rawToken)) return json({ error: "Convite inválido." }, 400);
      if (!authData.user.email || !authData.user.email_confirmed_at) {
        return json({ error: "É necessário iniciar sessão com um endereço de email verificado." }, 403);
      }
      const tokenHash = await sha256(rawToken);
      const { data: invite, error: inviteLookupError } = await admin
        .from("workspace_invites")
        .select("workspace_id")
        .eq("token_hash", tokenHash)
        .maybeSingle();
      if (inviteLookupError) throw inviteLookupError;
      if (!invite?.workspace_id) return json({ error: "Convite inválido ou já utilizado." }, 410);
      const { data, error } = await mutate(invite.workspace_id, "accept", {
        token_hash: tokenHash,
        actor_email: authData.user.email,
      });
      if (error) {
        const status = error.code === "42501" ? 403 : error.code === "P0002" ? 410 : error.code === "23505" ? 409 : 400;
        return json({ error: error.message }, status);
      }
      if (!data?.accepted || !data.workspace_id) {
        const message = data?.reason === "issuer_authority_lost"
          ? "Este convite foi invalidado porque quem o emitiu já não tem autoridade para o gerir."
          : "Este convite expirou.";
        return json({ error: message }, 410);
      }
      return json({ workspace_id: data.workspace_id, accepted: true });
    }

    if (typeof requestBody.workspace_id !== "string") return json({ error: "Workspace inválido." }, 400);
    const { data: workspace, error: workspaceError } = await admin
      .from("workspaces")
      .select("id, user_id, name")
      .eq("id", requestBody.workspace_id)
      .maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace) return json({ error: "Workspace não encontrado." }, 404);
    const isOwner = workspace.user_id === authData.user.id;
    if (!isOwner && !isGlobalAdmin) return json({ error: "Só o titular ou o administrador global pode gerir os convites deste workspace." }, 403);

    if (requestBody.action === "send_setup_confirmation") {
      if (!isOwner) return json({ error: "Só o titular pode concluir a configuração deste workspace." }, 403);
      if (!authData.user.email || !authData.user.email_confirmed_at) {
        return json({ error: "É necessário confirmar o endereço de email antes de concluir a configuração." }, 403);
      }

      const resendKey = dependencies.getEnv("RESEND_API_KEY");
      const fromEmail = dependencies.getEnv("INVITATIONS_FROM_EMAIL");
      const appUrl = dependencies.getEnv("APP_URL");
      if (!resendKey || !fromEmail || !appUrl) {
        return json({ error: "O serviço de envio de email não está configurado." }, 503);
      }

      const loginUrl = new URL("/login", appUrl).toString();
      const workspaceName = typeof workspace.name === "string" && workspace.name.trim()
        ? workspace.name.trim()
        : "o seu workspace";
      const message = [
        "A configuração do seu espaço de trabalho FKT está concluída.",
        "",
        `Workspace: ${workspaceName}`,
        "",
        "Para iniciar sessão:",
        `1. Aceda a ${loginUrl}`,
        `2. Utilize o endereço de email: ${authData.user.email}`,
        "3. Introduza a palavra-passe que definiu durante o registo.",
        "",
        "Por segurança, o FKT nunca envia a sua palavra-passe por email.",
        "",
        "Se não solicitou esta configuração, contacte o suporte do FKT.",
      ].join("\n");

      let delivery: Response | null = null;
      try {
        delivery = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromEmail,
            to: [authData.user.email],
            subject: "Configuração do FKT concluída",
            text: message,
          }),
        });
      } catch {
        console.error("workspace_setup_email_transport_failed");
      }

      if (!delivery?.ok) {
        console.error("workspace_setup_email_provider_rejected");
        return json({ error: "O fornecedor de email não aceitou o envio. Pode continuar a utilizar o FKT." }, 502);
      }

      return json({ sent: true, email: authData.user.email });
    }

    if (requestBody.action === "list") {
      const { data, error } = await admin
        .from("workspace_invites")
        .select("id, invited_email, role, status, expires_at, created_at, accepted_at")
        .eq("workspace_id", requestBody.workspace_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return json({ invites: data ?? [] });
    }

    if (requestBody.action === "list_members") {
      const { data: memberships, error } = await admin
        .from("workspace_members")
        .select("user_id, role")
        .eq("workspace_id", requestBody.workspace_id)
        .order("role", { ascending: true });
      if (error) throw error;

      const ownerResult = await admin.auth.admin.getUserById(workspace.user_id);
      const owner = {
        user_id: workspace.user_id,
        email: ownerResult.error ? null : ownerResult.data.user.email ?? null,
      };
      const memberIds = (memberships ?? []).map((membership: { user_id: string }) => membership.user_id);
      const { data: globalAdmins, error: globalAdminsError } = memberIds.length
        ? await admin.from("fkt_global_admins").select("user_id").in("user_id", memberIds)
        : { data: [], error: null };
      if (globalAdminsError) throw globalAdminsError;
      const globalAdminIds = new Set((globalAdmins ?? []).map((entry: { user_id: string }) => entry.user_id));
      const members = await Promise.all((memberships ?? []).map(async (membership: { user_id: string; role: string }) => {
        const result = await admin.auth.admin.getUserById(membership.user_id);
        return {
          user_id: membership.user_id,
          email: result.error ? null : result.data.user.email ?? null,
          role: membership.role,
          editable: ["editor", "viewer"].includes(membership.role) && !globalAdminIds.has(membership.user_id),
        };
      }));
      return json({ owner, members });
    }

    if (requestBody.action === "remove_member") {
      if (typeof requestBody.member_user_id !== "string"
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestBody.member_user_id)) {
        return json({ error: "Membro inválido." }, 400);
      }
      if (requestBody.member_user_id === workspace.user_id) {
        return json({ error: "O titular do workspace não pode ser removido." }, 403);
      }
      const { data, error } = await mutate(requestBody.workspace_id, "remove_member", {
        member_user_id: requestBody.member_user_id,
      });
      if (error) {
        const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 400;
        return json({ error: error.message }, status);
      }
      return json({ removed: true, user_id: data?.user_id });
    }

    if (requestBody.action === "set_member_role") {
      if (typeof requestBody.member_user_id !== "string"
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestBody.member_user_id)
        || typeof requestBody.role !== "string" || !["editor", "viewer"].includes(requestBody.role)) {
        return json({ error: "Membro ou papel inválido." }, 400);
      }
      if (requestBody.member_user_id === workspace.user_id) {
        return json({ error: "O titular do workspace não pode ser alterado como membro." }, 403);
      }
      const { data, error } = await mutate(requestBody.workspace_id, "set_member_role", {
        member_user_id: requestBody.member_user_id,
        role: requestBody.role,
      });
      if (error) {
        const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 400;
        return json({ error: error.message }, status);
      }
      return json({ member: data });
    }

    if (requestBody.action === "create") {
      const email = normalizeEmail(requestBody.email);
      const role = requestBody.role;
      if (!email || typeof role !== "string" || !["editor", "viewer"].includes(role)) {
        return json({ error: "Indique um email válido e o papel Editor ou Viewer." }, 400);
      }

      const inviteId = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const { error: createError } = await mutate(requestBody.workspace_id, "create", {
        invite_id: inviteId,
        email,
        role,
        expires_at: expiresAt,
      });
      if (createError) {
        if (createError.code === "23505") return json({ error: createError.message }, 409);
        throw createError;
      }

      const resendKey = dependencies.getEnv("RESEND_API_KEY");
      const fromEmail = dependencies.getEnv("INVITATIONS_FROM_EMAIL");
      const appUrl = dependencies.getEnv("APP_URL");
      if (!resendKey || !fromEmail || !appUrl) {
        return json({ id: inviteId, status: "pending_delivery", delivery_configured: false }, 202);
      }

      const rawToken = randomToken();
      const tokenHash = await sha256(rawToken);
      const { error: activateError } = await mutate(requestBody.workspace_id, "activate", {
        invite_id: inviteId,
        token_hash: tokenHash,
      });
      if (activateError) throw activateError;

      const link = new URL("/convite/aceitar", appUrl);
      link.searchParams.set("token", rawToken);
      const message = [
        "Foi convidado para integrar um workspace FKT.",
        "",
        `Email: ${email}`,
        `Papel: ${role === "editor" ? "Editor" : "Viewer"}`,
        "",
        "Inicie sessão ou crie a sua conta FKT com este endereço de email e aceite o convite:",
        link.toString(),
        "",
        "O convite expira dentro de 7 dias. Se não estava à espera deste email, ignore-o.",
      ].join("\n");

      let delivery: Response | null = null;
      try {
        delivery = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: fromEmail, to: [email], subject: "Convite para um workspace FKT", text: message }),
        });
      } catch (deliveryError) {
        console.error("workspace_invitation_email_transport_failed");
      }

      if (!delivery?.ok) {
        const { error: resetError } = await mutate(requestBody.workspace_id, "delivery_failed", {
          invite_id: inviteId,
        });
        if (resetError) throw resetError;
        return json({ id: inviteId, status: "pending_delivery", delivery_configured: true }, 202);
      }
      return json({ id: inviteId, status: "pending", expires_at: expiresAt, delivery_configured: true }, 201);
    }

    if (requestBody.action === "resend") {
      if (typeof requestBody.invite_id !== "string") return json({ error: "Convite inválido." }, 400);
      const resendKey = dependencies.getEnv("RESEND_API_KEY");
      const fromEmail = dependencies.getEnv("INVITATIONS_FROM_EMAIL");
      const appUrl = dependencies.getEnv("APP_URL");
      if (!resendKey || !fromEmail || !appUrl) {
        return json({ error: "O serviço de envio de email não está configurado." }, 503);
      }

      const { data: invite, error: inviteError } = await admin.from("workspace_invites")
        .select("id, invited_email, role, status, expires_at")
        .eq("id", requestBody.invite_id)
        .eq("workspace_id", requestBody.workspace_id)
        .eq("status", "pending_delivery")
        .maybeSingle();
      if (inviteError) throw inviteError;
      if (!invite) return json({ error: "Convite pendente de envio não encontrado." }, 404);
      if (new Date(invite.expires_at).getTime() <= Date.now()) {
        const { error: expireError } = await mutate(requestBody.workspace_id, "expire", {
          invite_id: invite.id,
        });
        if (expireError) throw expireError;
        return json({ error: "O convite expirou. Crie um novo convite." }, 410);
      }

      const rawToken = randomToken();
      const tokenHash = await sha256(rawToken);
      const { error: activateError } = await mutate(requestBody.workspace_id, "resend", {
        invite_id: invite.id,
        token_hash: tokenHash,
      });
      if (activateError) throw activateError;

      const link = new URL("/convite/aceitar", appUrl);
      link.searchParams.set("token", rawToken);
      const message = [
        "Foi convidado para integrar um workspace FKT.",
        "",
        `Email: ${invite.invited_email}`,
        `Papel: ${invite.role === "editor" ? "Editor" : "Viewer"}`,
        "",
        "Inicie sessão ou crie a sua conta FKT com este endereço de email e aceite o convite:",
        link.toString(),
        "",
        "O convite expira dentro de 7 dias. Se não estava à espera deste email, ignore-o.",
      ].join("\n");

      let delivery: Response | null = null;
      try {
        delivery = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: fromEmail, to: [invite.invited_email], subject: "Convite para um workspace FKT", text: message }),
        });
      } catch (deliveryError) {
        console.error("workspace_invitation_email_resend_failed");
      }

      if (!delivery?.ok) {
        const { error: resetError } = await mutate(requestBody.workspace_id, "delivery_failed", {
          invite_id: invite.id,
        });
        if (resetError) throw resetError;
        return json({ error: "Não foi possível enviar o convite. Pode tentar novamente." }, 502);
      }
      return json({ id: invite.id, status: "pending", expires_at: invite.expires_at, delivery_configured: true }, 200);
    }

    if (requestBody.action === "revoke" || requestBody.action === "set_role") {
      if (typeof requestBody.invite_id !== "string") return json({ error: "Convite inválido." }, 400);
      const action = requestBody.action === "revoke" ? "revoke" : "set_invite_role";
      if (action === "set_invite_role" && (typeof requestBody.role !== "string" || !["editor", "viewer"].includes(requestBody.role))) {
        return json({ error: "Papel inválido." }, 400);
      }
      const { data, error } = await mutate(requestBody.workspace_id, action, {
        invite_id: requestBody.invite_id,
        ...(action === "set_invite_role" ? { role: requestBody.role } : {}),
      });
      if (error) {
        const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 400;
        return json({ error: error.message }, status);
      }
      return json({ invite: { id: data.id, status: data.status, role: data.role } });
    }

    return json({ error: "Acção não suportada." }, 400);
  } catch (error) {
    console.error("core-workspace-invitations failed", error);
    return json({ error: "Não foi possível processar o convite." }, 500);
  }
}

if (import.meta.main) Deno.serve((req: Request) => handleRequest(req));
