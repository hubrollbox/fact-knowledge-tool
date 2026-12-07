import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { inspectDb } from '../types';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { useWorkspaceRole } from '@/hooks/useWorkspaceRole';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, ClipboardCheck, Loader2, Plus, RefreshCw, Paperclip, Download, FileText, History } from 'lucide-react';

const db = inspectDb as any;
type Row = Record<string, any>;
const statusLabel: Record<string,string> = {
  draft: 'Rascunho', in_progress: 'Em execução', in_review: 'Em revisão',
  changes_requested: 'Devolvida para alterações', approved: 'Aprovada',
  submitted: 'Submetida', closed: 'Fechada', cancelled: 'Cancelada',
};
const resultLabel: Record<string,string> = {
  compliant: 'Conforme', non_compliant: 'Não conforme',
  not_applicable: 'Não aplicável', not_verified: 'Não verificado',
};

function AuditWorkspace() {
  const { auditId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { workspace, moduloSlug, isLoading: workspaceLoading } = useModuloActivo();
  const { role, isLoading: roleLoading } = useWorkspaceRole();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [reportBusyId, setReportBusyId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [scope, setScope] = useState('');
  const [plannedAt, setPlannedAt] = useState('');
  const [templateVersionId, setTemplateVersionId] = useState('');
  const [establishmentId, setEstablishmentId] = useState('');
  const [clientRelationId, setClientRelationId] = useState('');
  const [operatorReason, setOperatorReason] = useState('Identificação do operador alimentar pendente de confirmação no início da auditoria.');
  const [assignmentUser, setAssignmentUser] = useState('');
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState<Record<string,{status:string;observation:string;justification:string}>>({});
  const [dirtyResults, setDirtyResults] = useState<Record<string,boolean>>({});
  const [resultSaveStates, setResultSaveStates] = useState<Record<string,'pending'|'saving'|'saved'|'error'>>({});
  const editingRef = useRef(editing);
  const savingResultsRef = useRef(new Set<string>());
  editingRef.current = editing;
  const [measurement, setMeasurement] = useState({resultId:'',name:'',value:'',unit:'',measuredAt:'',equipment:'',location:'',limit:'',reference:''});
  const [note, setNote] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [amendmentKind, setAmendmentKind] = useState<'result_correction'|'clarification'|'additional_evidence'>('result_correction');
  const [amendmentCriterionId, setAmendmentCriterionId] = useState('');
  const [amendmentEvidenceId, setAmendmentEvidenceId] = useState('');
  const [amendedStatus, setAmendedStatus] = useState('compliant');
  const [amendedObservation, setAmendedObservation] = useState('');
  const [amendedJustification, setAmendedJustification] = useState('');
  const [amendmentText, setAmendmentText] = useState('');
  const [amendmentItemReason, setAmendmentItemReason] = useState('');

  const orgQuery = useQuery({
    queryKey: ['inspect-audit-org-context', workspace?.id],
    enabled: !!workspace && moduloSlug === 'inspect',
    queryFn: async () => {
      const { data: org, error } = await db.from('inspect_organisations')
        .select('*').eq('workspace_id', workspace!.id).maybeSingle();
      if (error) throw error;
      return { workspaceId: workspace!.id, org, role };
    },
  });
  const org = orgQuery.data?.org as Row | null | undefined;
  const canManage = role === 'owner';
  const establishmentsQuery = useQuery({
    queryKey: ['inspect-audit-establishments',org?.id],
    enabled: !!org,
    queryFn: async () => { const {data,error}=await db.from('inspect_establishments').select('id,display_name,status').eq('inspect_organisation_id',org!.id).eq('status','active').order('display_name'); if(error) throw error; return data as Row[]; },
  });
  const relationsQuery = useQuery({
    queryKey: ['inspect-audit-client-relations',org?.id],
    enabled: !!org,
    queryFn: async () => { const {data,error}=await db.from('inspect_client_establishments').select('id,client_id,establishment_id,inspect_clients(display_name)').eq('inspect_organisation_id',org!.id).is('valid_until',null); if(error) throw error; return data as Row[]; },
  });
  const templatesQuery = useQuery({
    queryKey: ['inspect-audit-published-templates',org?.id],
    enabled: !!org && !auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audit_template_versions').select('id,template_id,version_number,inspect_organisation_id,inspect_audit_templates(name,code)').eq('inspect_organisation_id',org!.id).eq('status','published').order('version_number',{ascending:false}); if(error) throw error; return data as Row[]; },
  });
  const auditsQuery = useQuery({
    queryKey: ['inspect-audits',org?.id],
    enabled: !!org && !auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audits').select('id,title,status,planned_at,created_at,establishment_id,template_version_id,inspect_establishments(display_name)').eq('inspect_organisation_id',org!.id).order('created_at',{ascending:false}); if(error) throw error; return data as Row[]; },
  });
  const auditQuery = useQuery({
    queryKey: ['inspect-audit-detail',auditId],
    enabled: !!auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audits').select('*,inspect_establishments(display_name),inspect_audit_template_versions(version_number,template_id,inspect_audit_templates(name,code))').eq('id',auditId).single(); if(error) throw error; return data as Row; },
  });
  const audit = auditQuery.data as Row | undefined;
  const criteriaQuery = useQuery({
    queryKey: ['inspect-audit-criteria',audit?.template_version_id],
    enabled: !!audit,
    queryFn: async () => { const {data,error}=await db.from('inspect_audit_criteria').select('id,code,title,guidance,is_mandatory,response_type,reference_source,reference_locator,reference_version,section_id,inspect_audit_sections(title,sort_order)').eq('template_version_id',audit!.template_version_id).order('code'); if(error) throw error; return data as Row[]; },
  });
  const resultsQuery = useQuery({
    queryKey: ['inspect-audit-results',auditId],
    enabled: !!auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audit_results').select('*').eq('audit_id',auditId); if(error) throw error; return data as Row[]; },
  });
  const assignmentsQuery = useQuery({
    queryKey: ['inspect-audit-assignments',auditId],
    enabled: !!auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audit_assignments').select('*').eq('audit_id',auditId); if(error) throw error; return data as Row[]; },
  });
  const membersQuery = useQuery({
    queryKey: ['inspect-audit-members',workspace?.id],
    enabled: !!workspace?.id && !!auditId && canManage,
    queryFn: async () => {
      const {data,error}=await db.from('workspace_members').select('user_id,role').eq('workspace_id',workspace!.id);
      if(error) throw error;
      const owner = workspace?.user_id ? [{user_id:workspace.user_id,role:'owner'}] : [];
      return [...owner,...(data??[]).filter((m:Row)=>m.user_id!==workspace?.user_id)] as Row[];
    },
  });
  const measurementsQuery = useQuery({
    queryKey: ['inspect-audit-measurements',auditId],
    enabled: !!auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audit_measurements').select('*').eq('audit_id',auditId).order('measured_at',{ascending:false}); if(error) throw error; return data as Row[]; },
  });
  const evidenceQuery = useQuery({
    queryKey: ['inspect-audit-evidence',auditId],
    enabled: !!auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audit_evidence').select('id,evidence_kind,storage_path,original_name,mime_type,size_bytes,uploaded_by,uploaded_at').eq('audit_id',auditId).order('uploaded_at',{ascending:false}); if(error) throw error; return data as Row[]; },
  });
  const notesQuery = useQuery({
    queryKey: ['inspect-audit-notes',auditId],
    enabled: !!auditId,
    queryFn: async () => { const {data,error}=await db.from('inspect_audit_internal_notes').select('*').eq('audit_id',auditId).order('created_at',{ascending:false}); if(error) throw error; return data as Row[]; },
  });
  const submissionChainQuery = useQuery({
    queryKey: ['inspect-audit-submission-chain',auditId],
    enabled: !!auditId && canManage && !!audit && ['submitted','closed'].includes(audit.status),
    queryFn: async () => {
      const {data,error}=await db.rpc('inspect_get_audit_submission_chain_metadata',{_audit_id:auditId});
      if(error) throw error;
      return (data??[]) as Row[];
    },
  });

  const reportsQuery = useQuery({
    queryKey: ['inspect-audit-reports',auditId],
    enabled: !!auditId && canManage,
    queryFn: async () => {
      const {data,error}=await db.from('inspect_reports')
        .select('id,submission_id,generator_version,file_sha256,size_bytes,generated_at,generated_by')
        .eq('audit_id',auditId).order('generated_at',{ascending:false});
      if(error) throw error;
      return (data??[]) as Row[];
    },
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({queryKey:['inspect-audits',org?.id]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-detail',auditId]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-criteria',audit?.template_version_id]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-results',auditId]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-assignments',auditId]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-measurements',auditId]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-notes',auditId]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-evidence',auditId]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-submission-chain',auditId]}),
      queryClient.invalidateQueries({queryKey:['inspect-audit-reports',auditId]}),
    ]);
  };
  const run = async (action:()=>Promise<void>, success='Registo guardado') => {
    setBusy(true);
    try { await action(); await refresh(); toast({title:success}); }
    catch(error) { toast({title:'Não foi possível concluir',description:error instanceof Error?error.message:'Erro inesperado',variant:'destructive'}); }
    finally { setBusy(false); }
  };

  const createAudit = (event:FormEvent) => {
    event.preventDefault();
    if(!org || !establishmentId || !templateVersionId || !user?.id) { toast({title:'Dados em falta',description:'Confirma a sessão, o estabelecimento e o modelo publicado.',variant:'destructive'}); return; }
    void run(async()=>{
      const relation = clientRelationId ? (relationsQuery.data??[]).find((r:Row)=>r.id===clientRelationId) : null;
      const {data,error}=await db.from('inspect_audits').insert({
        inspect_organisation_id:org.id,establishment_id:establishmentId,
        contract_client_id:relation?.client_id??null,client_establishment_id:relation?.id??null,
        template_version_id:templateVersionId,title:title.trim(),scope_description:scope.trim()||null,
        planned_at:plannedAt?new Date(plannedAt).toISOString():null,
        operator_identity_pending_reason:operatorReason.trim(),
      }).select('id').single();
      if(error) throw error;
      const {error:assignError}=await db.rpc('inspect_assign_audit_role',{
        _audit_id:data.id,_user_id:user?.id,_assignment_role:'auditor',
        _valid_from:new Date().toISOString(),_valid_until:null,_reason:null,
      });
      if(assignError) throw new Error('A auditoria foi criada, mas a atribuição automática falhou: '+assignError.message);
      navigate('/inspect/auditorias/'+data.id);
    },'Auditoria criada');
  };
  const persistResult = useCallback(async (criterion:Row) => {
    const value=editingRef.current[criterion.id];
    if(!value || savingResultsRef.current.has(criterion.id)) return;
    savingResultsRef.current.add(criterion.id);
    setResultSaveStates(prev=>({...prev,[criterion.id]:'saving'}));
    const payload={result_status:value.status,observation:value.observation.trim()||null,justification:value.justification.trim()||null};
    try {
      const {data:existing,error:lookupError}=await db.from('inspect_audit_results')
        .select('id').eq('audit_id',audit!.id).eq('criterion_id',criterion.id).maybeSingle();
      if(lookupError)throw lookupError;
      if(existing){const {error}=await db.from('inspect_audit_results').update(payload).eq('id',existing.id).eq('audit_id',audit!.id);if(error)throw error;}
      else {const {error}=await db.from('inspect_audit_results').insert({...payload,inspect_organisation_id:audit!.inspect_organisation_id,audit_id:audit!.id,template_version_id:audit!.template_version_id,criterion_id:criterion.id});if(error)throw error;}
      await queryClient.invalidateQueries({queryKey:['inspect-audit-results',auditId]});
      const latest=editingRef.current[criterion.id];
      if(JSON.stringify(latest)===JSON.stringify(value)) {
        setDirtyResults(prev=>{const next={...prev};delete next[criterion.id];return next;});
        setResultSaveStates(prev=>({...prev,[criterion.id]:'saved'}));
      } else {
        setDirtyResults(prev=>({...prev,[criterion.id]:true}));
        setResultSaveStates(prev=>({...prev,[criterion.id]:'pending'}));
      }
    } catch(error) {
      setResultSaveStates(prev=>({...prev,[criterion.id]:'error'}));
      toast({title:'Não foi possível guardar o resultado',description:error instanceof Error?error.message:'Erro inesperado',variant:'destructive'});
    } finally {
      savingResultsRef.current.delete(criterion.id);
      const latest=editingRef.current[criterion.id];
      if(latest && JSON.stringify(latest)!==JSON.stringify(value)) {
        // A second edit arrived while the previous request was in flight.
        // Re-trigger the debounce after releasing the per-criterion lock.
        setDirtyResults(prev=>({...prev,[criterion.id]:true}));
      }
    }
  },[queryClient,auditId,audit?.id,audit?.inspect_organisation_id,audit?.template_version_id]);
  useEffect(() => {
    const ids=Object.keys(dirtyResults);
    if(ids.length===0 || !audit) return;
    const timer=window.setTimeout(()=>{
      ids.forEach(id=>{const criterion=(criteriaQuery.data??[]).find((item:Row)=>item.id===id);if(criterion) void persistResult(criterion);});
    },700);
    return ()=>window.clearTimeout(timer);
  },[dirtyResults,editing,criteriaQuery.data,audit?.id,persistResult]);
  const transition = (target:string) => void run(async()=>{
    const {error}=await db.rpc('inspect_transition_audit',{_audit_id:auditId,_target_status:target,_reason:reason.trim()||null});
    if(error)throw error;
    setReason('');
  },'Estado da auditoria actualizado');
  const submitAudit = () => void run(async()=>{
    const {error}=await db.rpc('inspect_submit_audit',{_audit_id:auditId});
    if(error)throw error;
  },'Snapshot imutável emitido');
  const assign = (role:'auditor'|'reviewer'|'observer') => void run(async()=>{
    if(!assignmentUser) throw new Error('Selecciona um membro da equipa.');
    const {error}=await db.rpc('inspect_assign_audit_role',{_audit_id:auditId,_user_id:assignmentUser,_assignment_role:role,_valid_from:new Date().toISOString(),_valid_until:null,_reason:null});
    if(error)throw error;
    setAssignmentUser('');
  },'Atribuição registada');
  const openAuditReport = async (submissionId:string) => {
    setReportBusyId(submissionId);
    try {
      const {data:report,error}=await supabase.functions.invoke('generate-inspect-audit-report',{
        body:{submission_id:submissionId},
      });
      if(error) throw error;
      if(!report?.report_id) throw new Error('O serviço não confirmou a emissão do relatório.');

      // The PDF is streamed through an authenticated endpoint. No reusable
      // Storage bearer URL is exposed to the browser.
      const {data:{session},error:sessionError}=await supabase.auth.getSession();
      if(sessionError) throw sessionError;
      if(!session?.access_token) throw new Error('A sessão expirou. Inicie sessão novamente.');
      const supabaseUrl=import.meta.env.VITE_SUPABASE_URL;
      const publishableKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
      const downloadResponse=await fetch(`${supabaseUrl}/functions/v1/download-inspect-audit-report`,{
        method:'POST',
        headers:{
          'Authorization':`Bearer ${session.access_token}`,
          'apikey':publishableKey,
          'Content-Type':'application/json',
        },
        body:JSON.stringify({submission_id:submissionId}),
      });
      if(!downloadResponse.ok) {
        const failure=await downloadResponse.json().catch(()=>null);
        throw new Error(failure?.error || 'Não foi possível descarregar o relatório.');
      }
      const pdf=await downloadResponse.blob();
      const objectUrl=URL.createObjectURL(pdf);
      const link=document.createElement('a');
      link.href=objectUrl;
      link.download=`FKT-Inspect-auditoria-${report.submission_number}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectUrl),60_000);

      await queryClient.invalidateQueries({queryKey:['inspect-audit-reports',auditId]});
      toast({title:report.reused?'Relatório descarregado':'Relatório PDF emitido',description:'A autorização foi validada no momento da descarga.'});
    } catch(error) {
      toast({title:'Não foi possível gerar o relatório',description:error instanceof Error?error.message:'Erro inesperado',variant:'destructive'});
    } finally {
      setReportBusyId(null);
    }
  };

  const submitAmendment = (event:FormEvent) => {
    event.preventDefault();
    void run(async()=>{
      const chain=submissionChainQuery.data??[];
      const latest=chain[chain.length-1];
      if(!latest?.submission_id) throw new Error('Não existe uma submissão anterior consultável. Actualiza a cadeia.');
      if(amendmentReason.trim().length<3) throw new Error('O motivo global deve ter pelo menos 3 caracteres.');
      if(amendmentItemReason.trim().length<3) throw new Error('Cada item exige um motivo com pelo menos 3 caracteres.');
      let item:Row;
      if(amendmentKind==='result_correction') {
        if(!amendmentCriterionId) throw new Error('Selecciona o critério a corrigir.');
        if(['not_applicable','not_verified'].includes(amendedStatus)&&amendedJustification.trim().length<3) throw new Error('Este estado exige justificação.');
        item={
          item_kind:'result_correction',
          criterion_id:amendmentCriterionId,
          amended_value:{
            status:amendedStatus,
            observation:amendedObservation.trim()||null,
            justification:amendedJustification.trim()||null,
          },
          reason:amendmentItemReason.trim(),
        };
      } else if(amendmentKind==='clarification') {
        if(amendmentText.trim().length<3) throw new Error('O esclarecimento deve ter pelo menos 3 caracteres.');
        item={
          item_kind:'clarification',
          ...(amendmentCriterionId?{criterion_id:amendmentCriterionId}:{}),
          amended_value:{text:amendmentText.trim()},
          reason:amendmentItemReason.trim(),
        };
      } else {
        if(!amendmentEvidenceId) throw new Error('Selecciona uma evidência já associada à auditoria.');
        item={
          item_kind:'additional_evidence',
          evidence_id:amendmentEvidenceId,
          amended_value:{},
          reason:amendmentItemReason.trim(),
        };
      }
      const {error}=await db.rpc('inspect_amend_audit_submission',{
        _audit_id:auditId,
        _expected_previous_submission_id:latest.submission_id,
        _reason:amendmentReason.trim(),
        _items:[item],
      });
      if(error) throw error;
      setAmendmentReason('');
      setAmendmentItemReason('');
      setAmendmentText('');
      setAmendedObservation('');
      setAmendedJustification('');
      setAmendmentEvidenceId('');
      setAmendmentCriterionId('');
    },'Adenda imutável emitida');
  };
  const addMeasurement = (event:FormEvent) => { event.preventDefault(); void run(async()=>{
    const result=(resultsQuery.data??[]).find((r:Row)=>r.id===measurement.resultId);
    if(!result)throw new Error('Selecciona um resultado da auditoria.');
    const {error}=await db.from('inspect_audit_measurements').insert({
      inspect_organisation_id:audit!.inspect_organisation_id,audit_id:audit!.id,audit_result_id:result.id,
      parameter_name:measurement.name.trim(),numeric_value:Number(measurement.value),unit_code:measurement.unit.trim(),
      measured_at:new Date(measurement.measuredAt).toISOString(),equipment_label:measurement.equipment.trim()||null,
      location_label:measurement.location.trim()||null,applicable_limit:measurement.limit.trim()||null,
      rule_reference:measurement.reference.trim()||null,
    });
    if(error)throw error;
    setMeasurement({resultId:'',name:'',value:'',unit:'',measuredAt:'',equipment:'',location:'',limit:'',reference:''});
  },'Medição registada'); };
  const uploadEvidence = (event:FormEvent) => { event.preventDefault(); void run(async()=>{
    const file=evidenceFile;
    if(!file || !audit || !user?.id) throw new Error('Selecciona um ficheiro e confirma a sessão.');
    const allowed=['application/pdf','image/jpeg','image/png'];
    if(!allowed.includes(file.type)) throw new Error('Formato não permitido. Usa PDF, JPEG ou PNG.');
    if(file.size<1 || file.size>10*1024*1024) throw new Error('O ficheiro deve ter até 10 MB.');
    const form=new FormData();
    form.append('record_kind','audit');
    form.append('record_id',audit.id);
    form.append('file',file,file.name);
    const {error:uploadError}=await db.functions.invoke('upload-inspect-record-evidence',{
      body:form,
      headers:{'x-inspect-record-kind':'audit','x-inspect-record-id':audit.id},
    });
    if(uploadError) throw uploadError;
    setEvidenceFile(null);
    const input=document.getElementById('inspect-audit-evidence-file') as HTMLInputElement|null;
    if(input) input.value='';
  },'Evidência anexada'); };
  const openEvidence = async (item:Row) => {
    try {
      const {data,error}=await supabase.storage.from('inspect-evidencias').download(item.storage_path);
      if(error) throw error;
      const objectUrl=URL.createObjectURL(data);
      const link=document.createElement('a');
      link.href=objectUrl;link.download=item.original_name;
      document.body.appendChild(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
    } catch(error) {
      toast({title:'Não foi possível descarregar a evidência',description:error instanceof Error?error.message:'Erro inesperado',variant:'destructive'});
    }
  };
  const addNote = (event:FormEvent) => {event.preventDefault();void run(async()=>{
    const {error}=await db.from('inspect_audit_internal_notes').insert({inspect_organisation_id:audit!.inspect_organisation_id,audit_id:audit!.id,note:note.trim()});
    if(error)throw error;setNote('');
  },'Nota interna registada');};

  if(workspaceLoading || roleLoading || orgQuery.isLoading || !orgQuery.isFetched) return <div className="flex min-h-[40vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin"/></div>;
  if(moduloSlug !== 'inspect') return <div className="p-8 text-destructive">O workspace activo não tem o módulo Inspect seleccionado.</div>;
  if(orgQuery.isError || !org) return <div className="p-8 text-destructive">Não foi possível carregar a organização Inspect. Confirma a activação do módulo e as permissões.</div>;

  if(!auditId) {
    const establishments=establishmentsQuery.data??[];
    const relations=relationsQuery.data??[];
    const templates=templatesQuery.data??[];
    const audits=auditsQuery.data??[];
    return <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">FKT Inspect</p><h1 className="text-2xl font-semibold">Auditorias</h1><p className="text-sm text-muted-foreground">Execução por versão publicada do modelo, com atribuição e histórico.</p></div><Button asChild variant="outline"><Link to="/inspect"><ArrowLeft className="mr-2 h-4 w-4"/>Carteira</Link></Button></div>
      {canManage && <Card><CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5"/>Criar auditoria</CardTitle></CardHeader><CardContent>
        <form onSubmit={createAudit} className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1 md:col-span-2"><Label>Título</Label><Input value={title} onChange={e=>setTitle(e.target.value)} minLength={2} maxLength={180} required placeholder="Ex.: Auditoria de segurança alimentar"/></div>
          <div className="space-y-1"><Label>Estabelecimento</Label><Select value={establishmentId} onValueChange={setEstablishmentId}><SelectTrigger><SelectValue placeholder="Seleccionar estabelecimento"/></SelectTrigger><SelectContent>{establishments.map((e:Row)=><SelectItem key={e.id} value={e.id}>{e.display_name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Modelo e versão publicada</Label><Select value={templateVersionId} onValueChange={setTemplateVersionId}><SelectTrigger><SelectValue placeholder="Seleccionar modelo"/></SelectTrigger><SelectContent>{templates.map((v:Row)=><SelectItem key={v.id} value={v.id}>{v.inspect_audit_templates?.code} · {v.inspect_audit_templates?.name} · v{v.version_number}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Cliente contratual (opcional)</Label><Select value={clientRelationId} onValueChange={setClientRelationId}><SelectTrigger><SelectValue placeholder="Sem cliente associado"/></SelectTrigger><SelectContent>{relations.filter((r:Row)=>!establishmentId||r.establishment_id===establishmentId).map((r:Row)=><SelectItem key={r.id} value={r.id}>{r.inspect_clients?.display_name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Data prevista (opcional)</Label><Input type="datetime-local" value={plannedAt} onChange={e=>setPlannedAt(e.target.value)}/></div>
          <div className="space-y-1 md:col-span-2"><Label>Âmbito (opcional)</Label><Textarea value={scope} onChange={e=>setScope(e.target.value)} maxLength={4000}/></div>
          <div className="space-y-1 md:col-span-2"><Label>Identificação do operador pendente — motivo</Label><Textarea value={operatorReason} onChange={e=>setOperatorReason(e.target.value)} minLength={3} maxLength={1000} required/><p className="text-xs text-muted-foreground">A identidade do operador fica explicitamente pendente; não é inventada nem inferida.</p></div>
          <div className="md:col-span-2"><Button type="submit" disabled={busy||!title.trim()||!establishmentId||!templateVersionId||operatorReason.trim().length<3}><Plus className="mr-2 h-4 w-4"/>Criar e atribuir-me como auditor</Button></div>
        </form>
        {templates.length===0 && <p className="mt-3 text-sm text-amber-700">Não existem versões publicadas disponíveis. Cria e publica um modelo antes de iniciar uma auditoria.</p>}
      </CardContent></Card>}
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5"/>Registo de auditorias</CardTitle></CardHeader><CardContent className="space-y-3">
        {auditsQuery.isLoading?<Loader2 className="h-5 w-5 animate-spin"/>:audits.map((a:Row)=><Link key={a.id} to={'/inspect/auditorias/'+a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 hover:bg-muted/40"><div><p className="font-medium">{a.title}</p><p className="text-xs text-muted-foreground">{a.inspect_establishments?.display_name??'Estabelecimento'} · {a.planned_at?new Date(a.planned_at).toLocaleString('pt-PT'):'Sem data prevista'}</p></div><Badge variant={a.status==='approved'||a.status==='submitted'?'default':'secondary'}>{statusLabel[a.status]??a.status}</Badge></Link>)}
        {audits.length===0&&!auditsQuery.isLoading&&<p className="text-sm text-muted-foreground">Ainda não existem auditorias acessíveis nesta organização.</p>}
        {auditsQuery.isError&&<p className="text-sm text-destructive">Não foi possível carregar as auditorias.</p>}
      </CardContent></Card>
    </div>;
  }

  if(auditQuery.isLoading || !audit) return <div className="flex min-h-[40vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin"/></div>;
  if(auditQuery.isError) return <div className="p-8 text-destructive">Não foi possível carregar esta auditoria. Confirma a atribuição e as permissões.</div>;
  const criteria=criteriaQuery.data??[];
  const results=resultsQuery.data??[];
  const assignments=assignmentsQuery.data??[];
  const myAssignments=assignments.filter((a:Row)=>a.user_id===user?.id&&a.status==='active');
  const isAuditor=myAssignments.some((a:Row)=>a.assignment_role==='auditor');
  const isReviewer=myAssignments.some((a:Row)=>a.assignment_role==='reviewer');
  const canReadEvidence=myAssignments.some((a:Row)=>['auditor','reviewer','observer'].includes(a.assignment_role));
  const canEdit=isAuditor&&['in_progress','changes_requested'].includes(audit.status);
  const hasPendingResults=Object.keys(dirtyResults).length>0||Object.values(resultSaveStates).some(state=>state==='saving');
  const groups=criteria.reduce((acc:Record<string,Row[]>,c:Row)=>{const key=c.inspect_audit_sections?.title??'Critérios';(acc[key]??=[]).push(c);return acc;},{});
  return <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><Button asChild variant="ghost" size="sm"><Link to="/inspect/auditorias"><ArrowLeft className="mr-2 h-4 w-4"/>Auditorias</Link></Button><h1 className="mt-2 text-2xl font-semibold">{audit.title}</h1><p className="text-sm text-muted-foreground">{audit.inspect_establishments?.display_name} · {audit.inspect_audit_template_versions?.inspect_audit_templates?.name} v{audit.inspect_audit_template_versions?.version_number}</p></div><Badge>{statusLabel[audit.status]??audit.status}</Badge></div>
    <Card><CardHeader><CardTitle>Âmbito e estado</CardTitle></CardHeader><CardContent className="space-y-2"><p className="whitespace-pre-wrap text-sm">{audit.scope_description||'Sem descrição de âmbito.'}</p><p className="text-xs text-muted-foreground">Criada em {new Date(audit.created_at).toLocaleString('pt-PT')} · Operador: {audit.operator_name_snapshot??'Identificação pendente'}</p>
      <div className="flex flex-wrap gap-2">{audit.status==='draft'&&isAuditor&&<Button disabled={busy} onClick={()=>transition('in_progress')}>Iniciar execução</Button>}{canEdit&&<Button disabled={busy||hasPendingResults||criteria.some((c:Row)=>c.is_mandatory&&!results.some((r:Row)=>r.criterion_id===c.id))} onClick={()=>transition('in_review')}>Enviar para revisão</Button>}{audit.status==='approved'&&canManage&&<Button disabled={busy} onClick={submitAudit}>Emitir submissão imutável</Button>}{audit.status==='in_review'&&isReviewer&&<><Button disabled={busy} onClick={()=>transition('approved')}>Aprovar</Button><Button variant="outline" disabled={busy||reason.trim().length<3} onClick={()=>transition('changes_requested')}>Devolver para alterações</Button></>}{canManage&&!['submitted','closed','cancelled'].includes(audit.status)&&<Button variant="destructive" disabled={busy||reason.trim().length<3} onClick={()=>transition('cancelled')}>Cancelar auditoria</Button>}</div>
      {((audit.status==='in_review'&&isReviewer)||canManage)&&<div className="space-y-1"><Label>Motivo da decisão / cancelamento (obrigatório para devolver ou cancelar)</Label><Input value={reason} onChange={e=>setReason(e.target.value)} minLength={3}/></div>}
    </CardContent></Card>
    {canManage&&['submitted','closed'].includes(audit.status)&&<Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5"/>Histórico de submissões e adendas</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {submissionChainQuery.isLoading?<Loader2 className="h-5 w-5 animate-spin"/>:submissionChainQuery.isError?<p className="text-sm text-destructive">Não foi possível consultar a cadeia. Confirma as permissões e tenta novamente.</p>:
          (submissionChainQuery.data??[]).length===0?<p className="text-sm text-muted-foreground">Ainda não existe uma submissão emitida.</p>:
          <ol className="space-y-2">{(submissionChainQuery.data??[]).map((submission:Row)=><li key={submission.submission_id} className="rounded-md border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">Submissão n.º {submission.submission_number} · {submission.submission_kind==='amendment'?'Adenda':'Original'}</p><Badge variant="secondary">{submission.audit_status==='closed'?'Fechada':submission.audit_status==='submitted'?'Submetida':submission.audit_status}</Badge></div>
            <p className="mt-1 text-xs text-muted-foreground">{new Date(submission.submitted_at).toLocaleString('pt-PT')} · Responsável: {submission.submitted_by}</p>
            {submission.previous_submission_id&&<p className="mt-1 text-xs text-muted-foreground">Predecessora: {submission.previous_submission_id}</p>}
            {submission.amendment_reason&&<p className="mt-2 whitespace-pre-wrap text-sm">Motivo: {submission.amendment_reason}</p>}
            {(() => {
              const report=(reportsQuery.data??[]).find((item:Row)=>item.submission_id===submission.submission_id&&item.generator_version==='inspect-audit-pdf-v1');
              return <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={reportBusyId!==null||reportsQuery.isLoading} onClick={()=>void openAuditReport(submission.submission_id)}>
                  {reportBusyId===submission.submission_id?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:<FileText className="mr-2 h-4 w-4"/>}
                  {reportBusyId===submission.submission_id?'A preparar PDF':report?'Abrir PDF':'Gerar PDF'}
                </Button>
                {report&&<span className="text-xs text-muted-foreground">Emitido em {new Date(report.generated_at).toLocaleString('pt-PT')} · SHA-256 {String(report.file_sha256).slice(0,12)}…</span>}
              </div>;
            })()}
          </li>)}</ol>}
        <p className="text-xs text-muted-foreground">São apresentados apenas metadados. O conteúdo e os hashes dos snapshots não são expostos por esta consulta.</p>
        {['submitted','closed'].includes(audit.status)&&<form onSubmit={submitAmendment} className="space-y-3 rounded-md border p-3">
          <div><h3 className="font-medium">Emitir nova adenda</h3><p className="text-xs text-muted-foreground">A submissão anterior permanece intacta. A nova adenda fica ligada à versão mais recente da cadeia.</p></div>
          <div className="space-y-1"><Label>Motivo global da adenda</Label><Textarea value={amendmentReason} onChange={e=>setAmendmentReason(e.target.value)} minLength={3} maxLength={2000} required/></div>
          <div className="space-y-1"><Label>Tipo de adenda</Label><Select value={amendmentKind} onValueChange={v=>setAmendmentKind(v as typeof amendmentKind)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="result_correction">Correcção de resultado</SelectItem><SelectItem value="clarification">Esclarecimento</SelectItem><SelectItem value="additional_evidence">Evidência adicional</SelectItem></SelectContent></Select></div>
          {amendmentKind!=='additional_evidence'&&<div className="space-y-1"><Label>Critério (opcional apenas para esclarecimento)</Label><Select value={amendmentCriterionId} onValueChange={setAmendmentCriterionId}><SelectTrigger><SelectValue placeholder="Seleccionar critério"/></SelectTrigger><SelectContent>{criteria.map((criterion:Row)=><SelectItem key={criterion.id} value={criterion.id}>{criterion.code} · {criterion.title}</SelectItem>)}</SelectContent></Select></div>}
          {amendmentKind==='result_correction'&&<>
            <div className="space-y-1"><Label>Novo resultado</Label><Select value={amendedStatus} onValueChange={setAmendedStatus}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="compliant">Conforme</SelectItem><SelectItem value="non_compliant">Não conforme</SelectItem><SelectItem value="not_applicable">Não aplicável</SelectItem><SelectItem value="not_verified">Não verificado</SelectItem></SelectContent></Select></div>
            <div className="space-y-1"><Label>Observação corrigida</Label><Textarea value={amendedObservation} onChange={e=>setAmendedObservation(e.target.value)} maxLength={10000}/></div>
            <div className="space-y-1"><Label>Justificação</Label><Textarea value={amendedJustification} onChange={e=>setAmendedJustification(e.target.value)} maxLength={2000}/></div>
          </>}
          {amendmentKind==='clarification'&&<div className="space-y-1"><Label>Texto do esclarecimento</Label><Textarea value={amendmentText} onChange={e=>setAmendmentText(e.target.value)} minLength={3} maxLength={10000} required/></div>}
          {amendmentKind==='additional_evidence'&&<div className="space-y-1"><Label>Evidência já anexada à auditoria</Label><Select value={amendmentEvidenceId} onValueChange={setAmendmentEvidenceId}><SelectTrigger><SelectValue placeholder="Seleccionar evidência"/></SelectTrigger><SelectContent>{(evidenceQuery.data??[]).map((e:Row)=><SelectItem key={e.id} value={e.id}>{e.original_name}</SelectItem>)}</SelectContent></Select></div>}
          <div className="space-y-1"><Label>Motivo específico deste item</Label><Textarea value={amendmentItemReason} onChange={e=>setAmendmentItemReason(e.target.value)} minLength={3} maxLength={2000} required/></div>
          <Button type="submit" disabled={busy||submissionChainQuery.isLoading||!submissionChainQuery.data?.length||amendmentReason.trim().length<3||amendmentItemReason.trim().length<3||(amendmentKind==='result_correction'&&!amendmentCriterionId)||(amendmentKind==='clarification'&&amendmentText.trim().length<3)||(amendmentKind==='additional_evidence'&&!amendmentEvidenceId)||(['not_applicable','not_verified'].includes(amendedStatus)&&amendmentKind==='result_correction'&&amendedJustification.trim().length<3)}>Emitir adenda imutável</Button>
        </form>}
      </CardContent>
    </Card>}
    {canManage&&<Card><CardHeader><CardTitle>Atribuições</CardTitle></CardHeader><CardContent className="space-y-3"><div className="space-y-1"><Label>Membro do workspace</Label><Select value={assignmentUser} onValueChange={setAssignmentUser}><SelectTrigger><SelectValue placeholder="Seleccionar membro"/></SelectTrigger><SelectContent>{(membersQuery.data??[]).map((m:Row)=><SelectItem key={m.user_id} value={m.user_id}>{m.user_id} · {m.role}</SelectItem>)}</SelectContent></Select></div><div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy||!assignmentUser} onClick={()=>assign('auditor')}>Atribuir auditor</Button><Button size="sm" variant="outline" disabled={busy||!assignmentUser} onClick={()=>assign('reviewer')}>Atribuir revisor</Button><Button size="sm" variant="outline" disabled={busy||!assignmentUser} onClick={()=>assign('observer')}>Atribuir observador</Button></div><div className="divide-y">{assignments.map((a:Row)=><p key={a.id} className="py-2 text-sm">{a.user_id} · {a.assignment_role} · {a.status}</p>)}</div></CardContent></Card>}
    <Card><CardHeader><CardTitle>Critérios de auditoria</CardTitle></CardHeader><CardContent className="space-y-4">
      {criteriaQuery.isLoading?<Loader2 className="h-5 w-5 animate-spin"/>:Object.entries(groups).map(([section,items])=><section key={section} className="space-y-3"><h2 className="font-semibold">{section}</h2>{items.map((criterion:Row)=>{const existing=results.find((r:Row)=>r.criterion_id===criterion.id);const value=editing[criterion.id]??{status:existing?.result_status??'not_verified',observation:existing?.observation??'',justification:existing?.justification??''};return <div key={criterion.id} className="space-y-2 rounded-md border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{criterion.code} · {criterion.title}{criterion.is_mandatory?' *':''}</p>{criterion.guidance&&<p className="mt-1 text-sm text-muted-foreground">{criterion.guidance}</p>}{criterion.reference_source&&<p className="mt-1 text-xs text-muted-foreground">Referência indicada: {criterion.reference_source} {criterion.reference_locator??''} {criterion.reference_version??''}</p>}</div>{existing&&<Badge variant={existing.result_status==='non_compliant'?'destructive':'secondary'}>{resultLabel[existing.result_status]}</Badge>}</div>
        {canEdit&&<div className="space-y-2"><Select value={value.status} onValueChange={v=>{setEditing(p=>({...p,[criterion.id]:{...value,status:v}}));setDirtyResults(p=>({...p,[criterion.id]:true}));setResultSaveStates(p=>({...p,[criterion.id]:'pending'}));}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="compliant">Conforme</SelectItem><SelectItem value="non_compliant">Não conforme</SelectItem><SelectItem value="not_applicable">Não aplicável</SelectItem><SelectItem value="not_verified">Não verificado</SelectItem></SelectContent></Select><Textarea placeholder="Observação factual" value={value.observation} onChange={e=>{setEditing(p=>({...p,[criterion.id]:{...value,observation:e.target.value}}));setDirtyResults(p=>({...p,[criterion.id]:true}));setResultSaveStates(p=>({...p,[criterion.id]:'pending'}));}}/>{['not_applicable','not_verified'].includes(value.status)&&<Textarea placeholder="Justificação obrigatória" value={value.justification} onChange={e=>{setEditing(p=>({...p,[criterion.id]:{...value,justification:e.target.value}}));setDirtyResults(p=>({...p,[criterion.id]:true}));setResultSaveStates(p=>({...p,[criterion.id]:'pending'}));}} required/>}<p className="text-xs text-muted-foreground" aria-live="polite">{resultSaveStates[criterion.id]==='saving'?'A guardar…':resultSaveStates[criterion.id]==='saved'?'Guardado no servidor':resultSaveStates[criterion.id]==='error'?'Erro ao guardar — altera o campo para tentar novamente':dirtyResults[criterion.id]?'Por guardar…':'Alterações guardadas automaticamente'}</p></div>}
        {existing?.observation&&<p className="text-sm">Observação: {existing.observation}</p>}{existing?.justification&&<p className="text-sm text-muted-foreground">Justificação: {existing.justification}</p>}</div>;})}</section>)}
      {criteria.length===0&&!criteriaQuery.isLoading&&<p className="text-sm text-muted-foreground">A versão publicada não contém critérios.</p>}
      {resultsQuery.isError&&<p className="text-sm text-destructive">Não foi possível carregar os resultados.</p>}
    </CardContent></Card>
    {canEdit&&<Card><CardHeader><CardTitle>Medições</CardTitle></CardHeader><CardContent className="space-y-3"><form onSubmit={addMeasurement} className="grid gap-2 md:grid-cols-2"><div className="space-y-1 md:col-span-2"><Label>Critério associado</Label><Select value={measurement.resultId} onValueChange={v=>setMeasurement(p=>({...p,resultId:v}))}><SelectTrigger><SelectValue placeholder="Seleccionar resultado"/></SelectTrigger><SelectContent>{results.map((r:Row)=>{const c=criteria.find((x:Row)=>x.id===r.criterion_id);return <SelectItem key={r.id} value={r.id}>{c?.code} · {c?.title}</SelectItem>;})}</SelectContent></Select></div><Input placeholder="Parâmetro" value={measurement.name} onChange={e=>setMeasurement(p=>({...p,name:e.target.value}))} required/><Input type="number" step="any" placeholder="Valor" value={measurement.value} onChange={e=>setMeasurement(p=>({...p,value:e.target.value}))} required/><Input placeholder="Unidade" value={measurement.unit} onChange={e=>setMeasurement(p=>({...p,unit:e.target.value}))} required/><Input type="datetime-local" value={measurement.measuredAt} onChange={e=>setMeasurement(p=>({...p,measuredAt:e.target.value}))} required/><Input placeholder="Equipamento (opcional)" value={measurement.equipment} onChange={e=>setMeasurement(p=>({...p,equipment:e.target.value}))}/><Input placeholder="Local (opcional)" value={measurement.location} onChange={e=>setMeasurement(p=>({...p,location:e.target.value}))}/><Input placeholder="Limite aplicável (opcional)" value={measurement.limit} onChange={e=>setMeasurement(p=>({...p,limit:e.target.value}))}/><Input placeholder="Referência da regra (opcional)" value={measurement.reference} onChange={e=>setMeasurement(p=>({...p,reference:e.target.value}))}/><Button className="md:col-span-2" type="submit" disabled={busy||!measurement.resultId||!measurement.name.trim()||!measurement.value||!measurement.unit.trim()||!measurement.measuredAt}>Registar medição</Button></form><div className="divide-y">{(measurementsQuery.data??[]).map((m:Row)=><p key={m.id} className="py-2 text-sm">{m.parameter_name}: {m.numeric_value} {m.unit_code} · {new Date(m.measured_at).toLocaleString('pt-PT')}</p>)}</div></CardContent></Card>}
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Paperclip className="h-5 w-5"/>Evidências da auditoria</CardTitle></CardHeader><CardContent className="space-y-3">
      {canEdit&&<form onSubmit={uploadEvidence} className="space-y-2 rounded-md border p-3">
        <div className="space-y-1"><Label htmlFor="inspect-audit-evidence-file">Ficheiro (PDF, JPEG ou PNG; máximo 10 MB)</Label><Input id="inspect-audit-evidence-file" type="file" accept="application/pdf,image/jpeg,image/png" onChange={e=>setEvidenceFile(e.target.files?.[0]??null)} /></div>
        <p className="text-xs text-muted-foreground">O ficheiro fica num bucket privado. O registo é associado à auditoria através de uma função autorizada no servidor.</p>
        <Button type="submit" disabled={busy||!evidenceFile}><Paperclip className="mr-2 h-4 w-4"/>Anexar evidência</Button>
      </form>}
      {evidenceQuery.isLoading?<Loader2 className="h-5 w-5 animate-spin"/>:(evidenceQuery.data??[]).map((e:Row)=><div key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"><div className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-muted-foreground"/><div className="min-w-0"><p className="truncate text-sm font-medium">{e.original_name}</p><p className="text-xs text-muted-foreground">{e.evidence_kind==='document'?'Documento':'Imagem'} · {(e.size_bytes/1024/1024).toFixed(2)} MB · {new Date(e.uploaded_at).toLocaleString('pt-PT')}</p></div></div>{canReadEvidence?<Button size="sm" variant="outline" onClick={()=>void openEvidence(e)}><Download className="mr-2 h-4 w-4"/>Descarregar</Button>:<span className="text-xs text-muted-foreground">Metadados apenas</span>}</div>)}
      {evidenceQuery.isError&&<p className="text-sm text-destructive">Não foi possível carregar as evidências.</p>}
      {(evidenceQuery.data??[]).length===0&&!evidenceQuery.isLoading&&!evidenceQuery.isError&&<p className="text-sm text-muted-foreground">Ainda não existem evidências anexadas.</p>}
    </CardContent></Card>
    {(isAuditor||isReviewer)&&<Card><CardHeader><CardTitle>Notas internas</CardTitle></CardHeader><CardContent className="space-y-3"><form onSubmit={addNote} className="space-y-2"><Textarea value={note} onChange={e=>setNote(e.target.value)} minLength={3} maxLength={10000} placeholder="Nota interna — não incluída na submissão externa" required/><Button type="submit" disabled={busy||note.trim().length<3}>Guardar nota interna</Button></form><div className="divide-y">{(notesQuery.data??[]).map((n:Row)=><p key={n.id} className="whitespace-pre-wrap py-2 text-sm">{n.note}<span className="block text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString('pt-PT')}</span></p>)}</div></CardContent></Card>}
    <div className="flex items-center gap-2 text-xs text-muted-foreground"><RefreshCw className="h-3 w-3"/>As alterações são gravadas no servidor. Esta interface não promete funcionamento offline.</div>
  </div>;
}

export default function InspectAudits() {
  return <ProtectedRoute><AppLayout><AuditWorkspace/></AppLayout></ProtectedRoute>;
}
