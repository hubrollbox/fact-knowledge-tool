import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { buildWorksDemoSeed, hasExpectedDemoRelations } from "../_shared/demoWorksSeed.ts";

const DEMO_ACCOUNTS = [
  { email: "demo.owner@fkt.test", role: "owner" },
  { email: "demo.admin@fkt.test", role: "admin" },
  { email: "demo.editor@fkt.test", role: "editor" },
  { email: "demo.viewer@fkt.test", role: "viewer" },
] as const;
const WORKSPACE_NAME = "FKT Demo Workspace";
const ALLOWED_ORIGINS = new Set([
  "https://fact-knowledge-tool.lovable.app",
  "https://v0-fact-knowledge-tool.vercel.app",
  "https://fkt-fact-knowledge-tool-git-main-rollbox.vercel.app",
  "https://fkt-fact-knowledge-tool-rollbox.vercel.app",
  "http://localhost:5173",
]);

function json(body: unknown, status: number, origin: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

async function listAllUsers(admin: SupabaseClient<any, "public", "public", any, any>) {
  const users = [];
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
  throw new Error("Não foi possível concluir a pesquisa paginada das contas Demo.");
}

type SeedRow = Record<string, unknown> & { id: string; workspace_id: string; obra_id?: string };

async function createDemoActor(
  admin: SupabaseClient<any, "public", "public", any, any>,
  url: string,
  anonKey: string,
  email: string,
): Promise<SupabaseClient<any, "public", "public", any, any>> {
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError) throw linkError;
  const tokenHash = link.properties?.hashed_token;
  if (!tokenHash) throw new Error(`Não foi possível gerar sessão autenticada para ${email}.`);

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: verified, error: verifyError } = await authClient.auth.verifyOtp({
    token_hash: tokenHash,
    type: "magiclink",
  });
  if (verifyError || !verified.session) {
    throw new Error(`Não foi possível iniciar sessão autenticada para ${email}: ${verifyError?.message ?? "sessão ausente"}`);
  }

  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${verified.session.access_token}` } },
  });
}

async function insertMissing(
  actor: SupabaseClient<any, "public", "public", any, any>,
  table: "obras" | "obras_visitas" | "obras_ocorrencias" | "obras_acoes",
  rows: SeedRow[],
) {
  const ids = rows.map((row) => row.id);
  const selectedColumns = {
    obras: "id,workspace_id",
    obras_visitas: "id,workspace_id,obra_id",
    obras_ocorrencias: "id,workspace_id,obra_id,visita_id",
    obras_acoes: "id,workspace_id,obra_id,ocorrencia_id,visita_id",
  }[table];
  const { data: existing, error: existingError } = await actor.from(table)
    .select(selectedColumns).in("id", ids);
  if (existingError) throw existingError;

  const existingRows = (existing ?? []) as unknown as SeedRow[];
  if (!hasExpectedDemoRelations(rows, existingRows, false)) {
    throw new Error(`Os IDs Demo existentes em ${table} têm workspace ou relações divergentes; nenhuma linha foi substituída.`);
  }

  const existingIds = new Set(existingRows.map((row) => row.id));
  const missing = rows.filter((row) => !existingIds.has(row.id));
  if (missing.length > 0) {
    const { error } = await actor.from(table).insert(missing);
    if (error) throw error;
  }

  const { data: verified, error: verifyError } = await actor.from(table)
    .select(selectedColumns).in("id", ids);
  if (verifyError) throw verifyError;
  const verifiedRows = (verified ?? []) as unknown as SeedRow[];
  if (!hasExpectedDemoRelations(rows, verifiedRows)) {
    throw new Error(`A verificação final de ${table} detectou registos em falta ou relações/workspace divergentes.`);
  }

  return { total: rows.length, added: missing.length, already_present: rows.length - missing.length };
}


function canonicalSeedValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalSeedValue);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(source).sort().map((key) => [key, canonicalSeedValue(source[key])]));
  }
  return value;
}

function sameSeedValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(canonicalSeedValue(left)) === JSON.stringify(canonicalSeedValue(right));
}

async function insertNatural(
  actor: SupabaseClient<any, "public", "public", any, any>,
  table: string,
  filters: Record<string, unknown>,
  row: Record<string, unknown>,
  verifyFields: string[],
) {
  let query = actor.from(table).select("*");
  for (const [column, value] of Object.entries(filters)) {
    query = value === null ? query.is(column, null) : query.eq(column, value);
  }
  const { data: existing, error: readError } = await query.maybeSingle();
  if (readError) throw readError;
  if (existing) {
    for (const field of verifyFields) {
      if (!sameSeedValue((existing as Record<string, unknown>)[field], row[field])) {
        throw new Error(`O registo Demo existente em ${table} diverge no campo ${field}; não foi alterado.`);
      }
    }
    return { data: existing as Record<string, unknown>, added: false };
  }
  const { data, error } = await actor.from(table).insert(row).select("*").single();
  if (error) throw error;
  return { data: data as Record<string, unknown>, added: true };
}

Deno.serve(async (req: Request) => {
  const requestOrigin = req.headers.get("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(requestOrigin)) return json({ error: "Origem não autorizada." }, 403, "https://fact-knowledge-tool.lovable.app");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": requestOrigin,
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  } });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405, requestOrigin);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Sessão inválida." }, 401, requestOrigin);

    const body = await req.json().catch(() => ({}));
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId)) {
      return json({ error: "Workspace Demo inválido." }, 400, requestOrigin);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceRoleKey) throw new Error("Configuração Supabase incompleta.");

    const caller = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: callerData, error: callerError } = await caller.auth.getUser();
    if (callerError || !callerData.user) return json({ error: "Sessão inválida ou expirada." }, 401, requestOrigin);

    const { data: isGlobalAdmin, error: adminCheckError } = await caller.rpc("is_fkt_global_admin");
    if (adminCheckError) throw adminCheckError;
    if (isGlobalAdmin !== true) return json({ error: "Apenas o Administrador Global FKT pode gerar dados Demo." }, 403, requestOrigin);

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const users = await listAllUsers(admin);
    const demoUsers = DEMO_ACCOUNTS.map((account) => {
      const user = users.find((item) => item.email?.toLowerCase() === account.email);
      if (!user || user.app_metadata?.fkt_demo !== true ||
          user.app_metadata?.fkt_demo_role !== account.role ||
          user.app_metadata?.fkt_demo_workspace_id !== workspaceId) {
        throw new Error(`A conta Demo ${account.email} não está provisionada no workspace indicado.`);
      }
      return { ...account, id: user.id };
    });
    const owner = demoUsers.find((item) => item.role === "owner")!;
    const managerAccount = demoUsers.find((item) => item.role === "admin")!;
    const editor = demoUsers.find((item) => item.role === "editor")!;
    const viewerAccount = demoUsers.find((item) => item.role === "viewer")!;

    const { data: workspace, error: workspaceError } = await admin.from("workspaces")
      .select("id,user_id,name").eq("id", workspaceId).eq("user_id", owner.id)
      .eq("name", WORKSPACE_NAME).maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace) return json({ error: "O workspace não corresponde ao workspace Demo reservado." }, 409, requestOrigin);

    const { data: module, error: moduleError } = await admin.from("workspace_modules")
      .select("module_slug,is_active").eq("workspace_id", workspaceId)
      .eq("module_slug", "obras").eq("is_active", true).maybeSingle();
    if (moduleError) throw moduleError;
    if (!module) return json({ error: "O módulo Works não está activo no workspace Demo." }, 409, requestOrigin);

    // Use a genuine Demo owner session for all Works inserts. The service-role
    // client is restricted to account/workspace verification and minting this
    // short-lived magic-link session; it never writes Works business rows.
    const ownerActor = await createDemoActor(admin, url, anonKey, owner.email);
    const managerActor = await createDemoActor(admin, url, anonKey, managerAccount.email);
    const editorActor = await createDemoActor(admin, url, anonKey, editor.email);
    const viewerActor = await createDemoActor(admin, url, anonKey, viewerAccount.email);
    const seed = buildWorksDemoSeed(workspaceId, owner.id, editor.id);
    const counts: Record<string, unknown> = {
      obras: await insertMissing(ownerActor, "obras", seed.obras),
      visitas: await insertMissing(ownerActor, "obras_visitas", seed.visitas),
      ocorrencias: await insertMissing(ownerActor, "obras_ocorrencias", seed.ocorrencias),
      acoes: await insertMissing(ownerActor, "obras_acoes", seed.acoes),
    };


    const primaryObra = seed.obras[0];
    const demoVisit = seed.visitas[0];
    const demoOccurrence = seed.ocorrencias[0];
    const { data: actualVisit, error: actualVisitError } = await ownerActor.from("obras_visitas")
      .select("data_visita").eq("id", demoVisit.id).single();
    if (actualVisitError) throw actualVisitError;
    const capturedAt = String(actualVisit.data_visita) + "T12:00:00.000Z";

    // A synthetic vector illustration is deliberately labelled as such; it is
    // not presented as a real site photograph or evidence of completed works.
    const photoId = "f7140000-0000-4000-8000-000000000001";
    const photoPath = workspaceId + "/" + photoId + ".svg";
    const svgPhoto = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#e8eef4"/><rect x="150" y="130" width="900" height="540" rx="8" fill="#cbd5e1" stroke="#64748b" stroke-width="8"/><rect x="220" y="210" width="760" height="390" fill="#f8fafc" stroke="#64748b" stroke-width="5"/><path d="M220 340H980M220 470H980M410 210V600M600 210V600M790 210V600" stroke="#94a3b8" stroke-width="5"/><path d="M120 180V680M1080 180V680M90 180H1110M90 680H1110" stroke="#d97706" stroke-width="10" stroke-dasharray="18 12" fill="none"/><rect x="270" y="710" width="660" height="54" rx="12" fill="#0f172a"/><text x="600" y="746" font-family="Arial,sans-serif" font-size="26" text-anchor="middle" fill="#fff">IMAGEM SINTÉTICA — DEMONSTRAÇÃO FKT</text></svg>';
    const { data: photoObjects, error: photoListError } = await ownerActor.storage.from("obras-fotos").list(workspaceId);
    if (photoListError) throw photoListError;
    if (!(photoObjects ?? []).some((object) => object.name === photoId + ".svg")) {
      const { error: photoUploadError } = await ownerActor.storage.from("obras-fotos").upload(
        photoPath, new Blob([svgPhoto], { type: "image/svg+xml" }), { contentType: "image/svg+xml", upsert: false },
      );
      if (photoUploadError) throw photoUploadError;
    }
    const photoResult = await insertNatural(ownerActor, "obras_fotos", { id: photoId }, {
      id: photoId, workspace_id: workspaceId, visita_id: demoVisit.id, ocorrencia_id: demoOccurrence.id,
      storage_path: photoPath, legenda: "Imagem sintética de demonstração — não é fotografia de obra.",
      capturada_em: capturedAt, latitude: null, longitude: null,
    }, ["workspace_id","visita_id","ocorrencia_id","storage_path","legenda","latitude","longitude"]);
    counts.fotografias = { total: 1, added: photoResult.added ? 1 : 0 };

    // Private document storage uses the authenticated owner session and the
    // workspace/obra/document folder layout enforced by Storage RLS.
    const documentId = "f7150000-0000-4000-8000-000000000001";
    const documentTitle = "Nota de visita — demonstração FKT";
    await insertNatural(ownerActor, "obras_documentos", { id: documentId }, {
      id: documentId, workspace_id: workspaceId, obra_id: primaryObra.id,
      titulo: documentTitle, categoria: "outro", entidade_origem: "Equipa Demo",
      identificador: "DOC-DEMO-001", data_documento: actualVisit.data_visita,
      notas: "Documento fictício de demonstração; não constitui evidência de obra real.",
      created_by: owner.id,
    }, ["workspace_id","obra_id","titulo","categoria","entidade_origem","identificador","data_documento","notas","created_by"]);
    const documentPath = workspaceId + "/" + primaryObra.id + "/" + documentId + "/v1/nota-visita-demo.txt";
    const documentText = "FKT WORKS — DOCUMENTO FICTÍCIO DE DEMONSTRAÇÃO\n\nObra: " + primaryObra.nome +
      "\nVisita: " + actualVisit.data_visita +
      "\nOcorrência associada: " + demoOccurrence.titulo +
      "\n\nEste ficheiro serve exclusivamente para demonstrar o arquivo documental, versões e associações. Não é um documento contratual, técnico ou evidência de obra real.\n";
    const { data: documentVersions, error: documentVersionsError } = await ownerActor.from("obras_documento_versoes")
      .select("id,numero_versao,storage_path,nome_ficheiro").eq("documento_id", documentId).order("numero_versao", { ascending: true });
    if (documentVersionsError) throw documentVersionsError;
    let documentVersionId = "";
    let documentVersionAdded = false;
    if (!documentVersions?.length) {
      const { data: storedObjects, error: storedObjectsError } = await ownerActor.storage.from("obras-documentos")
        .list(workspaceId + "/" + primaryObra.id + "/" + documentId + "/v1");
      if (storedObjectsError) throw storedObjectsError;
      if (!(storedObjects ?? []).some((object) => object.name === "nota-visita-demo.txt")) {
        const { error: documentUploadError } = await ownerActor.storage.from("obras-documentos").upload(
          documentPath, new Blob([documentText], { type: "text/plain" }), { contentType: "text/plain", upsert: false },
        );
        if (documentUploadError) throw documentUploadError;
      }
      const { data: createdVersion, error: createVersionError } = await ownerActor.rpc("create_obras_documento_versao", {
        _documento_id: documentId, _storage_path: documentPath,
        _nome_ficheiro: "nota-visita-demo.txt", _mime_type: "text/plain",
        _tamanho_bytes: new TextEncoder().encode(documentText).length,
        _notas: "Versão inicial fictícia para demonstração.",
      });
      if (createVersionError) throw createVersionError;
      documentVersionId = String(createdVersion);
      documentVersionAdded = true;
    } else {
      const firstVersion = documentVersions[0];
      if (firstVersion.storage_path !== documentPath || firstVersion.nome_ficheiro !== "nota-visita-demo.txt") {
        throw new Error("A versão documental Demo existente diverge; não foi alterada.");
      }
      documentVersionId = String(firstVersion.id);
    }
    const documentLink = await insertNatural(ownerActor, "obras_documentos_ligacoes", {
      documento_id: documentId, visita_id: demoVisit.id, ocorrencia_id: demoOccurrence.id,
    }, {
      documento_id: documentId, workspace_id: workspaceId, obra_id: primaryObra.id,
      visita_id: demoVisit.id, ocorrencia_id: demoOccurrence.id, created_by: owner.id,
    }, ["workspace_id","obra_id","visita_id","ocorrencia_id","created_by"]);
    counts.documentos = { total: 1, added: documentVersionAdded ? 1 : 0 };
    counts.documentLinks = { total: 1, added: documentLink.added ? 1 : 0 };
    const { data: existingActionAttachments, error: existingActionAttachmentsError } = await ownerActor.from("obras_acoes_anexos")
      .select("id,criado_por,versao:obras_documento_versoes!inner(nome_ficheiro)")
      .eq("acao_id", seed.acoes[0].id);
    if (existingActionAttachmentsError) throw existingActionAttachmentsError;
    const existingDemoActionAttachment = (existingActionAttachments ?? []).find((item) =>
      (Array.isArray(item.versao) ? item.versao[0]?.nome_ficheiro : (item.versao as { nome_ficheiro: string } | null)?.nome_ficheiro) === "anexo-visita-demo.txt"
    );
    let actionAttachmentAdded = false;
    if (!existingDemoActionAttachment) {
      const attachmentForm = new FormData();
      attachmentForm.append("acao_id", seed.acoes[0].id);
      attachmentForm.append("file", new File([documentText], "anexo-visita-demo.txt", { type: "text/plain" }));
      const { data: uploadedActionAttachment, error: uploadActionAttachmentError } = await ownerActor.functions.invoke(
        "upload-works-action-attachment", { body: attachmentForm },
      );
      if (uploadActionAttachmentError) throw uploadActionAttachmentError;
      if (!uploadedActionAttachment?.id) throw new Error("O serviço de anexos não confirmou a associação à acção Demo.");
      actionAttachmentAdded = true;
    } else if (existingDemoActionAttachment.criado_por !== owner.id) {
      throw new Error("O anexo Demo existente foi criado por outro actor; não foi alterado.");
    }
    counts.actionAttachments = { total: 1, added: actionAttachmentAdded ? 1 : 0 };


    // Append-only discussion and effectiveness checks are recorded by their
    // real Demo actors. Only already-concluded actions receive a verification.
    let commentsAdded = 0;
    for (const action of seed.acoes) {
      const commentText = "Acompanhamento fictício: a equipa Demo actualizou o estado e manterá o registo de evidência associado à acção.";
      const result = await insertNatural(editorActor, "obras_acoes_comentarios", {
        acao_id: action.id, autor_id: editor.id, mensagem: commentText,
      }, {
        acao_id: action.id, workspace_id: workspaceId, obra_id: action.obra_id,
        autor_id: editor.id, mensagem: commentText,
      }, ["workspace_id","obra_id","autor_id","mensagem"]);
      if (result.added) commentsAdded++;
    }
    counts.actionComments = { total: seed.acoes.length, added: commentsAdded };

    let verificationsAdded = 0;
    for (const action of seed.acoes.filter((row) => row.estado === "concluida")) {
      const description = "Verificação fictícia de demonstração: a tarefa foi revista no cenário Demo e o resultado registado para ilustrar o histórico de eficácia.";
      const result = await insertNatural(editorActor, "obras_acoes_verificacoes", {
        acao_id: action.id, verificado_por: editor.id, descricao: description,
      }, {
        acao_id: action.id, ocorrencia_id: action.ocorrencia_id, workspace_id: workspaceId,
        resultado: "eficaz", descricao: description, evidencia: "Cenário fictício; não representa inspecção real.",
        evidencia_foto_id: null, verificado_por: editor.id,
      }, ["ocorrencia_id","workspace_id","resultado","descricao","evidencia","evidencia_foto_id","verificado_por"]);
      if (result.added) verificationsAdded++;
    }
    counts.actionVerifications = { total: seed.acoes.filter((row) => row.estado === "concluida").length, added: verificationsAdded };

    // Structured occurrence analysis keeps observations, hypotheses and
    // conclusions separate; the cause remains a hypothesis, not a confirmed fact.
    const analysisResult = await insertNatural(ownerActor, "obras_ocorrencia_analises", {
      ocorrencia_id: demoOccurrence.id,
    }, {
      ocorrencia_id: demoOccurrence.id, workspace_id: workspaceId,
      interpretacao: "A observação pode estar relacionada com a execução do revestimento ou com movimentos do suporte; ambas são hipóteses por validar.",
      conclusao: "Não existe informação suficiente para atribuir uma causa técnica definitiva no cenário fictício.",
      recomendacao: "Registar a inspecção complementar e comparar com os elementos de projecto e a documentação aplicável.",
      informacao_em_falta: "Faltam medições, histórico de execução e validação técnica no local. Este exemplo não constitui diagnóstico.",
      created_by: owner.id, updated_by: owner.id,
    }, ["workspace_id","interpretacao","conclusao","recomendacao","informacao_em_falta","created_by","updated_by"]);
    const analysisId = String(analysisResult.data.id);

    const referenceTitle = "Nota de visita fictícia — DEMO-REF-001";
    const referenceResult = await insertNatural(ownerActor, "obras_ocorrencia_referencias", {
      analise_id: analysisId, titulo: referenceTitle,
    }, {
      analise_id: analysisId, ocorrencia_id: demoOccurrence.id, workspace_id: workspaceId,
      tipo: "outro", titulo: referenceTitle, entidade_origem: "FKT Demo",
      identificador: "DEMO-REF-001", versao: "1.0", data_documento: actualVisit.data_visita,
      url: null, notas: "Referência fictícia ligada ao documento de demonstração; não é fonte técnica real.",
      documento_versao_id: documentVersionId, created_by: owner.id, updated_by: owner.id,
    }, ["ocorrencia_id","workspace_id","tipo","entidade_origem","identificador","versao","data_documento","url","notas","documento_versao_id","created_by","updated_by"]);
    const referenceId = String(referenceResult.data.id);

    const confirmedFact = "A fissura está localizada junto ao vão do segundo piso, conforme registo fictício da visita.";
    const factResult = await insertNatural(ownerActor, "obras_ocorrencia_factos", {
      analise_id: analysisId, descricao: confirmedFact,
    }, {
      analise_id: analysisId, ocorrencia_id: demoOccurrence.id, workspace_id: workspaceId,
      descricao: confirmedFact, estado: "confirmado", evidencia_foto_id: photoId,
      referencia_id: referenceId, created_by: owner.id, updated_by: owner.id,
    }, ["ocorrencia_id","workspace_id","estado","evidencia_foto_id","referencia_id","created_by","updated_by"]);
    const pendingFact = "A origem da fissura e a eventual relação com o suporte permanecem por confirmar.";
    const pendingFactResult = await insertNatural(ownerActor, "obras_ocorrencia_factos", {
      analise_id: analysisId, descricao: pendingFact,
    }, {
      analise_id: analysisId, ocorrencia_id: demoOccurrence.id, workspace_id: workspaceId,
      descricao: pendingFact, estado: "por_confirmar", evidencia_foto_id: null,
      referencia_id: null, created_by: owner.id, updated_by: owner.id,
    }, ["ocorrencia_id","workspace_id","estado","evidencia_foto_id","referencia_id","created_by","updated_by"]);
    counts.occurrenceAnalysis = { total: 1, added: analysisResult.added ? 1 : 0 };
    counts.occurrenceReferences = { total: 1, added: referenceResult.added ? 1 : 0 };
    counts.occurrenceFacts = { total: 2, added: (factResult.added ? 1 : 0) + (pendingFactResult.added ? 1 : 0) };

    const causeDescription = "Possível retracção ou preparação insuficiente do suporte (hipótese Demo).";
    const causeResult = await insertNatural(managerActor, "obras_ocorrencia_causas", {
      ocorrencia_id: demoOccurrence.id, descricao: causeDescription,
    }, {
      ocorrencia_id: demoOccurrence.id, workspace_id: workspaceId,
      descricao: causeDescription, estado: "hipotese",
      fundamentacao: "Hipótese meramente ilustrativa. Não foi confirmada por ensaio, medição ou inspecção técnica real.",
    }, ["workspace_id","estado","fundamentacao"]);
    counts.occurrenceCauses = { total: 1, added: causeResult.added ? 1 : 0 };

    const relatedOccurrence = seed.ocorrencias[1];
    const relationResult = await insertNatural(ownerActor, "obras_ocorrencias_relacoes", {
      ocorrencia_id: demoOccurrence.id, ocorrencia_relacionada_id: relatedOccurrence.id,
    }, {
      workspace_id: workspaceId, ocorrencia_id: demoOccurrence.id,
      ocorrencia_relacionada_id: relatedOccurrence.id, criado_por: owner.id,
    }, ["workspace_id","criado_por"]);
    counts.relatedOccurrences = { total: 1, added: relationResult.added ? 1 : 0 };


    // Planning activities are linked to the existing action/occurrence records.
    const dateOffset = (days: number) => {
      const value = new Date();
      value.setUTCDate(value.getUTCDate() + days);
      return value.toISOString().slice(0, 10);
    };
    const activityDefinitions = [
      {
        titulo: "Inspecção inicial da frente de fachada — Demo",
        descricao: "Registo fictício de preparação e levantamento inicial.",
        data_inicio_prevista: dateOffset(-4), data_fim_prevista: dateOffset(-3), duracao_dias: 2,
        responsavel: "Encarregado Demo", responsavel_user_id: editor.id, estado: "concluida",
        data_inicio_real: dateOffset(-4), data_fim_real: dateOffset(-3), motivo_desvio: null,
        acao_id: null, ocorrencia_id: demoOccurrence.id,
      },
      {
        titulo: "Reparação da zona afectada — Demo",
        descricao: "Actividade de demonstração associada à acção de reparação da fissura.",
        data_inicio_prevista: dateOffset(-2), data_fim_prevista: dateOffset(2), duracao_dias: 5,
        responsavel: "Equipa de fachadas", responsavel_user_id: editor.id, estado: "em_curso",
        data_inicio_real: dateOffset(-1), data_fim_real: null, motivo_desvio: "Aguarda validação de materiais no cenário fictício.",
        acao_id: seed.acoes[0].id, ocorrencia_id: demoOccurrence.id,
      },
      {
        titulo: "Verificação final da fachada — Demo",
        descricao: "Actividade planeada para demonstrar dependências e encerramento.",
        data_inicio_prevista: dateOffset(3), data_fim_prevista: dateOffset(4), duracao_dias: 2,
        responsavel: "Fiscalização Demo", responsavel_user_id: editor.id, estado: "planeada",
        data_inicio_real: null, data_fim_real: null, motivo_desvio: null,
        acao_id: seed.acoes[0].id, ocorrencia_id: demoOccurrence.id,
      },
    ];
    const activityRows: Array<{ id: string }> = [];
    let activitiesAdded = 0;
    for (const activity of activityDefinitions) {
      const result = await insertNatural(ownerActor, "obras_actividades", {
        workspace_id: workspaceId, obra_id: primaryObra.id, titulo: activity.titulo,
      }, {
        ...activity, workspace_id: workspaceId, obra_id: primaryObra.id, created_by: owner.id,
      }, ["titulo","descricao","duracao_dias","responsavel","responsavel_user_id","estado","motivo_desvio","acao_id","ocorrencia_id","created_by"]);
      activityRows.push({ id: String(result.data.id) });
      if (result.added) activitiesAdded++;
    }
    const expectedDependencies = [
      { activityId: activityRows[1].id, dependencyIds: [activityRows[0].id] },
      { activityId: activityRows[2].id, dependencyIds: [activityRows[1].id] },
    ];
    for (const dependency of expectedDependencies) {
      const { data: currentDependencies, error: dependencyReadError } = await ownerActor.from("obras_actividades_dependencias")
        .select("depende_de_id").eq("actividade_id", dependency.activityId);
      if (dependencyReadError) throw dependencyReadError;
      const actual = (currentDependencies ?? []).map((row) => String(row.depende_de_id)).sort();
      const expected = [...dependency.dependencyIds].sort();
      if (actual.length === 0) {
        const { error: dependencyError } = await ownerActor.rpc("definir_dependencias_obras_actividade", {
          p_actividade_id: dependency.activityId, p_dependencias: expected,
        });
        if (dependencyError) throw dependencyError;
      } else if (!sameSeedValue(actual, expected)) {
        throw new Error("As dependências de uma actividade Demo foram alteradas; não foram substituídas.");
      }
    }
    counts.planning = { total: activityDefinitions.length, added: activitiesAdded };

    // One preparation-stage reception includes all currently open issues/actions
    // and the private synthetic document; it is deliberately not marked received.
    const receptionItems = [
      ...seed.ocorrencias.filter((row) => row.obra_id === primaryObra.id && row.estado !== "resolvida")
        .map((row) => ({
          id: "ocorrencia:" + row.id, origem: "ocorrencia", origem_id: row.id,
          titulo: row.titulo, estado_origem: row.estado, decisao: "", justificacao: "",
        })),
      ...seed.acoes.filter((row) => row.obra_id === primaryObra.id && !["concluida","cancelada"].includes(String(row.estado)))
        .map((row) => ({
          id: "acao:" + row.id, origem: "acao", origem_id: row.id,
          titulo: row.descricao, estado_origem: row.estado, decisao: "", justificacao: "",
        })),
    ];
    const receptionResult = await insertNatural(ownerActor, "obras_recepcoes", {
      obra_id: primaryObra.id,
    }, {
      workspace_id: workspaceId, obra_id: primaryObra.id, estado: "em_preparacao",
      pendencias: receptionItems, reservas: null,
      notas: "Preparação de recepção fictícia. As pendências permanecem por decidir; não representa entrega ou aceitação real.",
      recebido_em: null, recebido_por: null, created_by: owner.id,
      documentos_ids: [documentId],
    }, ["workspace_id","estado","pendencias","reservas","notas","recebido_em","recebido_por","created_by","documentos_ids"]);
    counts.reception = { total: 1, added: receptionResult.added ? 1 : 0 };



    // Budget demo is conditional on a current, Global-Admin-configured VAT rate.
    // The seed never inserts or edits tax master data and never bypasses its audit policy.
    let approvedDemoBudgetId: string | null = null;
    let approvedDemoBudgetVersionId: string | null = null;
    const today = new Date().toISOString().slice(0, 10);
    const { data: currentRates, error: currentRatesError } = await ownerActor.from("obras_taxas_iva")
      .select("id,regiao,taxa,vigente_desde,vigente_ate,activa")
      .eq("pais", "PT").eq("regiao", "Continente").eq("taxa", 23).eq("activa", true)
      .lte("vigente_desde", today);
    if (currentRatesError) throw currentRatesError;
    const standardContinentalRate = (currentRates ?? []).find((rate) =>
      !rate.vigente_ate || String(rate.vigente_ate) >= today
    );
    if (!standardContinentalRate) {
      counts.budget = {
        status: "skipped",
        reason: "Não existe taxa normal de IVA do Continente activa e vigente; configuração reservada a Global Admin.",
      };
    } else {
      const { data: currentApprover, error: currentApproverError } = await ownerActor.from("obras_orcamento_aprovadores")
        .select("user_id").eq("workspace_id", workspaceId).eq("obra_id", primaryObra.id).maybeSingle();
      if (currentApproverError) throw currentApproverError;
      let budgetApproverId = currentApprover?.user_id as string | undefined;
      if (!budgetApproverId) {
        const approverResult = await insertNatural(ownerActor, "obras_orcamento_aprovadores", {
          workspace_id: workspaceId, obra_id: primaryObra.id,
        }, {
          workspace_id: workspaceId, obra_id: primaryObra.id, user_id: managerAccount.id,
        }, ["user_id"]);
        budgetApproverId = String(approverResult.data.user_id);
      }
      if (budgetApproverId !== managerAccount.id) {
        counts.budget = {
          status: "skipped",
          reason: "A obra já tem outro aprovador designado; o seed não substitui a decisão de configuração existente.",
        };
      } else {
        const budgetTitle = "Orçamento de reabilitação de fachada — FKT Demo";
        const { data: existingBudget, error: existingBudgetError } = await ownerActor.from("obras_orcamentos")
          .select("id,current_version_id,approved_version_id,created_by").eq("workspace_id", workspaceId)
          .eq("obra_id", primaryObra.id).eq("titulo", budgetTitle).maybeSingle();
        if (existingBudgetError) throw existingBudgetError;
        if (existingBudget && existingBudget.created_by !== owner.id) {
          throw new Error("O orçamento Demo existente foi criado por outro actor; não foi alterado nem submetido.");
        }
        let budgetId = existingBudget?.id as string | undefined;
        let budgetAdded = false;
        if (!budgetId) {
          const linePayload = [{
            ordem: 1, referencia: "SERV-DEMO-001", rubrica: "Serviços",
            descricao: "Aplicação de revestimento de fachada — cenário fictício.",
            tipo_linha: "quantidade", quantidade: 100, unidade: "m²",
            preco_unitario: 35, valor_global: null,
            desconto_tipo: "percentagem", desconto_valor: 0,
            modo_preco: "sem_iva", taxa_iva_id: standardContinentalRate.id,
            custos: [],
          }];
          const { data: createdBudget, error: createBudgetError } = await ownerActor.rpc("works_create_budget", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id,
            p_titulo: budgetTitle, p_tipo: "inicial",
            p_entidade_proponente: "Empreiteiro Demo",
            p_modo_preco: "sem_iva", p_taxa_iva_predefinida_id: standardContinentalRate.id,
            p_linhas: linePayload,
          });
          if (createBudgetError) throw createBudgetError;
          budgetId = String(createdBudget);
          budgetAdded = true;
        }
        const { data: budgetRecord, error: budgetRecordError } = await ownerActor.from("obras_orcamentos")
          .select("id,current_version_id,approved_version_id").eq("id", budgetId).single();
        if (budgetRecordError) throw budgetRecordError;
        if (!budgetRecord.current_version_id) throw new Error("O orçamento Demo não tem uma versão actual.");
        const { data: budgetVersion, error: budgetVersionError } = await ownerActor.from("obras_orcamento_versoes")
          .select("id,estado").eq("id", budgetRecord.current_version_id).single();
        if (budgetVersionError) throw budgetVersionError;
        if (budgetVersion.estado === "rascunho") {
          const { error: submitBudgetError } = await ownerActor.rpc("works_submit_budget", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id, p_orcamento_id: budgetId,
          });
          if (submitBudgetError) throw submitBudgetError;
        }
        const { data: refreshedBudgetVersion, error: refreshedBudgetVersionError } = await ownerActor.from("obras_orcamento_versoes")
          .select("id,estado").eq("id", budgetRecord.current_version_id).single();
        if (refreshedBudgetVersionError) throw refreshedBudgetVersionError;
        if (refreshedBudgetVersion.estado === "pendente_aprovacao") {
          const { error: decideBudgetError } = await managerActor.rpc("works_decide_budget", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id, p_orcamento_id: budgetId,
            p_decisao: "aprovado",
            p_observacao: "Aprovação fictícia no cenário FKT Demo; não constitui proposta comercial real.",
          });
          if (decideBudgetError) throw decideBudgetError;
        } else if (refreshedBudgetVersion.estado !== "aprovado") {
          throw new Error("O orçamento Demo está num estado inesperado e não foi alterado.");
        }
        const { data: finalBudget, error: finalBudgetError } = await ownerActor.from("obras_orcamentos")
          .select("approved_version_id,current_version_id").eq("id", budgetId).single();
        if (finalBudgetError) throw finalBudgetError;
        if (finalBudget.approved_version_id !== finalBudget.current_version_id) {
          throw new Error("A versão aprovada do orçamento Demo não corresponde à versão actual.");
        }
        approvedDemoBudgetId = budgetId;
        approvedDemoBudgetVersionId = String(finalBudget.approved_version_id);
        counts.budget = { status: "aprovado", added: budgetAdded ? 1 : 0 };
      }
    }


    // Measurements and reported execution require a contract-approved budget
    // and explicit professional profiles. Never manufacture either prerequisite.
    if (!approvedDemoBudgetId || !approvedDemoBudgetVersionId) {
      counts.measurement = { status: "skipped", reason: "Sem versão contratual aprovada no cenário Demo." };
      counts.execution = { status: "skipped", reason: "Sem versão contratual aprovada no cenário Demo." };
    } else {
      const { data: existingProfiles, error: existingProfilesError } = await ownerActor.from("obras_perfis_profissionais")
        .select("user_id,perfil").eq("workspace_id", workspaceId).eq("obra_id", primaryObra.id)
        .in("user_id", [owner.id, managerAccount.id]);
      if (existingProfilesError) throw existingProfilesError;
      const ownerProfile = (existingProfiles ?? []).find((row) => row.user_id === owner.id);
      const adminProfile = (existingProfiles ?? []).find((row) => row.user_id === managerAccount.id);
      let profilesReady = true;
      if (ownerProfile && ownerProfile.perfil !== "empreiteiro") profilesReady = false;
      if (adminProfile && adminProfile.perfil !== "fiscal") profilesReady = false;
      if (profilesReady && !ownerProfile) {
        await insertNatural(ownerActor, "obras_perfis_profissionais", {
          workspace_id: workspaceId, obra_id: primaryObra.id, user_id: owner.id,
        }, {
          workspace_id: workspaceId, obra_id: primaryObra.id, user_id: owner.id,
          perfil: "empreiteiro", assigned_by: owner.id,
        }, ["perfil"]);
      }
      if (profilesReady && !adminProfile) {
        await insertNatural(ownerActor, "obras_perfis_profissionais", {
          workspace_id: workspaceId, obra_id: primaryObra.id, user_id: managerAccount.id,
        }, {
          workspace_id: workspaceId, obra_id: primaryObra.id, user_id: managerAccount.id,
          perfil: "fiscal", assigned_by: owner.id,
        }, ["perfil"]);
      }
      if (!profilesReady) {
        counts.measurement = { status: "skipped", reason: "Os perfis profissionais existentes diferem de Empreiteiro/Fiscal; não foram substituídos." };
        counts.execution = { status: "skipped", reason: "Os perfis profissionais existentes diferem de Empreiteiro/Fiscal; não foram substituídos." };
      } else {
        const { data: contractLine, error: contractLineError } = await ownerActor.from("obras_orcamento_linhas")
          .select("id,descricao,unidade,tipo_linha,quantidade,preco_unitario").eq("orcamento_versao_id", approvedDemoBudgetVersionId)
          .eq("tipo_linha", "quantidade").order("ordem", { ascending: true }).limit(1).maybeSingle();
        if (contractLineError) throw contractLineError;
        if (!contractLine || contractLine.tipo_linha !== "quantidade" || contractLine.descricao !== "Aplicação de revestimento de fachada — cenário fictício." || contractLine.unidade !== "m²" || Number(contractLine.quantidade) !== 100 || Number(contractLine.preco_unitario) !== 35) {
          throw new Error("A linha contratual Demo diverge dos dados fictícios esperados; não foi usada para medições.");
        }

        const periodStart = "2026-11-24";
        const periodEnd = "2026-11-30";
        const measurementObservation = "Medição fictícia de demonstração — DEMO-MED-001.";
        const { data: existingMeasurement, error: existingMeasurementError } = await ownerActor.from("obras_medicoes")
          .select("id,estado,observacao,created_by").eq("workspace_id", workspaceId).eq("obra_id", primaryObra.id)
          .eq("versao_contratual_id", approvedDemoBudgetVersionId)
          .eq("periodo_inicio", periodStart).eq("periodo_fim", periodEnd).maybeSingle();
        if (existingMeasurementError) throw existingMeasurementError;
        let measurementId = existingMeasurement?.id as string | undefined;
        let measurementAdded = false;
        if (!measurementId) {
          const { data: createdMeasurement, error: createMeasurementError } = await ownerActor.rpc("works_create_measurement", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id,
            p_orcamento_id: approvedDemoBudgetId, p_versao_contratual_id: approvedDemoBudgetVersionId,
            p_periodo_inicio: periodStart, p_periodo_fim: periodEnd, p_data_medicao: periodEnd,
            p_observacao: measurementObservation,
            p_linhas: [{ linha_orcamento_id: contractLine.id, quantidade_periodo: 25, observacao: "Quantidade fictícia medida no período Demo." }],
            p_referencias: [
              { tipo: "visita", id: demoVisit.id },
              { tipo: "ocorrencia", id: demoOccurrence.id },
              { tipo: "acao", id: seed.acoes[0].id },
              { tipo: "documento_versao", id: documentVersionId },
            ],
          });
          if (createMeasurementError) throw createMeasurementError;
          measurementId = String(createdMeasurement);
          measurementAdded = true;
        } else if (!existingMeasurement || existingMeasurement.created_by !== owner.id || existingMeasurement.observacao !== measurementObservation) {
          throw new Error("A medição Demo existente tem outro autor ou observação; não foi alterada.");
        }
        const { data: measurementLines, error: measurementLinesError } = await ownerActor.from("obras_medicoes_linhas")
          .select("linha_orcamento_id,quantidade_periodo,unidade_snapshot,descricao_snapshot")
          .eq("medicao_id", measurementId);
        if (measurementLinesError) throw measurementLinesError;
        const measurementLine = measurementLines?.[0];
        if (measurementLines?.length !== 1 || measurementLine.linha_orcamento_id !== contractLine.id ||
            Number(measurementLine.quantidade_periodo) !== 25 ||
            measurementLine.unidade_snapshot !== contractLine.unidade ||
            measurementLine.descricao_snapshot !== contractLine.descricao) {
          throw new Error("A linha/snapshot da medição Demo diverge da linha contratual aprovada.");
        }
        const { data: measurementState, error: measurementStateError } = await ownerActor.from("obras_medicoes")
          .select("estado").eq("id", measurementId).single();
        if (measurementStateError) throw measurementStateError;
        if (measurementState.estado === "rascunho") {
          const { error: submitMeasurementError } = await ownerActor.rpc("works_submit_measurement", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id, p_medicao_id: measurementId,
          });
          if (submitMeasurementError) throw submitMeasurementError;
        }
        const { data: submittedMeasurement, error: submittedMeasurementError } = await ownerActor.from("obras_medicoes")
          .select("estado").eq("id", measurementId).single();
        if (submittedMeasurementError) throw submittedMeasurementError;
        if (submittedMeasurement.estado === "submetida") {
          const { error: decideMeasurementError } = await managerActor.rpc("works_decide_measurement", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id, p_medicao_id: measurementId,
            p_decisao: "aprovada", p_observacao: "Aprovação fictícia no cenário FKT Demo.",
          });
          if (decideMeasurementError) throw decideMeasurementError;
        } else if (submittedMeasurement.estado !== "aprovada") {
          throw new Error("A medição Demo está num estado inesperado e não foi alterada.");
        }
        counts.measurement = { status: "aprovada", added: measurementAdded ? 1 : 0 };

        const executionObservation = "Execução fictícia reportada — DEMO-EXEC-001.";
        const { data: existingExecution, error: existingExecutionError } = await ownerActor.from("obras_execucoes")
          .select("id,estado,observacao,created_by").eq("workspace_id", workspaceId).eq("obra_id", primaryObra.id)
          .eq("versao_contratual_id", approvedDemoBudgetVersionId)
          .eq("periodo_inicio", periodStart).eq("periodo_fim", periodEnd).maybeSingle();
        if (existingExecutionError) throw existingExecutionError;
        let executionId = existingExecution?.id as string | undefined;
        let executionAdded = false;
        if (!executionId) {
          const { data: createdExecution, error: createExecutionError } = await ownerActor.rpc("works_create_execution", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id,
            p_orcamento_id: approvedDemoBudgetId, p_versao_contratual_id: approvedDemoBudgetVersionId,
            p_periodo_inicio: periodStart, p_periodo_fim: periodEnd, p_data_execucao: periodEnd,
            p_observacao: executionObservation,
            p_linhas: [{ linha_orcamento_id: contractLine.id, quantidade_reportada: 20, observacao: "Quantidade fictícia reportada no período Demo." }],
          });
          if (createExecutionError) throw createExecutionError;
          executionId = String(createdExecution);
          executionAdded = true;
        } else if (!existingExecution || existingExecution.created_by !== owner.id || existingExecution.observacao !== executionObservation) {
          throw new Error("A execução Demo existente tem outro autor ou observação; não foi alterada.");
        }
        const { data: executionLines, error: executionLinesError } = await ownerActor.from("obras_execucoes_linhas")
          .select("linha_orcamento_id,quantidade_reportada,unidade_snapshot,descricao_snapshot")
          .eq("execucao_id", executionId);
        if (executionLinesError) throw executionLinesError;
        const executionLine = executionLines?.[0];
        if (executionLines?.length !== 1 || executionLine.linha_orcamento_id !== contractLine.id ||
            Number(executionLine.quantidade_reportada) !== 20 ||
            executionLine.unidade_snapshot !== contractLine.unidade ||
            executionLine.descricao_snapshot !== contractLine.descricao) {
          throw new Error("A linha/snapshot da execução Demo diverge da linha contratual aprovada.");
        }
        const { data: executionState, error: executionStateError } = await ownerActor.from("obras_execucoes")
          .select("estado").eq("id", executionId).single();
        if (executionStateError) throw executionStateError;
        if (executionState.estado === "rascunho") {
          const { error: submitExecutionError } = await ownerActor.rpc("works_submit_execution", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id, p_execucao_id: executionId,
          });
          if (submitExecutionError) throw submitExecutionError;
        }
        const { data: submittedExecution, error: submittedExecutionError } = await ownerActor.from("obras_execucoes")
          .select("estado").eq("id", executionId).single();
        if (submittedExecutionError) throw submittedExecutionError;
        if (submittedExecution.estado === "submetida") {
          const { error: decideExecutionError } = await managerActor.rpc("works_decide_execution", {
            p_workspace_id: workspaceId, p_obra_id: primaryObra.id, p_execucao_id: executionId,
            p_decisao: "confirmada", p_observacao: "Confirmação fictícia no cenário FKT Demo.",
          });
          if (decideExecutionError) throw decideExecutionError;
        } else if (submittedExecution.estado !== "confirmada") {
          throw new Error("A execução Demo está num estado inesperado e não foi alterada.");
        }
        counts.execution = { status: "confirmada", added: executionAdded ? 1 : 0 };
      }
    }

    // Publish a reusable visit form through the same RPC as the UI, then create
    // and complete a response as the Demo Editor with every required field set.
    const formDefinition = {
      sections: [{
        id: "f7160000-0000-4000-8000-000000000001",
        title: "Registo da visita",
        fields: [
          { id: "f7160000-0000-4000-8000-000000000011", label: "Frente de trabalho observada", type: "text", required: true },
          { id: "f7160000-0000-4000-8000-000000000012", label: "Elementos da equipa presentes", type: "number", required: true },
          { id: "f7160000-0000-4000-8000-000000000013", label: "Data do registo", type: "date", required: true },
          { id: "f7160000-0000-4000-8000-000000000014", label: "Resultado da observação", type: "choice", required: true, options: ["Conforme","Com observações","Não conforme"] },
          { id: "f7160000-0000-4000-8000-000000000015", label: "Registo revisto pelo responsável", type: "boolean", required: true },
          { id: "f7160000-0000-4000-8000-000000000016", label: "Documento associado", type: "attachment", required: true },
          { id: "f7160000-0000-4000-8000-000000000017", label: "Imagem de demonstração", type: "photo", required: true },
        ],
      }],
    };
    const formName = "Checklist de visita — FKT Demo";
    const formResult = await insertNatural(ownerActor, "obras_formularios", {
      workspace_id: workspaceId, nome: formName,
    }, {
      workspace_id: workspaceId, nome: formName,
      descricao: "Modelo fictício para demonstrar campos, validação, anexos e fotografia.",
      tipo: "visita", estado: "rascunho", draft_definicao: formDefinition,
      created_by: owner.id, updated_by: owner.id,
    }, ["descricao","tipo","created_by","updated_by"]);
    const formId = String(formResult.data.id);
    let { data: formRecord, error: formReadError } = await ownerActor.from("obras_formularios")
      .select("id,estado,current_version_id,draft_definicao").eq("id", formId).single();
    if (formReadError) throw formReadError;
    if (!formRecord) throw new Error("O formulário Demo não foi encontrado após a criação.");
    if (formRecord.estado === "rascunho") {
      if (!sameSeedValue(formRecord.draft_definicao, formDefinition)) {
        throw new Error("O rascunho do formulário Demo foi alterado; não foi substituído.");
      }
      const { error: publishFormError } = await ownerActor.rpc("publicar_obras_formulario", {
        p_formulario_id: formId,
      });
      if (publishFormError) throw publishFormError;
      const refreshed = await ownerActor.from("obras_formularios")
        .select("id,estado,current_version_id,draft_definicao").eq("id", formId).single();
      if (refreshed.error) throw refreshed.error;
      formRecord = refreshed.data;
    } else if (formRecord.estado !== "activo") {
      throw new Error("O formulário Demo está arquivado e não foi alterado.");
    }
    if (!formRecord.current_version_id) throw new Error("O formulário Demo não tem uma versão publicada.");
    const { data: publishedFormVersion, error: publishedFormVersionError } = await ownerActor.from("obras_formularios_versoes")
      .select("id,definicao").eq("id", formRecord.current_version_id).single();
    if (publishedFormVersionError) throw publishedFormVersionError;
    if (!sameSeedValue(publishedFormVersion.definicao, formDefinition)) {
      throw new Error("A versão publicada do formulário Demo diverge da definição esperada.");
    }
    const formAnswers = {
      "f7160000-0000-4000-8000-000000000011": "Inspecção visual da frente de fachada — registo fictício.",
      "f7160000-0000-4000-8000-000000000012": 3,
      "f7160000-0000-4000-8000-000000000013": actualVisit.data_visita,
      "f7160000-0000-4000-8000-000000000014": "Com observações",
      "f7160000-0000-4000-8000-000000000015": true,
      "f7160000-0000-4000-8000-000000000016": [documentId],
      "f7160000-0000-4000-8000-000000000017": [photoId],
    };
    const { data: existingResponse, error: responseReadError } = await editorActor.from("obras_formularios_respostas")
      .select("id,estado,respostas").eq("formulario_id", formId).eq("visita_id", demoVisit.id).is("ocorrencia_id", null).maybeSingle();
    if (responseReadError) throw responseReadError;
    let responseAdded = false;
    let responseId = existingResponse?.id as string | undefined;
    if (!responseId) {
      const { error: createResponseError } = await editorActor.rpc("criar_obras_formulario_resposta", {
        p_formulario_id: formId, p_obra_id: primaryObra.id, p_visita_id: demoVisit.id, p_ocorrencia_id: null,
      });
      if (createResponseError) throw createResponseError;
      const { data: createdResponse, error: createdResponseReadError } = await editorActor.from("obras_formularios_respostas")
        .select("id").eq("formulario_id", formId).eq("visita_id", demoVisit.id).is("ocorrencia_id", null).single();
      if (createdResponseReadError) throw createdResponseReadError;
      responseId = String(createdResponse.id);
      responseAdded = true;
    }
    const { data: responseRecord, error: responseRecordError } = await editorActor.from("obras_formularios_respostas")
      .select("id,estado,respostas").eq("id", responseId).single();
    if (responseRecordError) throw responseRecordError;
    if (responseRecord.estado === "rascunho") {
      const { error: saveResponseError } = await editorActor.from("obras_formularios_respostas")
        .update({ respostas: formAnswers }).eq("id", responseId);
      if (saveResponseError) throw saveResponseError;
      const { error: completeResponseError } = await editorActor.rpc("concluir_obras_formulario_resposta", {
        p_resposta_id: responseId,
      });
      if (completeResponseError) throw completeResponseError;
    } else if (responseRecord.estado !== "concluido" || !sameSeedValue(responseRecord.respostas, formAnswers)) {
      throw new Error("A resposta concluída do formulário Demo diverge; não foi alterada.");
    }
    counts.formTemplates = { total: 1, added: formResult.added ? 1 : 0 };
    counts.formResponses = { total: 1, added: responseAdded ? 1 : 0 };

    // Emit one immutable report snapshot only after the visit, analysis,
    // document, photograph and completed form are all present.
    const { data: existingReports, error: reportReadError } = await ownerActor.from("obras_relatorios_emitidos")
      .select("id,numero_versao,estado,snapshot").eq("visita_id", demoVisit.id).order("numero_versao", { ascending: false });
    if (reportReadError) throw reportReadError;
    let reportAdded = false;
    if (!existingReports?.length) {
      const { error: emitReportError } = await ownerActor.rpc("emitir_relatorio_visita", {
        p_visita_id: demoVisit.id,
      });
      if (emitReportError) throw emitReportError;
      reportAdded = true;
    } else {
      const snapshot = existingReports[0].snapshot as Record<string, unknown>;
      if (!Array.isArray(snapshot.formularios) || snapshot.formularios.length === 0 ||
          !Array.isArray(snapshot.analises) || snapshot.analises.length === 0 ||
          !Array.isArray(snapshot.fotos_visita) || snapshot.fotos_visita.length === 0) {
        throw new Error("O relatório Demo existente não contém o snapshot completo esperado; não foi reemitido.");
      }
    }
    counts.visitReports = { total: 1, added: reportAdded ? 1 : 0 };


    // The Viewer is read-only: verify that the authenticated Viewer session can
    // read each principal demo surface after all data has been created.
    const viewerReadChecks = [
      ["obras", "id"],
      ["obras_visitas", "id"],
      ["obras_ocorrencias", "id"],
      ["obras_acoes", "id"],
      ["obras_fotos", "id"],
      ["obras_documentos", "id"],
      ["obras_formularios_respostas", "id"],
      ["obras_relatorios_emitidos", "id"],
    ] as const;
    for (const [table, column] of viewerReadChecks) {
      const { data: viewerRow, error: viewerReadError } = await viewerActor.from(table)
        .select(column).eq("workspace_id", workspaceId).limit(1).maybeSingle();
      if (viewerReadError) throw new Error("O Demo Viewer não consegue consultar " + table + ": " + viewerReadError.message);
      if (!viewerRow) throw new Error("O Demo Viewer não encontrou dados de demonstração em " + table + ".");
    }
    counts.viewerReadChecks = viewerReadChecks.length;

    return json({
      module: "obras",
      phase: 2,
      counts,
      idempotent: true,
      audit: "Os registos de negócio são criados por sessões JWT reais Demo Owner, Editor/Inspect Manager and Editor, sujeitas a RLS e triggers. O anexo de acção usa a Edge Function existente, que autentica o JWT, valida a pertença ao workspace e regista o actor real. service_role é usado apenas nos fluxos internos autorizados.",
      note: "Fase 2 acrescenta fotografias sintéticas, documentos privados, anexos e comentários de acção, verificações, análise de ocorrências, causas, relações, planeamento, recepção, formulários e relatório de visita. Orçamento, medição e execução reportada são criados quando existe taxa normal de IVA do Continente activa e vigente, previamente configurada por Administrador Global; sem essa configuração, os três fluxos são omitidos e a razão surge nos contadores.",
    }, 200, requestOrigin);
  } catch (error) {
    console.error("FKT Works demo seed failed:", error);
    return json({ error: error instanceof Error ? error.message : "Não foi possível gerar os dados fictícios Works." }, 500, requestOrigin);
  }
});
