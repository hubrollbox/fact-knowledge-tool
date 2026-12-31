import { FormEvent, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { inspectDb } from '../types';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { AlertTriangle, ClipboardList, Loader2, Plus, RefreshCw, ShieldCheck } from 'lucide-react';

// The Inspect schema is not yet fully represented in generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = inspectDb as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const statusLabels: Record<string,string> = {
  open: 'Aberta', contained: 'Contida', action_assigned: 'Acção atribuída',
  awaiting_verification: 'A aguardar verificação', reopened: 'Reaberta',
  closed: 'Encerrada', cancelled: 'Cancelada',
};
const actionStatusLabels: Record<string,string> = {
  planned: 'Planeada', in_progress: 'Em curso', completed: 'Concluída', cancelled: 'Cancelada',
};
const kindLabels: Record<string,string> = {
  audit_result: 'Resultado de auditoria', monitoring_record: 'Monitorização',
  cleaning_record: 'Higienização', receipt_item: 'Recepção', lot_event: 'Evento de lote',
};
const outcomeLabels: Record<string,string> = {
  effective: 'Eficaz', partially_effective: 'Parcialmente eficaz', ineffective: 'Ineficaz',
};

function NonconformityWorkspace() {
  const [searchParams] = useSearchParams();
  const { workspace, activeModules, isLoading: workspaceLoading } = useModuloActivo();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [establishmentId, setEstablishmentId] = useState(() => searchParams.get('establishmentId') ?? '');
  const [referenceCode, setReferenceCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [sourceKind, setSourceKind] = useState(() => searchParams.get('sourceKind') ?? 'audit_result');
  const [sourceRecordId, setSourceRecordId] = useState(() => searchParams.get('sourceRecordId') ?? '');
  const [evidenceId, setEvidenceId] = useState('');
  const [actionType, setActionType] = useState('corrective');
  const [actionTitle, setActionTitle] = useState('');
  const [actionDescription, setActionDescription] = useState('');
  const [responsibleId, setResponsibleId] = useState('');
  const [actionDueAt, setActionDueAt] = useState('');
  const [completionNote, setCompletionNote] = useState('');
  const [verificationOutcome, setVerificationOutcome] = useState('effective');
  const [verificationNote, setVerificationNote] = useState('');
  const [closureReason, setClosureReason] = useState('');

  const orgQuery = useQuery({
    queryKey: ['inspect-nc-org', workspace?.id],
    enabled: !!workspace && activeModules.includes('inspect'),
    queryFn: async () => {
      const { data, error } = await db.from('inspect_organisations').select('id,display_name')
        .eq('workspace_id', workspace!.id).maybeSingle();
      if (error) throw error;
      return data as Row | null;
    },
  });
  const org = orgQuery.data;
  const establishmentsQuery = useQuery({
    queryKey: ['inspect-nc-establishments', org?.id],
    enabled: !!org,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_establishments')
        .select('id,display_name,status').eq('inspect_organisation_id', org!.id)
        .eq('status','active').order('display_name');
      if (error) throw error;
      return data as Row[];
    },
  });
  const ncQuery = useQuery({
    queryKey: ['inspect-nonconformities', org?.id],
    enabled: !!org,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_nonconformities')
        .select('id,inspect_organisation_id,establishment_id,reference_code,title,description,severity_code,status,detected_at,due_at,closed_at,closure_reason,inspect_establishments(display_name)')
        .eq('inspect_organisation_id', org!.id).order('detected_at',{ascending:false});
      if (error) throw error;
      return data as Row[];
    },
  });
  const auditResultsQuery = useQuery({
    queryKey: ['inspect-nc-audit-results', org?.id],
    enabled: !!org,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_audit_results')
        .select('id,audit_id,inspect_organisation_id,result_status,observation,inspect_audits!inner(id,title,establishment_id)')
        .eq('inspect_organisation_id',org!.id).eq('result_status','non_compliant')
        .order('id',{ascending:false}).limit(200);
      if (error) throw error;
      return data as Row[];
    },
  });
  const monitoringQuery = useQuery({
    queryKey: ['inspect-nc-monitoring-options',org?.id,establishmentId],
    enabled: !!org && !!establishmentId && sourceKind==='monitoring_record',
    queryFn: async () => { const {data,error}=await db.from('inspect_monitoring_records').select('id,observed_at,result_status,observed_text,observed_value,unit_code').eq('inspect_organisation_id',org!.id).eq('establishment_id',establishmentId).order('observed_at',{ascending:false}).limit(100); if(error) throw error; return data as Row[]; },
  });
  const cleaningQuery = useQuery({
    queryKey: ['inspect-nc-cleaning-options',org?.id,establishmentId],
    enabled: !!org && !!establishmentId && sourceKind==='cleaning_record',
    queryFn: async () => { const {data,error}=await db.from('inspect_cleaning_records').select('id,performed_at,result_status,products_used,comment').eq('inspect_organisation_id',org!.id).eq('establishment_id',establishmentId).order('performed_at',{ascending:false}).limit(100); if(error) throw error; return data as Row[]; },
  });
  const receiptQuery = useQuery({
    queryKey: ['inspect-nc-receipt-options',org?.id,establishmentId],
    enabled: !!org && !!establishmentId && sourceKind==='receipt_item',
    queryFn: async () => { const {data,error}=await db.from('inspect_receipt_items').select('id,created_at,condition_status,temperature_value,temperature_unit,rejection_reason,notes').eq('inspect_organisation_id',org!.id).eq('establishment_id',establishmentId).order('created_at',{ascending:false}).limit(100); if(error) throw error; return data as Row[]; },
  });
  const lotEventQuery = useQuery({
    queryKey: ['inspect-nc-lot-event-options',org?.id,establishmentId],
    enabled: !!org && !!establishmentId && sourceKind==='lot_event',
    queryFn: async () => { const {data,error}=await db.from('inspect_lot_events').select('id,event_at,event_type,payload').eq('inspect_organisation_id',org!.id).eq('establishment_id',establishmentId).order('event_at',{ascending:false}).limit(100); if(error) throw error; return data as Row[]; },
  });
  const activeSourceQuery = sourceKind === 'audit_result' ? auditResultsQuery
    : sourceKind === 'monitoring_record' ? monitoringQuery
    : sourceKind === 'cleaning_record' ? cleaningQuery
    : sourceKind === 'receipt_item' ? receiptQuery
    : lotEventQuery;
  const sourceOptionsLoading = activeSourceQuery.isLoading || activeSourceQuery.isFetching;
  const sourceOptionsError = activeSourceQuery.isError;
  const retrySourceOptions = () => void activeSourceQuery.refetch();

  const selected = (ncQuery.data ?? []).find((item:Row) => item.id === selectedId) ?? null;
  const selectedEstablishment = selected?.establishment_id;
  const sourcesQuery = useQuery({
    queryKey: ['inspect-nc-sources',selectedId],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_nonconformity_sources')
        .select('id,source_kind,source_audit_id,source_audit_result_id,source_monitoring_record_id,source_cleaning_record_id,source_receipt_item_id,source_lot_event_id,link_note,created_at')
        .eq('nonconformity_id',selected!.id).order('created_at');
      if (error) throw error;
      return data as Row[];
    },
  });
  const actionsQuery = useQuery({
    queryKey: ['inspect-nc-actions',selectedId],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_nonconformity_actions')
        .select('id,action_type,title,description,responsible_user_id,due_at,status,completion_note,completed_at')
        .eq('nonconformity_id',selected!.id).order('created_at');
      if (error) throw error;
      return data as Row[];
    },
  });
  const verificationsQuery = useQuery({
    queryKey: ['inspect-nc-verifications',selectedId],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_nonconformity_verifications')
        .select('id,action_id,outcome,justification,verified_at,verified_by')
        .eq('nonconformity_id',selected!.id).order('verified_at',{ascending:false});
      if (error) throw error;
      return data as Row[];
    },
  });
  const membershipsQuery = useQuery({
    queryKey: ['inspect-nc-memberships',org?.id,selectedEstablishment],
    enabled: !!org && !!selectedEstablishment,
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data, error } = await db.from('inspect_establishment_memberships')
        .select('user_id,role,status,valid_from,valid_until').eq('inspect_organisation_id',org!.id)
        .eq('establishment_id',selectedEstablishment).eq('status','active')
        .lte('valid_from',now).or('valid_until.is.null,valid_until.gt.' + now)
        .in('role',['manager','haccp_responsible','staff']);
      if (error) throw error;
      return data as Row[];
    },
  });
  const recordEvidenceQuery = useQuery({
    queryKey: ['inspect-nc-record-evidence-options',org?.id,selectedEstablishment],
    enabled: !!org && !!selectedEstablishment,
    queryFn: async () => {
      const {data,error}=await db.from('inspect_record_evidence').select('id,record_kind,monitoring_record_id,cleaning_record_id,receipt_id,receipt_item_id,uploaded_at').eq('inspect_organisation_id',org!.id).eq('establishment_id',selectedEstablishment).order('uploaded_at',{ascending:false}).limit(100);
      if(error) throw error; return data as Row[];
    },
  });
  const evidenceQuery = useQuery({
    queryKey: ['inspect-nc-evidence-options',org?.id,selectedEstablishment],
    enabled: !!org && !!selectedEstablishment,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_audit_evidence')
        .select('id,audit_id,uploaded_at').eq('inspect_organisation_id',org!.id)
        .eq('establishment_id',selectedEstablishment).order('uploaded_at',{ascending:false}).limit(100);
      if (error) throw error;
      return data as Row[];
    },
  });
  const evidenceOptionsQueries = [evidenceQuery, recordEvidenceQuery];
  const evidenceOptionsLoading = evidenceOptionsQueries.some((query) => query.isLoading || query.isFetching);
  const evidenceOptionsError = evidenceOptionsQueries.some((query) => query.isError);
  const retryEvidenceOptions = () => void Promise.all(evidenceOptionsQueries.map((query) => query.refetch()));

  const linkedEvidenceQuery = useQuery({
    queryKey: ['inspect-nc-linked-evidence',selectedId],
    enabled: !!selected,
    queryFn: async () => {
      const { data, error } = await db.from('inspect_nonconformity_evidence')
        .select('id,source_kind,audit_evidence_id,record_evidence_id,link_note,created_at')
        .eq('nonconformity_id',selected!.id).order('created_at');
      if (error) throw error;
      return data as Row[];
    },
  });

  const printReport = () => {
    if (!selected) return;
    const escapeHtml = (value: unknown) => {
      const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return String(value ?? '—').replace(/[&<>"']/g, (char) => entities[char] ?? char);
    };
    const date = (value: unknown) => value ? new Date(String(value)).toLocaleString('pt-PT') : '—';
    const reportWindow = window.open('', '_blank');
    if (!reportWindow) {
      toast({ title: 'Relatório bloqueado', description: 'Permite a abertura de janelas para imprimir o relatório.', variant: 'destructive' });
      return;
    }
    reportWindow.opener = null;
    const sourceRows = selectedSources.map((source: Row) => `<tr><td>${escapeHtml(kindLabels[source.source_kind] ?? source.source_kind)}</td><td>${escapeHtml(source.source_audit_result_id ?? source.source_monitoring_record_id ?? source.source_cleaning_record_id ?? source.source_receipt_item_id ?? source.source_lot_event_id)}</td><td>${escapeHtml(source.link_note)}</td><td>${escapeHtml(date(source.created_at))}</td></tr>`).join('');
    const actionRows = selectedActions.map((action: Row) => {
      const verifications = selectedVerifications.filter((item: Row) => item.action_id === action.id);
      const verificationText = verifications.length
        ? verifications.map((item: Row) => `${escapeHtml(outcomeLabels[item.outcome] ?? item.outcome)} · ${escapeHtml(date(item.verified_at))} · ${escapeHtml(item.verified_by)} · ${escapeHtml(item.justification)}`).join('<br>')
        : 'Sem verificação registada';
      return `<tr><td>${escapeHtml(action.title)}<br>${escapeHtml(action.description)}</td><td>${escapeHtml(actionStatusLabels[action.status] ?? action.status)}<br>Responsável: ${escapeHtml(action.responsible_user_id)}<br>Prazo: ${escapeHtml(date(action.due_at))}</td><td>${escapeHtml(action.completion_note)}<br>Concluída em: ${escapeHtml(date(action.completed_at))}</td><td>${verificationText}</td></tr>`;
    }).join('');
    const evidenceRows = linkedEvidenceQuery.data?.map((item: Row) => `<tr><td>${escapeHtml(item.source_kind === 'audit_evidence' ? 'Evidência de auditoria' : 'Evidência operacional')}</td><td>${escapeHtml(item.audit_evidence_id ?? item.record_evidence_id)}</td><td>${escapeHtml(item.link_note)}</td><td>${escapeHtml(date(item.created_at))}</td></tr>`).join('') ?? '';
    reportWindow.document.write(`<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>Relatório NC ${escapeHtml(selected.reference_code)}</title><style>
      body{font:12px Arial,sans-serif;color:#17212b;margin:32px;line-height:1.45}h1{font-size:20px;margin-bottom:4px}h2{font-size:14px;margin:24px 0 8px;border-bottom:1px solid #9aa5af;padding-bottom:5px}p{white-space:pre-wrap}table{width:100%;border-collapse:collapse;margin:8px 0 16px;table-layout:fixed}th,td{border:1px solid #cbd2d9;padding:7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#edf1f4}.meta{color:#46525e}.notice{font-size:10px;color:#46525e;margin-top:28px}@media print{body{margin:15mm}button{display:none}}
      </style></head><body>
      <h1>FKT Inspect · Relatório de acompanhamento de não conformidade</h1>
      <p class="meta">Gerado em ${escapeHtml(date(new Date().toISOString()))} · Documento de acompanhamento do estado consultado; não substitui nem altera relatórios de auditoria ou os respectivos snapshots.</p>
      <h2>Identificação</h2><table><tbody>
      <tr><th>Referência</th><td>${escapeHtml(selected.reference_code)}</td><th>Estado</th><td>${escapeHtml(statusLabels[selected.status] ?? selected.status)}</td></tr>
      <tr><th>Título</th><td colspan="3">${escapeHtml(selected.title)}</td></tr>
      <tr><th>Estabelecimento</th><td>${escapeHtml(selected.inspect_establishments?.display_name)}</td><th>Classificação</th><td>${escapeHtml(selected.severity_code)}</td></tr>
      <tr><th>Detectada em</th><td>${escapeHtml(date(selected.detected_at))}</td><th>Prazo</th><td>${escapeHtml(date(selected.due_at))}</td></tr>
      <tr><th>Descrição factual</th><td colspan="3">${escapeHtml(selected.description)}</td></tr>
      <tr><th>Encerrada em</th><td>${escapeHtml(date(selected.closed_at))}</td><th>Justificação</th><td>${escapeHtml(selected.closure_reason)}</td></tr>
      </tbody></table>
      <h2>Origem do desvio</h2><table><thead><tr><th>Tipo</th><th>Identificador do registo original</th><th>Nota de ligação</th><th>Ligada em</th></tr></thead><tbody>${sourceRows || '<tr><td colspan="4">Sem origem ligada.</td></tr>'}</tbody></table>
      <h2>Acções, respostas e verificação de eficácia</h2><table><thead><tr><th>Acção</th><th>Estado e responsabilidade</th><th>Resposta / execução</th><th>Verificação independente</th></tr></thead><tbody>${actionRows || '<tr><td colspan="4">Sem acções registadas.</td></tr>'}</tbody></table>
      <h2>Evidências associadas</h2><table><thead><tr><th>Tipo</th><th>Identificador</th><th>Nota</th><th>Associada em</th></tr></thead><tbody>${evidenceRows || '<tr><td colspan="4">Sem evidências ligadas.</td></tr>'}</tbody></table>
      <p class="notice">Os identificadores apresentados permitem rastrear os registos no FKT Inspect. Este relatório reflecte os dados acessíveis ao utilizador no momento da emissão e não constitui um artefacto imutável nem um relatório de auditoria.</p>
      </body></html>`);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();
  };

  const relatedQueries = [sourcesQuery, actionsQuery, verificationsQuery, linkedEvidenceQuery];
  const relatedQueriesLoading = relatedQueries.some((query) => query.isLoading || query.isFetching);
  const relatedQueriesError = relatedQueries.some((query) => query.isError);
  const retryRelatedQueries = async () => {
    await Promise.all(relatedQueries.map((query) => query.refetch()));
  };

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({queryKey:['inspect-nonconformities',org?.id]}),
      queryClient.invalidateQueries({queryKey:['inspect-nc-sources',selectedId]}),
      queryClient.invalidateQueries({queryKey:['inspect-nc-actions',selectedId]}),
      queryClient.invalidateQueries({queryKey:['inspect-nc-verifications',selectedId]}),
      queryClient.invalidateQueries({queryKey:['inspect-nc-linked-evidence',selectedId]}),
    ]);
  };
  const run = async (action:()=>Promise<void>, success='Alteração guardada') => {
    setBusy(true);
    try { await action(); await refresh(); toast({title:success}); }
    catch (error) { toast({title:'Não foi possível concluir',description:error instanceof Error ? error.message : 'Erro inesperado',variant:'destructive'}); }
    finally { setBusy(false); }
  };
  const createNc = (event:FormEvent) => {
    event.preventDefault();
    void run(async()=>{
      if (!org || !establishmentId) throw new Error('Selecciona um estabelecimento.');
      if (!sourceRecordId) throw new Error('Selecciona um registo de origem válido para este estabelecimento.');

      const {data,error}=await db.rpc('inspect_create_nonconformity_from_source',{
        _inspect_organisation_id:org.id,
        _establishment_id:establishmentId,
        _reference_code:referenceCode.trim(),
        _title:title.trim(),
        _description:description.trim(),
        _severity_code:severity.trim()||null,
        _due_at:dueAt?new Date(dueAt).toISOString():null,
        _source_kind:sourceKind,
        _source_record_id:sourceRecordId,
        _link_note:null,
      });
      if(error) throw error;
      if(typeof data!=='string' || !data) throw new Error('A operação foi concluída sem devolver o identificador da não conformidade.');

      setSelectedId(data);
      setReferenceCode('');setTitle('');setDescription('');setSeverity('');setDueAt('');setSourceRecordId('');
    },'Não conformidade criada e ligada ao registo de origem');
  };
  const linkEvidence = () => void run(async()=>{
    if(!selected || !org || !evidenceId) throw new Error('Selecciona uma evidência.');
    const [evidenceKind,id]=evidenceId.split(':');
    const {error}=await db.from('inspect_nonconformity_evidence').insert({
      inspect_organisation_id:org.id,establishment_id:selected.establishment_id,
      nonconformity_id:selected.id,
      source_kind:evidenceKind==='audit'?'audit_evidence':'operational_evidence',
      audit_evidence_id:evidenceKind==='audit'?id:null,
      record_evidence_id:evidenceKind==='operational'?id:null,
    });
    if(error) throw error;
    setEvidenceId('');
  },'Evidência ligada');
  const createAction = (event:FormEvent) => {
    event.preventDefault();
    void run(async()=>{
      if(!selected || !org || !responsibleId) throw new Error('Selecciona o responsável.');
      const {error}=await db.from('inspect_nonconformity_actions').insert({
        inspect_organisation_id:org.id,establishment_id:selected.establishment_id,
        nonconformity_id:selected.id,action_type:actionType,title:actionTitle.trim(),
        description:actionDescription.trim(),responsible_user_id:responsibleId,
        due_at:actionDueAt?new Date(actionDueAt).toISOString():null,
      });
      if(error) throw error;
      setActionTitle('');setActionDescription('');setResponsibleId('');setActionDueAt('');
    },'Acção atribuída');
  };
  const completeAction = (action:Row) => void run(async()=>{
    const {error}=await db.from('inspect_nonconformity_actions').update({
      status:'completed',completion_note:completionNote.trim(),
    }).eq('id',action.id).eq('inspect_organisation_id',org!.id)
      .eq('establishment_id',selected!.establishment_id).eq('nonconformity_id',selected!.id);
    if(error) throw error;
    setCompletionNote('');
  },'Execução registada; falta verificar a eficácia');
  const verifyAction = (action:Row) => void run(async()=>{
    if(!verificationNote.trim()) throw new Error('A justificação da verificação é obrigatória.');
    const {error}=await db.rpc('inspect_verify_nonconformity_action',{
      _action_id:action.id,_outcome:verificationOutcome,_justification:verificationNote.trim(),
    });
    if(error) throw error;
    setVerificationNote('');
  },'Verificação de eficácia registada');
  const closeNc = () => void run(async()=>{
    if(!selected || !closureReason.trim()) throw new Error('A justificação de encerramento é obrigatória.');
    const {error}=await db.rpc('inspect_close_nonconformity',{
      _nonconformity_id:selected.id,_closure_reason:closureReason.trim(),
    });
    if(error) throw error;
    setClosureReason('');
  },'Não conformidade encerrada');
  const selectedSources = sourcesQuery.data ?? [];
  const primarySource = selectedSources[0] ?? null;
  const matchingAuditEvidence = (evidenceQuery.data??[]).filter((e:Row)=>primarySource?.source_kind==='audit_result' && e.audit_id===primarySource.source_audit_id);
  const matchingOperationalEvidence = (recordEvidenceQuery.data??[]).filter((e:Row)=>{
    if(primarySource?.source_kind==='monitoring_record') return e.monitoring_record_id===primarySource.source_monitoring_record_id;
    if(primarySource?.source_kind==='cleaning_record') return e.cleaning_record_id===primarySource.source_cleaning_record_id;
    if(primarySource?.source_kind==='receipt_item') return e.receipt_item_id===primarySource.source_receipt_item_id;
    return false;
  });
  const selectedActions = actionsQuery.data ?? [];
  const selectedVerifications = verificationsQuery.data ?? [];
  const allLoading = workspaceLoading || orgQuery.isLoading;
  const sourceOptions = useMemo(()=>{
    if(sourceKind==='audit_result') return (auditResultsQuery.data??[]).filter((row:Row)=>!establishmentId||row.inspect_audits?.establishment_id===establishmentId).map((r:Row)=>({id:r.id,label:(r.inspect_audits?.title??'Auditoria')+' · '+String(r.observation??'Sem observação').slice(0,80)}));
    if(sourceKind==='monitoring_record') return (monitoringQuery.data??[]).map((r:Row)=>({id:r.id,label:new Date(r.observed_at).toLocaleString('pt-PT')+' · '+(r.result_status??'')+' · '+(r.observed_text??[r.observed_value,r.unit_code].filter(Boolean).join(' '))}));
    if(sourceKind==='cleaning_record') return (cleaningQuery.data??[]).map((r:Row)=>({id:r.id,label:new Date(r.performed_at).toLocaleString('pt-PT')+' · '+(r.result_status??'')+' · '+(r.products_used??r.comment??'Registo de higienização')}));
    if(sourceKind==='receipt_item') return (receiptQuery.data??[]).map((r:Row)=>({id:r.id,label:new Date(r.created_at).toLocaleString('pt-PT')+' · '+(r.condition_status??'')+' · '+(r.rejection_reason??r.notes??'Artigo recebido')}));
    return (lotEventQuery.data??[]).map((r:Row)=>({id:r.id,label:new Date(r.event_at).toLocaleString('pt-PT')+' · '+r.event_type}));
  },[sourceKind,establishmentId,auditResultsQuery.data,monitoringQuery.data,cleaningQuery.data,receiptQuery.data,lotEventQuery.data]);

  if(allLoading) return <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if(!workspace || !activeModules.includes('inspect')) return <div className="p-8">O FKT Inspect tem de estar activo neste workspace.</div>;
  if(!org) return <div className="p-8">Configura primeiro a organização Inspect na <Link className="underline" to="/inspect">carteira</Link>.</div>;
  if(orgQuery.isError || ncQuery.isError || establishmentsQuery.isError) return <div className="p-8 text-destructive">Não foi possível carregar as não conformidades. Confirma as permissões e o estado das migrações.</div>;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Não conformidades" description="Um único fluxo para desvios operacionais e resultados de auditoria." breadcrumbs={[{label:'FKT Inspect',href:'/inspect'},{label:'Não conformidades'}]} />
        <div className="flex gap-2"><Button asChild variant="outline"><Link to="/inspect/auditorias">Auditorias</Link></Button><Button variant="outline" onClick={()=>void refresh()} disabled={busy}><RefreshCw className="mr-2 h-4 w-4" />Actualizar</Button>{selected && <Button variant="outline" onClick={printReport} disabled={busy || relatedQueriesLoading || relatedQueriesError}>Imprimir relatório</Button>}</div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Registos ({ncQuery.data?.length??0})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="divide-y">
              {(ncQuery.data??[]).map((nc:Row)=><button key={nc.id} type="button" onClick={()=>setSelectedId(nc.id)} className={`w-full rounded-md px-3 py-3 text-left hover:bg-muted/60 ${selectedId===nc.id?'bg-muted':''}`}>
                <div className="flex items-center justify-between gap-2"><span className="font-medium">{nc.reference_code} · {nc.title}</span><Badge variant={nc.status==='closed'?'secondary':'outline'}>{statusLabels[nc.status]??nc.status}</Badge></div>
                <p className="mt-1 text-xs text-muted-foreground">{nc.inspect_establishments?.display_name??'Estabelecimento'} · {new Date(nc.detected_at).toLocaleDateString('pt-PT')}</p>
              </button>)}
              {ncQuery.data?.length===0 && <p className="py-4 text-sm text-muted-foreground">Ainda não existem não conformidades.</p>}
            </div>
            <div className="border-t pt-4">
              <h3 className="mb-3 font-semibold">Criar a partir de registo operacional ou auditoria</h3>
              <form onSubmit={createNc} className="space-y-3">
                <div className="space-y-1"><Label>Estabelecimento</Label><Select value={establishmentId} onValueChange={v=>{setEstablishmentId(v);setSourceRecordId('');}}><SelectTrigger><SelectValue placeholder="Seleccionar estabelecimento" /></SelectTrigger><SelectContent>{(establishmentsQuery.data??[]).map((e:Row)=><SelectItem key={e.id} value={e.id}>{e.display_name}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-1"><Label>Tipo de origem</Label><Select value={sourceKind} onValueChange={v=>{setSourceKind(v);setSourceRecordId('');}}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="audit_result">Resultado de auditoria</SelectItem><SelectItem value="monitoring_record">Monitorização</SelectItem><SelectItem value="cleaning_record">Higienização</SelectItem><SelectItem value="receipt_item">Recepção alimentar</SelectItem><SelectItem value="lot_event">Evento de lote</SelectItem></SelectContent></Select></div>
                {sourceOptionsError && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive p-3 text-sm text-destructive"><span>Não foi possível carregar os registos de origem. A lista não pode ser considerada vazia.</span><Button type="button" size="sm" variant="outline" onClick={retrySourceOptions} disabled={sourceOptionsLoading}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></div>}
                {sourceOptionsLoading && <p className="text-sm text-muted-foreground">A carregar registos de origem…</p>}
                <div className="space-y-1"><Label>Registo de origem</Label><Select value={sourceRecordId} onValueChange={setSourceRecordId} disabled={sourceOptionsLoading || sourceOptionsError || !establishmentId}><SelectTrigger><SelectValue placeholder="Seleccionar registo que documenta o desvio" /></SelectTrigger><SelectContent>{sourceOptions.map((r:{id:string;label:string})=><SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent></Select>{!sourceOptionsLoading && !sourceOptionsError && establishmentId && sourceOptions.length===0 && <p className="text-xs text-muted-foreground">Não existem registos elegíveis deste tipo para o estabelecimento.</p>}</div>
                <div className="grid gap-2 sm:grid-cols-2"><div className="space-y-1"><Label>Referência</Label><Input value={referenceCode} onChange={e=>setReferenceCode(e.target.value)} maxLength={80} required /></div><div className="space-y-1"><Label>Classificação interna</Label><Input value={severity} onChange={e=>setSeverity(e.target.value)} maxLength={50} placeholder="Opcional" /></div></div>
                <div className="space-y-1"><Label>Título</Label><Input value={title} onChange={e=>setTitle(e.target.value)} minLength={3} maxLength={240} required /></div>
                <div className="space-y-1"><Label>Descrição factual</Label><Textarea value={description} onChange={e=>setDescription(e.target.value)} minLength={3} maxLength={10000} required /></div>
                <div className="space-y-1"><Label>Prazo (opcional)</Label><Input type="date" value={dueAt} onChange={e=>setDueAt(e.target.value)} /></div>
                <Button type="submit" disabled={busy || sourceOptionsLoading || sourceOptionsError || !establishmentId || !sourceRecordId || referenceCode.trim().length<1 || title.trim().length<3 || description.trim().length<3}><Plus className="mr-2 h-4 w-4" />Criar não conformidade</Button>
              </form>
            </div>
          </CardContent>
        </Card>
        <div className="space-y-4">
          {!selected ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Selecciona uma não conformidade para consultar origem, evidências e acções.</CardContent></Card> : <>
            {relatedQueriesError && <Card role="alert" className="border-destructive">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <p className="text-sm text-destructive">Não foi possível carregar toda a informação de origem, evidências, acções ou verificações. O relatório fica indisponível até recuperar os dados.</p>
                <Button type="button" size="sm" variant="outline" onClick={() => void retryRelatedQueries()} disabled={relatedQueriesLoading}>
                  <RefreshCw className="mr-2 h-4 w-4" />Tentar novamente
                </Button>
              </CardContent>
            </Card>}
            <Card>
              <CardHeader><CardTitle>{selected.reference_code} · {selected.title}</CardTitle><p className="text-sm text-muted-foreground">{selected.inspect_establishments?.display_name} · {statusLabels[selected.status]??selected.status}</p></CardHeader>
              <CardContent className="space-y-3">
                <p className="whitespace-pre-wrap text-sm">{selected.description}</p>
                <div className="space-y-2"><h3 className="font-semibold">Origem tipada</h3>{selectedSources.map((source:Row)=><div key={source.id} className="rounded-md border p-3 text-sm">{kindLabels[source.source_kind]??source.source_kind} · {source.source_audit_result_id??source.source_monitoring_record_id??source.source_cleaning_record_id??source.source_receipt_item_id??source.source_lot_event_id}</div>)}{selectedSources.length===0&&<p className="text-sm text-muted-foreground">Sem origem ligada.</p>}</div>
                <div className="space-y-2"><h3 className="font-semibold">Evidência privada</h3>
                  {evidenceOptionsError && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive p-3 text-sm text-destructive"><span>Não foi possível carregar as evidências disponíveis.</span><Button type="button" size="sm" variant="outline" onClick={retryEvidenceOptions} disabled={evidenceOptionsLoading}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></div>}
                  {evidenceOptionsLoading && <p className="text-sm text-muted-foreground">A carregar evidências…</p>}
                  {(linkedEvidenceQuery.data??[]).map((e:Row)=><div key={e.id} className="rounded-md border p-2 text-sm">{e.source_kind==='audit_evidence'?'Evidência de auditoria':'Evidência operacional'} · {e.audit_evidence_id??e.record_evidence_id}</div>)}
                  <div className="flex flex-wrap gap-2"><Select value={evidenceId} onValueChange={setEvidenceId} disabled={evidenceOptionsLoading || evidenceOptionsError}><SelectTrigger className="min-w-[220px] flex-1"><SelectValue placeholder="Seleccionar evidência privada" /></SelectTrigger><SelectContent>{matchingAuditEvidence.map((e:Row)=><SelectItem key={'audit:'+e.id} value={'audit:'+e.id}>Auditoria · {new Date(e.uploaded_at).toLocaleString('pt-PT')}</SelectItem>)}{matchingOperationalEvidence.map((e:Row)=><SelectItem key={'operational:'+e.id} value={'operational:'+e.id}>Operacional · {new Date(e.uploaded_at).toLocaleString('pt-PT')}</SelectItem>)}</SelectContent></Select><Button type="button" variant="outline" onClick={linkEvidence} disabled={busy||evidenceOptionsLoading||evidenceOptionsError||!evidenceId}>Ligar evidência</Button></div>
                  {!evidenceOptionsLoading && !evidenceOptionsError && matchingAuditEvidence.length===0 && matchingOperationalEvidence.length===0 && <p className="text-xs text-muted-foreground">Não existem evidências elegíveis para a origem seleccionada.</p>}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5" /> Acções correctivas</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {selectedActions.map((action:Row)=><div key={action.id} className="space-y-2 rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{action.title}</p><p className="text-xs text-muted-foreground">{action.type??action.action_type} · responsável {action.responsible_user_id.slice(0,8)} · {action.due_at?new Date(action.due_at).toLocaleDateString('pt-PT'):'Sem prazo'}</p></div><Badge variant="outline">{actionStatusLabels[action.status]??action.status}</Badge></div>
                  <p className="text-sm">{action.description}</p>
                  {action.status!=='completed'&&action.status!=='cancelled'&&<div className="space-y-2"><Textarea value={completionNote} onChange={e=>setCompletionNote(e.target.value)} placeholder="Nota de execução (obrigatória para concluir)" /><Button type="button" size="sm" onClick={()=>completeAction(action)} disabled={busy||completionNote.trim().length<3}>Registar conclusão</Button></div>}
                  {action.status==='completed'&&<div className="space-y-2"><p className="text-xs text-muted-foreground">{action.completion_note}</p><div className="grid gap-2 sm:grid-cols-[1fr_1fr]"><Select value={verificationOutcome} onValueChange={setVerificationOutcome}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="effective">Eficaz</SelectItem><SelectItem value="partially_effective">Parcialmente eficaz</SelectItem><SelectItem value="ineffective">Ineficaz</SelectItem></SelectContent></Select><Textarea value={verificationNote} onChange={e=>setVerificationNote(e.target.value)} placeholder="Justificação da verificação independente" /></div><Button type="button" size="sm" variant="outline" onClick={()=>verifyAction(action)} disabled={busy||verificationNote.trim().length<3}>Registar verificação</Button></div>}
                  <div className="space-y-1">{selectedVerifications.filter((v:Row)=>v.action_id===action.id).map((v:Row)=><p key={v.id} className="text-xs text-muted-foreground">{new Date(v.verified_at).toLocaleString('pt-PT')} · {outcomeLabels[v.outcome]} · Verificado por: {v.verified_by} · {v.justification}</p>)}</div>
                </div>)}
                <form onSubmit={createAction} className="space-y-2 border-t pt-4">
                  <h3 className="font-semibold">Atribuir acção</h3>
                  {membershipsQuery.isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive p-3 text-sm text-destructive"><span>Não foi possível carregar os responsáveis autorizados.</span><Button type="button" size="sm" variant="outline" onClick={() => void membershipsQuery.refetch()} disabled={membershipsQuery.isFetching}><RefreshCw className="mr-2 h-4 w-4" />Tentar novamente</Button></div>}
                  {membershipsQuery.isLoading && <p className="text-sm text-muted-foreground">A carregar responsáveis…</p>}
                  <div className="grid gap-2 sm:grid-cols-2"><Select value={actionType} onValueChange={setActionType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="containment">Contenção</SelectItem><SelectItem value="cause_analysis">Análise de causa</SelectItem><SelectItem value="corrective">Correctiva</SelectItem><SelectItem value="preventive">Preventiva</SelectItem></SelectContent></Select><Select value={responsibleId} onValueChange={setResponsibleId} disabled={membershipsQuery.isLoading || membershipsQuery.isError}><SelectTrigger><SelectValue placeholder="Responsável" /></SelectTrigger><SelectContent>{(membershipsQuery.data??[]).map((m:Row)=><SelectItem key={m.user_id} value={m.user_id}>{m.role} · {m.user_id.slice(0,8)}</SelectItem>)}</SelectContent></Select></div>
                  <Input value={actionTitle} onChange={e=>setActionTitle(e.target.value)} placeholder="Título da acção" minLength={3} maxLength={240} required />
                  <Textarea value={actionDescription} onChange={e=>setActionDescription(e.target.value)} placeholder="Descrição da acção" minLength={3} maxLength={5000} required />
                  <Input type="date" value={actionDueAt} onChange={e=>setActionDueAt(e.target.value)} />
                  <Button type="submit" disabled={busy||membershipsQuery.isLoading||membershipsQuery.isError||!responsibleId||actionTitle.trim().length<3||actionDescription.trim().length<3}>Atribuir acção</Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Encerramento</CardTitle></CardHeader>
              <CardContent className="space-y-2"><p className="text-sm text-muted-foreground">O servidor só aceita o encerramento com origem tipada, evidência ligada e todas as acções aplicáveis concluídas e eficazes.</p><Textarea value={closureReason} onChange={e=>setClosureReason(e.target.value)} placeholder="Justificação de encerramento" /><Button type="button" onClick={closeNc} disabled={busy||selected.status==='closed'||closureReason.trim().length<3}><ShieldCheck className="mr-2 h-4 w-4" />Encerrar não conformidade</Button></CardContent>
            </Card>
          </>}
        </div>
      </div>
    </div>
  );
}

export default function InspectNonconformities() {
  const [searchParams] = useSearchParams();
  if (searchParams.get('campo') === '1') return <NonconformityWorkspace />;
  return <ProtectedRoute module="inspect"><AppLayout><NonconformityWorkspace /></AppLayout></ProtectedRoute>;
}
