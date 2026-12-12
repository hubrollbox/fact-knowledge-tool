import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasApprovedFktAccount } from "../_shared/account-approval.ts";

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Sessão inválida." }, 401);

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) throw new Error("Configuração Supabase incompleta.");

    const token = authorization.slice(7);
    const userClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasApprovedFktAccount(() => userClient.rpc("fkt_account_access_status"))) return json({ error: "A conta aguarda aprovação do Administrador Global." }, 403);

    const { data: isGlobalAdmin, error: globalAdminError } = await userClient.rpc("is_fkt_global_admin");
    if (globalAdminError) throw globalAdminError;

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.action !== "string") {
      return json({ error: "Pedido inválido." }, 400);
    }

    if (body.action === "accept") {
      const rawToken = typeof body.token === "string" ? body.token : "";
      if (!/^[A-Za-z0-9_-]{40,60}$/.test(rawToken)) return json({ error: "Convite inválido." }, 400);
      if (!authData.user.email || !authData.user.email_confirmed_at) {
        return json({ error: "É necessário iniciar sessão com um endereço de email verificado." }, 403);
      }
      const { data: workspaceId, error } = await admin.rpc("accept_core_workspace_invite", {
        _token_hash: await sha256(rawToken),
        _actor_id: authData.user.id,
        _actor_email: authData.user.email,
      });
      if (error) {
        const status = error.code === "42501" ? 403 : error.code === "P0002" ? 410 : 400;
        return json({ error: error.message }, status);
      }
      if (!workspaceId) return json({ error: "Este convite expirou." }, 410);
      return json({ workspace_id: workspaceId, accepted: true });
    }

    if (typeof body.workspace_id !== "string") return json({ error: "Workspace inválido." }, 400);
    const { data: workspace, error: workspaceError } = await admin
      .from("workspaces")
      .select("id, user_id, name")
      .eq("id", body.workspace_id)
      .maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace) return json({ error: "Workspace não encontrado." }, 404);
    const isOwner = workspace.user_id === authData.user.id;
    if (!isOwner && !isGlobalAdmin) return json({ error: "Só o titular ou o administrador global pode gerir os convites deste workspace." }, 403);

    if (body.action === "send_setup_confirmation") {
      if (!isOwner) return json({ error: "Só o titular pode concluir a configuração deste workspace." }, 403);
      if (!authData.user.email || !authData.user.email_confirmed_at) {
        return json({ error: "É necessário confirmar o endereço de email antes de concluir a configuração." }, 403);
      }

      const resendKey = Deno.env.get("RESEND_API_KEY");
      const fromEmail = Deno.env.get("INVITATIONS_FROM_EMAIL");
      const appUrl = Deno.env.get("APP_URL");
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

    if (body.action === "list") {
      const { data, error } = await admin
        .from("workspace_invites")
        .select("id, invited_email, role, status, expires_at, created_at, accepted_at")
        .eq("workspace_id", body.workspace_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return json({ invites: data ?? [] });
    }

    if (body.action === "list_members") {
      const { data: memberships, error } = await admin
        .from("workspace_members")
        .select("user_id, role")
        .eq("workspace_id", body.workspace_id)
        .order("role", { ascending: true });
      if (error) throw error;

      const ownerResult = await admin.auth.admin.getUserById(workspace.user_id);
      const owner = {
        user_id: workspace.user_id,
        email: ownerResult.error ? null : ownerResult.data.user.email ?? null,
      };
      const memberIds = (memberships ?? []).map((membership) => membership.user_id);
      const { data: globalAdmins, error: globalAdminsError } = memberIds.length
        ? await admin.from("fkt_global_admins").select("user_id").in("user_id", memberIds)
        : { data: [], error: null };
      if (globalAdminsError) throw globalAdminsError;
      const globalAdminIds = new Set((globalAdmins ?? []).map((entry) => entry.user_id));
      const members = await Promise.all((memberships ?? []).map(async (membership) => {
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

    if (body.action === "remove_member") {
      if (typeof body.member_user_id !== "string"
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.member_user_id)) {
        return json({ error: "Membro inválido." }, 400);
      }
      if (body.member_user_id === workspace.user_id) {
        return json({ error: "O titular do workspace não pode ser removido." }, 403);
      }
      const { data: removedUserId, error } = await admin.rpc("remove_core_workspace_member", {
        _workspace_id: body.workspace_id,
        _member_user_id: body.member_user_id,
      });
      if (error) {
        const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 400;
        return json({ error: error.message }, status);
      }
      return json({ removed: true, user_id: removedUserId });
    }

    if (body.action === "set_member_role") {
      if (typeof body.member_user_id !== "string"
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.member_user_id)
        || !["editor", "viewer"].includes(body.role)) {
        return json({ error: "Membro ou papel inválido." }, 400);
      }
      if (body.member_user_id === workspace.user_id) {
        return json({ error: "O titular do workspace não pode ser alterado como membro." }, 403);
      }
      const { data: targetGlobalAdmin, error: targetGlobalAdminError } = await admin
        .from("fkt_global_admins")
        .select("user_id")
        .eq("user_id", body.member_user_id)
        .maybeSingle();
      if (targetGlobalAdminError) throw targetGlobalAdminError;
      if (targetGlobalAdmin) {
        return json({ error: "O papel de um Administrador Global não pode ser alterado por esta operação." }, 403);
      }
      const { data, error } = await admin
        .from("workspace_members")
        .update({ role: body.role })
        .eq("workspace_id", body.workspace_id)
        .eq("user_id", body.member_user_id)
        .in("role", ["editor", "viewer"])
        .select("user_id, role")
        .maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Membro não encontrado ou com papel não editável." }, 404);
      return json({ member: data });
    }

    if (body.action === "create") {
      const email = normalizeEmail(body.email);
      const role = body.role;
      if (!email || !["editor", "viewer"].includes(role)) {
        return json({ error: "Indique um email válido e o papel Editor ou Viewer." }, 400);
      }

      const { error: expireError } = await admin.from("workspace_invites")
        .update({ status: "expired" })
        .eq("workspace_id", body.workspace_id)
        .eq("invited_email", email)
        .in("status", ["pending", "pending_delivery"])
        .lte("expires_at", new Date().toISOString());
      if (expireError) throw expireError;

      const { data: existingMember, error: memberCheckError } = await admin.rpc("workspace_member_email_exists", {
        _workspace_id: body.workspace_id,
        _email: email,
      });
      if (memberCheckError) throw memberCheckError;
      if (existingMember) return json({ error: "Este endereço já pertence a um membro do workspace." }, 409);

      const inviteId = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const { error: insertError } = await admin.from("workspace_invites").insert({
        id: inviteId,
        workspace_id: body.workspace_id,
        invited_email: email,
        role,
        invited_by: authData.user.id,
        status: "pending_delivery",
        expires_at: expiresAt,
      });
      if (insertError) {
        if (insertError.code === "23505") return json({ error: "Já existe um convite activo para este email." }, 409);
        throw insertError;
      }

      const resendKey = Deno.env.get("RESEND_API_KEY");
      const fromEmail = Deno.env.get("INVITATIONS_FROM_EMAIL");
      const appUrl = Deno.env.get("APP_URL");
      if (!resendKey || !fromEmail || !appUrl) {
        return json({ id: inviteId, status: "pending_delivery", delivery_configured: false }, 202);
      }

      const rawToken = randomToken();
      const tokenHash = await sha256(rawToken);
      const { error: activateError } = await admin.from("workspace_invites")
        .update({ token_hash: tokenHash, status: "pending" })
        .eq("id", inviteId)
        .eq("status", "pending_delivery");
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
        const { error: resetError } = await admin.from("workspace_invites")
          .update({ status: "pending_delivery", token_hash: null })
          .eq("id", inviteId);
        if (resetError) throw resetError;
        return json({ id: inviteId, status: "pending_delivery", delivery_configured: true }, 202);
      }
      return json({ id: inviteId, status: "pending", expires_at: expiresAt, delivery_configured: true }, 201);
    }

    if (body.action === "resend") {
      if (typeof body.invite_id !== "string") return json({ error: "Convite inválido." }, 400);
      const resendKey = Deno.env.get("RESEND_API_KEY");
      const fromEmail = Deno.env.get("INVITATIONS_FROM_EMAIL");
      const appUrl = Deno.env.get("APP_URL");
      if (!resendKey || !fromEmail || !appUrl) {
        return json({ error: "O serviço de envio de email não está configurado." }, 503);
      }

      const { data: invite, error: inviteError } = await admin.from("workspace_invites")
        .select("id, invited_email, role, status, expires_at")
        .eq("id", body.invite_id)
        .eq("workspace_id", body.workspace_id)
        .eq("status", "pending_delivery")
        .maybeSingle();
      if (inviteError) throw inviteError;
      if (!invite) return json({ error: "Convite pendente de envio não encontrado." }, 404);
      if (new Date(invite.expires_at).getTime() <= Date.now()) {
        await admin.from("workspace_invites").update({ status: "expired" }).eq("id", invite.id);
        return json({ error: "O convite expirou. Crie um novo convite." }, 410);
      }

      const rawToken = randomToken();
      const tokenHash = await sha256(rawToken);
      const { error: activateError } = await admin.from("workspace_invites")
        .update({ token_hash: tokenHash, status: "pending" })
        .eq("id", invite.id)
        .eq("status", "pending_delivery");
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
        const { error: resetError } = await admin.from("workspace_invites")
          .update({ status: "pending_delivery", token_hash: null })
          .eq("id", invite.id)
          .eq("status", "pending");
        if (resetError) throw resetError;
        return json({ error: "Não foi possível enviar o convite. Pode tentar novamente." }, 502);
      }
      return json({ id: invite.id, status: "pending", expires_at: invite.expires_at, delivery_configured: true }, 200);
    }

    if (body.action === "revoke" || body.action === "set_role") {
      if (typeof body.invite_id !== "string") return json({ error: "Convite inválido." }, 400);
      const update = body.action === "revoke"
        ? { status: "revoked", token_hash: null }
        : (["editor", "viewer"].includes(body.role) ? { role: body.role } : null);
      if (!update) return json({ error: "Papel inválido." }, 400);
      const { data, error } = await admin.from("workspace_invites")
        .update(update)
        .eq("id", body.invite_id)
        .eq("workspace_id", body.workspace_id)
        .in("status", ["pending", "pending_delivery"])
        .select("id, status, role")
        .maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Convite não encontrado ou já não está activo." }, 404);
      return json({ invite: data });
    }

    return json({ error: "Acção não suportada." }, 400);
  } catch (error) {
    console.error("core-workspace-invitations failed", error);
    return json({ error: "Não foi possível processar o convite." }, 500);
  }
});
