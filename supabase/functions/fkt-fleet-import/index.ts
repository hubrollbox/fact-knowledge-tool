import { createClient } from "npm:@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 5000;
const MAX_COLUMNS = 100;
const MAX_CELL_LENGTH = 5000;
const fields = [
  "external_reference", "transaction_date", "period_start", "period_end", "record_type",
  "person_or_item", "gross_amount", "commission_amount", "tips_amount", "bonuses_amount",
  "adjustment_amount", "net_payout", "currency",
] as const;
type ImportField = typeof fields[number];
type ParsedCsv = { headers: string[]; rows: string[][]; rowNumbers: number[]; malformedRows: number[] };

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function countDelimiter(line: string, delimiter: string): number {
  let count = 0, quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') {
      if (quoted && line[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (line[i] === delimiter && !quoted) count++;
  }
  return count;
}
function parseCsv(text: string): ParsedCsv {
  const normalized = text.replace(/^\uFEFF/, "");
  const firstLine = normalized.split(/\r\n|\n|\r/).find(line => line.trim()) ?? "";
  const delimiters = [",", ";", "\t"];
  const delimiter = delimiters.reduce((best, candidate) =>
    countDelimiter(firstLine, candidate) > countDelimiter(firstLine, best) ? candidate : best, ",");
  const rows: string[][] = [], starts: number[] = [];
  let row: string[] = [], field = "", quoted = false, line = 1, start = 1, unterminated: number | null = null;
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i];
    if (char === '"') {
      if (quoted && normalized[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(field); field = "";
    } else if (char === "\r" || char === "\n") {
      const crlf = char === "\r" && normalized[i + 1] === "\n";
      if (crlf) i++;
      if (quoted) field += crlf ? "\r\n" : char;
      else {
        row.push(field);
        if (row.some(value => value.trim().length > 0)) { rows.push(row); starts.push(start); }
        row = []; field = ""; start = line + 1;
      }
      line++;
    } else field += char;
    if (field.length > MAX_CELL_LENGTH) throw new Error("CELL_TOO_LARGE");
  }
  row.push(field);
  if (row.some(value => value.trim().length > 0)) { rows.push(row); starts.push(start); }
  if (quoted) unterminated = start;
  const headers = (rows.shift() ?? []).map(value => value.trim());
  const data = rows.map((values, index) => ({ values, line: starts[index + 1] }));
  const malformedRows = data.filter(item => item.values.length !== headers.length).map(item => item.line);
  if (unterminated !== null && unterminated > 1 && !malformedRows.includes(unterminated)) malformedRows.push(unterminated);
  return { headers, rows: data.map(item => item.values), rowNumbers: data.map(item => item.line), malformedRows: malformedRows.sort((a,b)=>a-b) };
}
function isValidDate(value: string): boolean {
  const input = value.trim();
  let year: number, month: number, day: number;
  const iso = input.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)?)?$/);
  const local = input.match(/^(\d{2})[/.](\d{2})[/.](\d{4})$/);
  if (iso) [, year, month, day] = iso.map(Number) as [number, number, number, number];
  else if (local) [, day, month, year] = local.map(Number) as [number, number, number, number];
  else return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function isValidAmount(value: string): boolean {
  const input = value.trim().replace(/[\s\u00a0]/g, "");
  if (!input) return true;
  if (!/^[+-]?[0-9.,]+$/.test(input)) return false;
  const unsigned = input.replace(/^[+-]/, "");
  const comma = unsigned.lastIndexOf(","), dot = unsigned.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimalAt = Math.max(comma, dot);
    const integer = unsigned.slice(0, decimalAt).replace(/[.,]/g, "");
    const fraction = unsigned.slice(decimalAt + 1);
    return /^\d+$/.test(integer) && /^\d{1,8}$/.test(fraction);
  }
  const separator = comma >= 0 ? "," : dot >= 0 ? "." : null;
  if (!separator) return /^\d+$/.test(unsigned);
  const parts = unsigned.split(separator);
  if (parts.some(part => !/^\d+$/.test(part))) return false;
  if (parts.length === 2) return parts[1].length <= 8;
  return parts.slice(1).every(part => part.length === 3);
}
async function sha256(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
async function sha256Text(value: string): Promise<string> {
  return await sha256(new TextEncoder().encode(value));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return response({ error: "Sessão inválida." }, 401);
    const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) throw new Error("Server configuration missing");

    const user = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: authData, error: authError } = await user.auth.getUser(authorization.slice(7));
    if (authError || !authData.user) return response({ error: "Sessão inválida ou expirada." }, 401);

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("multipart/form-data;")) return response({ error: "Pedido multipart obrigatório." }, 415);
    const form = await req.formData();
    if ([...form.keys()].some(key => !["workspace_id", "source_id", "mapping", "file"].includes(key))) return response({ error: "Campos inesperados." }, 400);
    const workspaceId = form.get("workspace_id"), sourceId = form.get("source_id");
    const mappingValue = form.get("mapping"), file = form.get("file");
    if (typeof workspaceId !== "string" || typeof sourceId !== "string" || typeof mappingValue !== "string" || !(file instanceof File)) {
      return response({ error: "Dados de importação incompletos." }, 400);
    }
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(workspaceId) || !uuidPattern.test(sourceId)) return response({ error: "Workspace ou fonte inválidos." }, 400);
    if (file.size < 1 || file.size > MAX_FILE_BYTES || file.name.length < 1 || file.name.length > 255) {
      return response({ error: "O CSV deve ter entre 1 byte e 5 MiB." }, 413);
    }
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") return response({ error: "O ficheiro tem de ser CSV." }, 415);
    let rawMapping: Record<string, unknown>;
    try { rawMapping = JSON.parse(mappingValue) as Record<string, unknown>; }
    catch { return response({ error: "Mapeamento inválido." }, 400); }
    if (!rawMapping || typeof rawMapping !== "object" || Array.isArray(rawMapping) || Object.keys(rawMapping).some(key => !fields.includes(key as ImportField))) {
      return response({ error: "Mapeamento inválido." }, 400);
    }
    const mapping: Record<string, number> = {};
    for (const [field, rawIndex] of Object.entries(rawMapping)) {
      if (field === "person_or_item" || rawIndex === null || rawIndex === undefined || rawIndex === "") continue;
      const column = Number(rawIndex);
      if (!Number.isInteger(column) || column < 0 || column >= MAX_COLUMNS) return response({ error: "Índice de coluna inválido." }, 400);
      mapping[field] = column;
    }
    const indexes = Object.entries(mapping);
    const usedIndexes = new Set<number>();
    for (const [, value] of indexes) {
      if (usedIndexes.has(value)) return response({ error: "Cada campo deve apontar para uma coluna distinta e válida." }, 400);
      usedIndexes.add(value);
    }
    const amountFields = ["gross_amount", "commission_amount", "tips_amount", "bonuses_amount", "adjustment_amount", "net_payout"];
    if (!amountFields.some(field => Number.isInteger(mapping[field])) || !Number.isInteger(mapping.currency)) {
      return response({ error: "Mapeie pelo menos um campo de valor e a moeda." }, 400);
    }

    const { data: manage, error: manageError } = await user.rpc("fkt_fleet_can", { _workspace_id: workspaceId, _capability: "manage_fleet" });
    const { data: economics, error: economicsError } = await user.rpc("fkt_fleet_can", { _workspace_id: workspaceId, _capability: "view_economics" });
    if (manageError || economicsError) throw new Error("Capability check failed");
    if (manage !== true || economics !== true) return response({ error: "Sem permissões para gerir importações financeiras Fleet." }, 403);

    const { data: source, error: sourceError } = await user.from("fleet_sources")
      .select("id,provider,report_type,status").eq("id", sourceId).eq("workspace_id", workspaceId).maybeSingle();
    if (sourceError) throw new Error("Source lookup failed");
    if (!source || source.status !== "active" || !["uber_fleet_portal", "bolt_fleet_portal"].includes(source.provider)) {
      return response({ error: "Seleccione uma fonte Uber ou Bolt activa neste workspace." }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    let csvText: string;
    try { csvText = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { return response({ error: "O CSV não está codificado em UTF-8 válido." }, 415); }
    if (csvText.includes("\u0000")) return response({ error: "O CSV contém caracteres inválidos." }, 400);
    let parsed: ParsedCsv;
    try { parsed = parseCsv(csvText); }
    catch (error) {
      if (error instanceof Error && error.message === "CELL_TOO_LARGE") return response({ error: "Uma célula CSV excede o limite de 5.000 caracteres." }, 400);
      throw error;
    }
    if (parsed.headers.length < 2 || parsed.headers.length > MAX_COLUMNS || parsed.rows.length < 1 || parsed.rows.length > MAX_ROWS) {
      return response({ error: "O CSV tem de conter cabeçalhos e entre 1 e 5.000 linhas, com até 100 colunas." }, 400);
    }
    for (const [, value] of indexes) if (Number(value) >= parsed.headers.length) return response({ error: "O mapeamento referencia uma coluna inexistente." }, 400);
    const personalHeader = /(driver|motorista|condutor|person|user|nome|name|email|phone|telefone)/;
    for (const [, column] of indexes) {
      const header = parsed.headers[column].normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
      if (personalHeader.test(header)) return response({ error: "Não associe colunas de nomes, motoristas ou contactos a campos financeiros." }, 400);
    }
    const referenceOrDateMapped = ["external_reference", "transaction_date", "period_start", "period_end"].some(field => Number.isInteger(mapping[field]));
    if (!referenceOrDateMapped) return response({ error: "Mapeie uma referência externa ou uma data/período." }, 400);

    const malformed = new Set(parsed.malformedRows);
    const rowFingerprints = new Set<string>();
    const rowRecords = [];
    const currencies = new Set<string>();
    const invalidCurrencyRows: number[] = [];
    for (let index = 0; index < parsed.rows.length; index++) {
      const values = parsed.rows[index];
      const rowNumber = parsed.rowNumbers[index] ?? index + 2;
      const warnings: string[] = [];
      const mappedFields: Record<string, string> = {};
      for (const [field, column] of Object.entries(mapping)) {
        if (field === "person_or_item" || !Number.isInteger(column)) continue;
        mappedFields[field] = (values[Number(column)] ?? "").trim();
      }
      let rowStatus: "pending" | "rejected" = "pending";
      if (malformed.has(rowNumber) || values.length !== parsed.headers.length) {
        rowStatus = "rejected";
        warnings.push("Número de colunas diferente do cabeçalho.");
      }
      const currency = (mappedFields.currency ?? "").toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) {
        rowStatus = "rejected";
        invalidCurrencyRows.push(rowNumber);
        warnings.push("Moeda ausente ou inválida.");
      } else currencies.add(currency);
      const mappedAmounts = amountFields.filter(field => Object.hasOwn(mappedFields, field));
      if (!mappedAmounts.some(field => mappedFields[field].trim() !== "")) {
        rowStatus = "rejected";
        warnings.push("A linha não contém qualquer valor financeiro mapeado.");
      }
      for (const field of amountFields) {
        if (mappedFields[field] && !isValidAmount(mappedFields[field])) {
          rowStatus = "rejected";
          warnings.push("Valor numérico inválido no campo " + field + ".");
        }
      }
      for (const field of ["transaction_date", "period_start", "period_end"]) {
        if (mappedFields[field] && !isValidDate(mappedFields[field])) {
          rowStatus = "rejected";
          warnings.push("Data inválida no campo " + field + ".");
        }
      }
      const safeFields = { ...mappedFields };
      delete safeFields.person_or_item;
      const canonicalFields = Object.fromEntries(Object.entries(safeFields).sort(([left], [right]) => left.localeCompare(right)));
      const fingerprint = await sha256Text(JSON.stringify({ mapping_version: 1, mapped_fields: canonicalFields }));
      const duplicateInFile = rowFingerprints.has(fingerprint);
      rowFingerprints.add(fingerprint);
      if (duplicateInFile) warnings.push("Linha repetida no próprio ficheiro; será excluída da revisão.");
      rowRecords.push({
        source_row_number: rowNumber,
        source_record_key: safeFields.external_reference?.slice(0, 240) || null,
        row_fingerprint: fingerprint,
        source_payload: {
          mapped_fields: safeFields,
          mapped_headers: Object.fromEntries(Object.entries(mapping)
            .filter(([field, column]) => field !== "person_or_item" && Number.isInteger(column))
            .map(([field, column]) => [field, parsed.headers[Number(column)]])),
        },
        row_status: rowStatus,
        warnings,
      });
    }
    const validCurrencies = Array.from(currencies);
    if (validCurrencies.length > 1) {
      for (const row of rowRecords) {
        row.row_status = "rejected";
        row.warnings.push("O relatório contém mais do que uma moeda; a linha não pode avançar para revisão.");
      }
    }
    const declaredCurrency = validCurrencies.length === 1 && invalidCurrencyRows.length === 0 ? validCurrencies[0] : null;
    const fileHash = await sha256(bytes);
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: result, error: registerError } = await admin.rpc("fkt_fleet_register_import_batch", {
      _workspace_id: workspaceId,
      _source_id: sourceId,
      _actor_id: authData.user.id,
      _file_name: source.provider === "uber_fleet_portal" ? "relatorio-uber.csv" : "relatorio-bolt.csv",
      _file_sha256: fileHash,
      _file_size_bytes: bytes.byteLength,
      _provider_report_type: source.report_type,
      _declared_currency: declaredCurrency,
      _rows: rowRecords,
    });
    if (registerError) {
      if (registerError.code === "42501") return response({ error: "A fonte ou as permissões já não estão válidas." }, 403);
      if (registerError.code === "22023") return response({ error: "Os dados não passaram a validação do servidor. Confirme o mapeamento e a moeda suportada pela Tesouraria." }, 400);
      throw new Error("Import registration failed");
    }
    const outcome = result as { duplicate_file?: boolean; batch_id?: string; total_rows?: number; rejected_rows?: number; duplicate_rows?: number };
    if (outcome?.duplicate_file) return response({ error: "Este ficheiro já foi registado neste workspace.", duplicate_file: true }, 409);
    return response({
      batch_id: outcome.batch_id,
      total_rows: outcome.total_rows,
      rejected_rows: outcome.rejected_rows,
      duplicate_rows: outcome.duplicate_rows,
      file_sha256: fileHash,
      status: (outcome.rejected_rows ?? 0) > 0 ? "partially_rejected" : "ready_for_review",
    });
  } catch (error) {
    console.error("fleet_import_ingestion_failed", error instanceof Error ? error.message : "unknown");
    return response({ error: "Não foi possível validar e registar o relatório." }, 500);
  }
});
