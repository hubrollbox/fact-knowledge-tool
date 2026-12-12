import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { hasApprovedFktAccount } from "../_shared/account-approval.ts";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const BUCKET = "inspect-relatorios";
const GENERATOR_VERSION = "inspect-audit-pdf-v1";
const MAX_PDF_BYTES = 20 * 1024 * 1024;
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;

// The report payload mirrors a versioned JSON snapshot whose shape is validated by the caller.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function cleanText(value: unknown): string {
  return String(value ?? "-")
    .normalize("NFC")
    .replace(/[—–]/g, "-")
    .replace(/[\r\n\t]+/g, " ")
    .split("")
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join("")
    .replace(/[^\x20-\x7e\u00a0-\u00ff\u20ac]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim() || "-";
}

function datePt(value: unknown): string {
  if (!value) return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return cleanText(value);
  return new Intl.DateTimeFormat("pt-PT", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Lisbon",
  }).format(date);
}

function statusPt(value: unknown): string {
  const labels: Record<string, string> = {
    compliant: "Conforme",
    non_compliant: "Não conforme",
    not_applicable: "Não aplicável",
    not_verified: "Não verificado",
  };
  return labels[String(value)] ?? cleanText(value);
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", copy.buffer)));
}

async function renderReport(payload: Json): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle("FKT Inspect - Relatório de auditoria");
  document.setAuthor("FKT Inspect");
  document.setSubject(`Submissão ${payload.submission_number} · ${payload.audit_id}`);
  document.setCreator("FKT Inspect / inspect-audit-pdf-v1");
  document.setProducer("FKT Inspect");

  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const snapshot = payload.snapshot as Json;
  const effective = (snapshot.effective_snapshot ?? snapshot) as Json;
  const audit = (effective.audit ?? snapshot.audit ?? {}) as Json;
  const template = (effective.template ?? snapshot.template ?? {}) as Json;
  const templateSnapshot = (template.snapshot ?? {}) as Json;
  const results = Array.isArray(effective.results) ? effective.results as Json[] : [];
  const measurements = Array.isArray(effective.measurements) ? effective.measurements as Json[] : [];
  const evidence = Array.isArray(effective.evidence) ? effective.evidence as Json[] : [];
  const clarifications = Array.isArray(effective.clarifications) ? effective.clarifications as Json[] : [];
  const amendments = Array.isArray(snapshot.amendments) ? snapshot.amendments as Json[] : [];
  const isAmendment = payload.submission_kind === "amendment";
  const templateName = templateSnapshot.name ?? templateSnapshot.title ?? templateSnapshot.template_name ?? "Modelo de auditoria";
  const templateVersion = templateSnapshot.version_number ?? templateSnapshot.version ?? "—";

  let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  const addPage = () => {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;
    page.drawText("FKT INSPECT · RELATÓRIO DE AUDITORIA", {
      x: MARGIN, y, size: 8, font: bold, color: rgb(0.25, 0.31, 0.38),
    });
    y -= 24;
  };

  const ensure = (height: number) => {
    if (y - height < 58) addPage();
  };

  const wrap = (text: string, font: typeof regular, size: number, maxWidth: number): string[] => {
    const words = cleanText(text).split(" ");
    const lines: string[] = [];
    let line = "";
    for (const originalWord of words) {
      let word = originalWord;
      while (font.widthOfTextAtSize(word, size) > maxWidth && word.length > 1) {
        let split = 1;
        while (split < word.length && font.widthOfTextAtSize(word.slice(0, split + 1), size) <= maxWidth) split += 1;
        const chunk = word.slice(0, split);
        if (line) { lines.push(line); line = ""; }
        lines.push(chunk);
        word = word.slice(split);
      }
      const candidate = line ? line + " " + word : word;
      if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : ["—"];
  };

  const paragraph = (text: unknown, options: { size?: number; bold?: boolean; indent?: number; gap?: number } = {}) => {
    const size = options.size ?? 9.5;
    const font = options.bold ? bold : regular;
    const x = MARGIN + (options.indent ?? 0);
    const maxWidth = PAGE_WIDTH - MARGIN * 2 - (options.indent ?? 0);
    const lines = wrap(cleanText(text), font, size, maxWidth);
    for (const line of lines) {
      ensure(size + 5);
      page.drawText(line, { x, y, size, font, color: rgb(0.13, 0.16, 0.19) });
      y -= size + 4;
    }
    y -= options.gap ?? 2;
  };

  const heading = (text: string) => {
    ensure(32);
    y -= 7;
    page.drawText(cleanText(text).toUpperCase(), {
      x: MARGIN, y, size: 11, font: bold, color: rgb(0.10, 0.23, 0.34),
    });
    y -= 8;
    page.drawLine({
      start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 0.7, color: rgb(0.72, 0.78, 0.82),
    });
    y -= 17;
  };

  const field = (label: string, value: unknown) => {
    paragraph(`${label}: ${cleanText(value)}`, { size: 9, gap: 1 });
  };

  page.drawText("FKT INSPECT", { x: MARGIN, y, size: 9, font: bold, color: rgb(0.10, 0.23, 0.34) });
  y -= 25;
  paragraph(isAmendment ? "Relatório de auditoria · Adenda" : "Relatório de auditoria", { size: 21, bold: true, gap: 5 });
  paragraph(cleanText(audit.title ?? "Auditoria"), { size: 14, bold: true, gap: 8 });
  field("Submissão", `n.º ${payload.submission_number} · ${isAmendment ? "Adenda" : "Original"}`);
  field("Emitida em", datePt(payload.submitted_at));
  field("Emitida por", payload.submitted_by);
  field("Data planeada", datePt(audit.planned_at));
  field("Início da auditoria", datePt(audit.started_at));
  field("Conclusão da auditoria", datePt(audit.completed_at));
  field("Identificador da auditoria", payload.audit_id);
  field("Identificador da submissão", payload.submission_id);
  field("Hash SHA-256 do snapshot", payload.snapshot_hash);
  field("Modelo", `${templateName} · versão ${templateVersion}`);
  field("Estado imediatamente antes da submissão", audit.status_before_submission === "approved" ? "Aprovada" : audit.status_before_submission);
  field("Âmbito", audit.scope_description);
  field("Operador identificado", audit.operator_name);
  if (audit.operator_tax_identifier) field("Identificação fiscal do operador", audit.operator_tax_identifier);
  if (audit.operator_identity_pending_reason) field("Identificação do operador pendente", audit.operator_identity_pending_reason);
  field("Referência do estabelecimento", payload.establishment_id);
  paragraph("A identificação nominal e a morada do estabelecimento não constam do snapshot desta submissão; não foram obtidas a partir do registo actual.", { size: 8, gap: 5 });

  heading("Resumo dos resultados");
  const counts = {
    compliant: results.filter((item) => item.result?.status === "compliant").length,
    non_compliant: results.filter((item) => item.result?.status === "non_compliant").length,
    not_applicable: results.filter((item) => item.result?.status === "not_applicable").length,
    not_verified: results.filter((item) => item.result?.status === "not_verified" || !item.result?.status).length,
  };
  paragraph(`Critérios: ${results.length} · Conforme: ${counts.compliant} · Não conforme: ${counts.non_compliant} · Não aplicável: ${counts.not_applicable} · Não verificado/sem resultado: ${counts.not_verified}`, { bold: true, gap: 5 });

  heading("Critérios e resultados");
  const groups = new Map<string, Json[]>();
  for (const item of results) {
    const section = cleanText(item.criterion?.section?.title ?? "Sem secção");
    if (!groups.has(section)) groups.set(section, []);
    groups.get(section)!.push(item);
  }
  if (!results.length) paragraph("O snapshot não contém resultados de critérios.");
  for (const [section, items] of groups) {
    paragraph(section, { size: 10, bold: true, gap: 3 });
    for (const item of items) {
      const criterion = item.criterion ?? {};
      const result = item.result ?? {};
      paragraph(`${criterion.code ? criterion.code + " · " : ""}${criterion.title ?? "Critério sem título"} — ${result.status ? statusPt(result.status) : "Sem resultado"}`, { bold: true, indent: 8, gap: 1 });
      if (result.observation) paragraph(`Observação: ${result.observation}`, { indent: 16, gap: 1 });
      if (result.justification) paragraph(`Justificação: ${result.justification}`, { indent: 16, gap: 1 });
      if (criterion.reference_source || criterion.reference_locator || criterion.reference_version) {
        paragraph(`Referência: ${[criterion.reference_source, criterion.reference_locator, criterion.reference_version].filter(Boolean).join(" · ")}`, { size: 8, indent: 16, gap: 1 });
      }
      if (criterion.applicability_note) paragraph(`Aplicabilidade: ${criterion.applicability_note}`, { size: 8, indent: 16, gap: 1 });
    }
  }

  if (measurements.length) {
    heading("Medições");
    for (const item of measurements) {
      paragraph(`${item.parameter_name ?? "Parâmetro"}: ${item.value ?? "—"} ${item.unit ?? ""}`, { bold: true, gap: 1 });
      field("Data/hora", datePt(item.measured_at));
      if (item.equipment) field("Equipamento", item.equipment);
      if (item.location) field("Local", item.location);
      if (item.applicable_limit) field("Limite aplicável registado", item.applicable_limit);
      if (item.rule_reference || item.rule_version) field("Regra/referência", [item.rule_reference, item.rule_version].filter(Boolean).join(" · "));
    }
  }

  if (evidence.length) {
    heading("Evidências associadas");
    for (const item of evidence) {
      paragraph(item.original_name ?? item.kind ?? "Evidência sem nome", { bold: true, gap: 1 });
      field("Tipo", item.kind);
      field("Carregada em", datePt(item.uploaded_at));
      if (item.size_bytes != null) field("Dimensão", `${item.size_bytes} bytes`);
    }
    paragraph("Este PDF contém os metadados das evidências; os ficheiros originais não são incorporados.", { size: 8, gap: 2 });
  } else {
    heading("Evidências associadas");
    paragraph("Não existem evidências incluídas no snapshot desta submissão.");
  }

  if (clarifications.length) {
    heading("Esclarecimentos");
    for (const item of clarifications) paragraph(item.text ?? "Esclarecimento sem texto", { gap: 3 });
  }

  if (isAmendment) {
    heading("Histórico da adenda");
    paragraph(`Motivo global: ${payload.amendment_reason ?? snapshot.amendment_reason ?? "—"}`, { bold: true });
    const previous = snapshot.previous_submission ?? {};
    field("Submissão anterior", `n.º ${previous.submission_number ?? "—"} · ${previous.id ?? payload.previous_submission_id ?? "—"}`);
    field("Hash anterior", previous.snapshot_hash);
    for (const item of amendments) {
      paragraph(`Tipo: ${item.item_kind ?? "—"}`, { bold: true, gap: 1 });
      if (item.reason) paragraph(`Motivo: ${item.reason}`, { indent: 8 });
      if (item.previous_value && Object.keys(item.previous_value).length) paragraph(`Valor anterior: ${JSON.stringify(item.previous_value)}`, { size: 8, indent: 8 });
      if (item.amended_value && Object.keys(item.amended_value).length) paragraph(`Valor corrigido/adicionado: ${JSON.stringify(item.amended_value)}`, { size: 8, indent: 8 });
    }
  }

  heading("Limites e interpretação");
  paragraph("Este relatório reproduz o conteúdo do snapshot imutável identificado pelo hash SHA-256 acima. Não substitui a avaliação do operador alimentar, de um profissional competente ou das autoridades, não constitui certificação e não garante conformidade legal.");
  paragraph("A emissão deste PDF não altera a auditoria, a submissão, os resultados ou as adendas. Cada nova adenda exige uma nova submissão e um novo relatório.");

  const pages = document.getPages();
  pages.forEach((current, index) => {
    current.drawLine({
      start: { x: MARGIN, y: 42 }, end: { x: PAGE_WIDTH - MARGIN, y: 42 },
      thickness: 0.5, color: rgb(0.78, 0.81, 0.84),
    });
    current.drawText(`FKT Inspect · Documento gerado em ${datePt(new Date().toISOString())}`, {
      x: MARGIN, y: 28, size: 7, font: regular, color: rgb(0.38, 0.42, 0.46),
    });
    current.drawText(`Página ${index + 1} de ${pages.length}`, {
      x: PAGE_WIDTH - MARGIN - 65, y: 28, size: 7, font: regular, color: rgb(0.38, 0.42, 0.46),
    });
  });

  return await document.save();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);
    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) return response({ error: "Pedido inválido." }, 415);
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || typeof body.submission_id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.submission_id)) {
      return response({ error: "Identificador da submissão inválido." }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) throw new Error("Configuração Supabase incompleta.");

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const token = authorization.slice("Bearer ".length);
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return response({ error: "Sessão inválida ou expirada." }, 401);
    if (!await hasApprovedFktAccount(() => userClient.rpc("fkt_account_access_status"))) return response({ error: "A conta aguarda aprovação do Administrador Global." }, 403);

    const { data: payload, error: payloadError } = await userClient.rpc(
      "inspect_get_audit_submission_report_payload",
      { _submission_id: body.submission_id },
    );
    if (payloadError || !payload) {
      const forbidden = payloadError?.code === "42501";
      return response({ error: forbidden ? "Sem permissão para gerar este relatório." : "Não foi possível validar a submissão." }, forbidden ? 403 : 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const existing = await admin.from("inspect_reports")
      .select("id,bucket_id,storage_path,file_sha256,size_bytes")
      .eq("submission_id", body.submission_id)
      .eq("generator_version", GENERATOR_VERSION)
      .maybeSingle();
    if (existing.error) throw existing.error;

    let reportId = existing.data?.id as string | undefined;
    let bucket = existing.data?.bucket_id as string | undefined;
    let storagePath = existing.data?.storage_path as string | undefined;
    let fileSha256 = existing.data?.file_sha256 as string | undefined;
    let reused = Boolean(reportId && bucket && storagePath);

    if (!reportId || !bucket || !storagePath) {
      const pdf = await renderReport(payload as Json);
      if (pdf.byteLength < 1 || pdf.byteLength > MAX_PDF_BYTES) {
        return response({ error: "O relatório excede o limite permitido." }, 413);
      }
      const path = `${payload.inspect_organisation_id}/${payload.audit_id}/${payload.submission_id}/${crypto.randomUUID()}.pdf`;
      const digest = await sha256(pdf);
      const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, pdf, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (uploadError) throw uploadError;

      const { data: registeredId, error: registerError } = await userClient.rpc(
        "inspect_register_audit_report",
        {
          _submission_id: body.submission_id,
          _storage_path: path,
          _file_sha256: digest,
          _size_bytes: pdf.byteLength,
          _generator_version: GENERATOR_VERSION,
        },
      );
      if (registerError || !registeredId) {
        await admin.storage.from(BUCKET).remove([path]);
        if (registerError?.code === "23505") {
          const raced = await admin.from("inspect_reports")
            .select("id,bucket_id,storage_path,file_sha256,size_bytes")
            .eq("submission_id", body.submission_id)
            .eq("generator_version", GENERATOR_VERSION)
            .maybeSingle();
          if (!raced.error && raced.data) {
            reportId = raced.data.id;
            bucket = raced.data.bucket_id;
            storagePath = raced.data.storage_path;
            fileSha256 = raced.data.file_sha256;
            reused = true;
          } else {
            return response({ error: "O relatório já está a ser emitido. Actualiza e tenta novamente." }, 409);
          }
        } else {
          const forbidden = registerError?.code === "42501";
          return response({ error: forbidden ? "Sem permissão para registar este relatório." : "Não foi possível registar o relatório." }, forbidden ? 403 : 400);
        }
      } else {
        reportId = registeredId as string;
        bucket = BUCKET;
        storagePath = path;
        fileSha256 = digest;
      }
    }

    const { data: storedPdf, error: storedPdfError } = await admin.storage.from(bucket!).download(storagePath!);
    if (storedPdfError || !storedPdf) throw storedPdfError ?? new Error("O ficheiro do relatório não está disponível.");
    const storedDigest = await sha256(new Uint8Array(await storedPdf.arrayBuffer()));
    if (!fileSha256 || storedDigest !== fileSha256) {
      throw new Error("A integridade do PDF armazenado não corresponde ao registo.");
    }

    return response({
      report_id: reportId,
      submission_id: payload.submission_id,
      submission_number: payload.submission_number,
      file_sha256: fileSha256 ?? null,
      reused,
    });
  } catch (error) {
    console.error("generate_inspect_audit_report_failed");
    return response({ error: "Não foi possível gerar ou abrir o relatório." }, 500);
  }
});
