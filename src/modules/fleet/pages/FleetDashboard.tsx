import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CarFront, Plus, Search, UserRound, Link2, CheckCircle2, Download, Pencil, Power, Ban, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { DashboardPageContainer } from '@/modules/experience/components/DashboardPageContainer';
import { DashboardMetricCard } from '@/modules/experience/components/DashboardMetricCard';
import { DashboardMetricGrid } from '@/modules/experience/components/DashboardMetricGrid';
import { DashboardSectionTitle } from '@/modules/experience/components/DashboardSectionTitle';
import { QueryState } from '@/components/common/QueryState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { parseFleetCsv, type FleetCsvPreview } from '../lib/parseFleetCsv';
import { analyzeFleetCsv, fleetImportFields } from '../lib/analyzeFleetCsv';
import { analyzeFleetAssetsCsv } from '../lib/analyzeFleetAssetsCsv';
import { analyzeFleetFinancialCsv, fleetFinancialImportFields, type FleetFinancialImportField } from '../lib/analyzeFleetFinancialCsv';
import { buildFleetAssetsCsv } from '../lib/buildFleetAssetsCsv';
import { downloadFleetImportExample, downloadFleetImportTemplate } from '../lib/fleetImportTemplates';
import { FleetEventsPanel } from './FleetEventsPanel';
import { FleetMaintenancePanel } from './FleetMaintenancePanel';

type FleetAsset = {
  id: string;
  workspace_id: string;
  asset_type: 'vehicle' | 'equipment' | 'other';
  display_name: string;
  internal_reference: string | null;
  registration_number: string | null;
  make: string | null;
  model: string | null;
  manufacture_year: number | null;
  vin: string | null;
  serial_number: string | null;
  energy_source: string | null;
  counter_unit: string | null;
  status: 'active' | 'inactive' | 'maintenance' | 'archived';
  notes: string | null;
  created_at: string;
};

type FleetSource = {
  id: string;
  provider: 'uber_fleet_portal' | 'bolt_fleet_portal' | 'manual' | 'other';
  source_label: string;
  report_type: string;
  status: 'active' | 'inactive';
  created_at: string;
};

type FleetImportBatch = {
  id: string; source_id: string; provider_report_type: string; file_name: string;
  status: string; total_rows: number; accepted_rows: number; rejected_rows: number; created_at: string;
};
type FleetImportRow = {
  id: string; source_row_number: number; source_record_key: string | null;
  source_payload: { mapped_fields?: Record<string, string> };
  mapping_status: string; row_status: string; warnings: string[];
};

type FleetImportCalculation = { id: string; import_row_id: string; component_id: string; calculated_amount: number | string; asset_code: string; settlement_direction: 'receivable' | 'payable'; calculation_basis: 'gross_revenue' | 'net_revenue'; status: 'pending_review' | 'approved' | 'rejected'; finance_item_id: string | null; reviewed_at: string | null; };

type FleetContractEconomicComponent = {
  id: string; contract_id: string; contract_version_id: string; description: string;
  component_kind: 'fixed_fee' | 'percentage' | 'revenue_share' | 'fixed_remuneration' | 'custom';
  settlement_direction: 'receivable' | 'payable'; calculation_basis: string;
  fixed_amount: number | string | null; rate: number | string | null; asset_code: string;
  periodicity: string; valid_from: string; valid_until: string | null;
};

type FleetContractVersion = {
  id: string;
  contract_id: string;
  version_number: number;
  valid_from: string;
  valid_until: string | null;
  terms: { summary?: string; revenue?: { description: string; amount: number; asset_code: string; due_date: string | null } };

  notes: string | null;
  created_at: string;
};

type FleetContract = {
  id: string;
  workspace_id: string;
  counterparty_entity_id: string;
  contract_type: string;
  reference: string | null;
  status: string;
  created_at: string;
};

type FleetFinanceItem = { id: string; source_module: string | null; source_record_id: string | null; amount: number | string; asset_code: string; };
type FleetFinanceAllocation = { id: string; item_id: string; transaction_id: string; amount: number | string; };
type FleetFinanceTransaction = { id: string; transaction_date: string; amount: number | string; transaction_type: string; };

type FleetAssignment = {
  id: string;
  asset_id: string;
  person_entity_id: string;
  assignment_type: string;
  starts_at: string;
  ends_at: string | null;
  status: string;
};

type FleetMaintenanceSummary = { id: string; asset_id: string; title: string; due_date: string | null; due_odometer: number | null; status: 'planned' | 'completed' | 'cancelled' };
type FleetOdometerSummary = { asset_id: string; odometer_reading: number | null; occurred_at: string };
type FleetQuery<T> = PromiseLike<{ data: T | null; error: { message: string } | null }> & {
  select: (columns: string) => FleetQuery<T>;
  eq: (column: string, value: string) => FleetQuery<T>;
  order: (column: string, options?: { ascending?: boolean }) => FleetQuery<T>;
  insert: (values: Record<string, unknown> | Record<string, unknown>[]) => FleetQuery<{ id: string }>;
  update: (values: Record<string, unknown>) => FleetQuery<unknown>;
  single: () => FleetQuery<{ id: string }>;
};

type FleetDataClient = { from: (table: 'fleet_assets' | 'fleet_assignments' | 'fleet_contracts' | 'fleet_contract_versions' | 'fleet_sources' | 'fleet_import_batches' | 'fleet_import_rows' | 'fleet_maintenance_plans' | 'fleet_events' | 'fleet_contract_revenue_commitments' | 'fleet_contract_economic_components' | 'fleet_import_calculations' | 'finance_items' | 'finance_allocations' | 'finance_transactions') => FleetQuery<unknown> };
type FleetCapabilityClient = { rpc: (fn: 'fkt_fleet_can', args: { _workspace_id: string; _capability: 'view_fleet' | 'manage_fleet' | 'view_economics' | 'export_fleet_data' }) => PromiseLike<{ data: boolean | null; error: { message: string } | null }> };
const fleetDb = supabase as unknown as FleetDataClient;
const capabilityDb = supabase as unknown as FleetCapabilityClient;
type FleetReviewClient = {
  rpc: (fn: 'fkt_fleet_review_import_row', args: {
    _workspace_id: string; _batch_id: string; _row_id: string; _decision: 'accept' | 'reject'; _reason: string | null;
  }) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
};
const fleetReviewDb = supabase as unknown as FleetReviewClient;
type FleetCalculationClient = { rpc: (fn: 'fkt_fleet_calculate_import_row', args: { _workspace_id: string; _batch_id: string; _row_id: string; _component_id: string }) => PromiseLike<{ data: { calculation_id: string; calculated_amount: number; asset_code: string; status: string; created: boolean } | null; error: { message: string; code?: string } | null }> };
const fleetCalculationDb = supabase as unknown as FleetCalculationClient;
type FleetCalculationReviewClient = { rpc: (fn: 'fkt_fleet_review_import_calculation', args: { _workspace_id: string; _calculation_id: string; _decision: 'approve' | 'reject' }) => PromiseLike<{ data: { status: string; finance_item_id: string | null; changed: boolean } | null; error: { message: string; code?: string } | null }> };
const fleetCalculationReviewDb = supabase as unknown as FleetCalculationReviewClient;
type FinanceCapabilityClient = {
  rpc: (fn: 'fkt_finance_can', args: { _workspace_id: string; _capability: 'view_finance' | 'manage_items' }) =>
    PromiseLike<{ data: boolean | null; error: { message: string } | null }>;
};
const financeCapabilityDb = supabase as unknown as FinanceCapabilityClient;

type Person = { id: string; name: string; entity_type: 'person' | 'organization' };

const fleetDisplayDate = (value: string) => value.split('-').reverse().join('/');

const fleetLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
};

const statusLabels: Record<FleetAsset['status'], string> = {
  active: 'Activo',
  inactive: 'Inactivo',
  maintenance: 'Em manutenção',
  archived: 'Arquivado',
};

export default function FleetDashboard() {
  const { workspace, activeModules } = useModuloActivo();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const viewCapabilityQuery = useQuery({
    queryKey: ['fleet-capability', workspace?.id, 'view_fleet'],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await capabilityDb.rpc('fkt_fleet_can', { _workspace_id: workspace!.id, _capability: 'view_fleet' });
      if (error) throw error;
      return data === true;
    },
  });
  const manageCapabilityQuery = useQuery({
    queryKey: ['fleet-capability', workspace?.id, 'manage_fleet'],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await capabilityDb.rpc('fkt_fleet_can', { _workspace_id: workspace!.id, _capability: 'manage_fleet' });
      if (error) throw error;
      return data === true;
    },
  });
  const canViewFleet = viewCapabilityQuery.data === true || manageCapabilityQuery.data === true;
  const canManageFleet = manageCapabilityQuery.data === true;
  const economicsCapabilityQuery = useQuery({
    queryKey: ['fleet-capability', workspace?.id, 'view_economics'],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await capabilityDb.rpc('fkt_fleet_can', { _workspace_id: workspace!.id, _capability: 'view_economics' });
      if (error) throw error;
      return data === true;
    },
  });
  const canViewEconomics = economicsCapabilityQuery.data === true;
  const financeViewCapabilityQuery = useQuery({
    queryKey: ['finance-capability', workspace?.id, 'view_finance'],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await financeCapabilityDb.rpc('fkt_finance_can', { _workspace_id: workspace!.id, _capability: 'view_finance' });
      if (error) throw error;
      return data === true;
    },
  });
  const financeManageItemsCapabilityQuery = useQuery({
    queryKey: ['finance-capability', workspace?.id, 'manage_items'],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await financeCapabilityDb.rpc('fkt_finance_can', { _workspace_id: workspace!.id, _capability: 'manage_items' });
      if (error) throw error;
      return data === true;
    },
  });
  const canViewFinance = financeViewCapabilityQuery.data === true;
  const canManageFinanceItems = financeManageItemsCapabilityQuery.data === true;
  const exportCapabilityQuery = useQuery({
    queryKey: ['fleet-capability', workspace?.id, 'export_fleet_data'],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await capabilityDb.rpc('fkt_fleet_can', { _workspace_id: workspace!.id, _capability: 'export_fleet_data' });
      if (error) throw error;
      return data === true;
    },
  });
  const canExportFleet = exportCapabilityQuery.data === true;
  const canViewContractVersions = viewCapabilityQuery.data === true && canViewEconomics;
  const canCreateContractVersion = canViewContractVersions && canManageFleet;
  const canCreateContractRevenue = canCreateContractVersion && canManageFinanceItems;
  const { area } = useParams<{ area?: string }>();
  const validAreas = ['overview', 'assets', 'people', 'operations', 'maintenance', 'contracts', 'imports', 'finance'] as const;
  const activeArea = validAreas.includes(area as typeof validAreas[number]) ? area as typeof validAreas[number] : 'overview';
  const [search, setSearch] = useState('');
  const [assetTypeFilter, setAssetTypeFilter] = useState('all');
  const [assetStatusFilter, setAssetStatusFilter] = useState('all');
  const [contractStatusFilter, setContractStatusFilter] = useState('all');
  const [contractSearch, setContractSearch] = useState('');
  const [contractReferenceDate, setContractReferenceDate] = useState(() => fleetLocalDate(new Date()));
  const [contractVersionStatusFilter, setContractVersionStatusFilter] = useState<'all' | 'current' | 'upcoming' | 'expired' | 'open_ended'>('all');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState('all');
  const [csvPreview, setCsvPreview] = useState<FleetCsvPreview | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [financialImportSaving, setFinancialImportSaving] = useState(false);
  const [expandedImportBatchId, setExpandedImportBatchId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<FleetImportRow | null>(null);
  const [reviewReason, setReviewReason] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [calculationComponentByRow, setCalculationComponentByRow] = useState<Record<string, string>>({});
  const [calculationSavingRowId, setCalculationSavingRowId] = useState<string | null>(null);
  const [financialCsvMapping, setFinancialCsvMapping] = useState<Partial<Record<FleetFinancialImportField, string>>>({});
  const [csvAssetType, setCsvAssetType] = useState<'vehicle' | 'equipment' | 'other'>('vehicle');
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvPeopleImporting, setCsvPeopleImporting] = useState(false);
  const [csvContractsImporting, setCsvContractsImporting] = useState(false);
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);
  const [sourceProvider, setSourceProvider] = useState<'uber_fleet_portal' | 'bolt_fleet_portal' | 'manual' | 'other'>('uber_fleet_portal');
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceReportType, setSourceReportType] = useState('');
  const [csvError, setCsvError] = useState('');
  const [assetDialogOpen, setAssetDialogOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<FleetAsset | null>(null);
  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false);
  const [personDialogOpen, setPersonDialogOpen] = useState(false);
  const [personName, setPersonName] = useState('');
  const [personEmail, setPersonEmail] = useState('');
  const [personPhone, setPersonPhone] = useState('');
  const [personSaving, setPersonSaving] = useState(false);
  const [contractDialogOpen, setContractDialogOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<FleetContract | null>(null);
  const [counterpartyId, setCounterpartyId] = useState('');
  const [contractType, setContractType] = useState('');
  const [contractReference, setContractReference] = useState('');
  const [initialVersionFrom, setInitialVersionFrom] = useState(() => fleetLocalDate(new Date()));
  const [initialVersionUntil, setInitialVersionUntil] = useState('');
  const [initialVersionSummary, setInitialVersionSummary] = useState('');
  const [initialRevenueDescription, setInitialRevenueDescription] = useState('');
  const [initialRevenueAmount, setInitialRevenueAmount] = useState('');
  const [initialRevenueAssetCode, setInitialRevenueAssetCode] = useState('EUR');
  const [initialRevenueDueDate, setInitialRevenueDueDate] = useState('');
  const [versionDialogOpen, setVersionDialogOpen] = useState(false);
  useEffect(() => {
    const createAction = searchParams.get('criar');
    if (!createAction) return;
    if (createAction === 'activo') {
      setAssetType('vehicle'); setName(''); setRegistration(''); setInternalReference('');
      setMake(''); setModel(''); setManufactureYear(''); setVin(''); setSerialNumber('');
      setEnergySource(''); setCounterUnit(''); setNotes(''); setAssetDialogOpen(true);
    } else if (createAction === 'pessoa') {
      setPersonName(''); setPersonEmail(''); setPersonPhone(''); setPersonDialogOpen(true);
    } else if (createAction === 'contrato') {
      setEditingContract(null); setCounterpartyId(''); setContractType(''); setContractReference('');
      setContractDialogOpen(true);
    }
    setSearchParams(current => { const next = new URLSearchParams(current); next.delete('criar'); return next; }, { replace: true });
  }, [searchParams, setSearchParams]);

  const [versionContractId, setVersionContractId] = useState('');
  const [versionValidFrom, setVersionValidFrom] = useState(() => fleetLocalDate(new Date()));
  const [versionValidUntil, setVersionValidUntil] = useState('');
  const [versionSummary, setVersionSummary] = useState('');
  const [versionNotes, setVersionNotes] = useState('');
  const [revenueDialogOpen, setRevenueDialogOpen] = useState(false);
  const [revenueVersionId, setRevenueVersionId] = useState('');
  const [revenueDescription, setRevenueDescription] = useState('');
  const [revenueAmount, setRevenueAmount] = useState('');
  const [revenueAssetCode, setRevenueAssetCode] = useState('');
  const [revenueDueDate, setRevenueDueDate] = useState('');
  const [revenueSaving, setRevenueSaving] = useState(false);
  const [economicDialogOpen, setEconomicDialogOpen] = useState(false);
  const [economicVersionId, setEconomicVersionId] = useState('');
  const [economicDescription, setEconomicDescription] = useState('');
  const [economicKind, setEconomicKind] = useState<'fixed_fee' | 'percentage' | 'revenue_share' | 'fixed_remuneration' | 'custom'>('fixed_fee');
  const [economicDirection, setEconomicDirection] = useState<'receivable' | 'payable'>('receivable');
  const [economicBasis, setEconomicBasis] = useState('fixed_amount');
  const [economicValue, setEconomicValue] = useState('');
  const [economicAssetCode, setEconomicAssetCode] = useState('EUR');
  const [economicPeriodicity, setEconomicPeriodicity] = useState('monthly');
  const [economicValidFrom, setEconomicValidFrom] = useState(() => fleetLocalDate(new Date()));
  const [economicValidUntil, setEconomicValidUntil] = useState('');
  const [economicSaving, setEconomicSaving] = useState(false);
  const [assetType, setAssetType] = useState<'vehicle' | 'equipment' | 'other'>('vehicle');
  const [name, setName] = useState('');
  const [registration, setRegistration] = useState('');
  const [internalReference, setInternalReference] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [manufactureYear, setManufactureYear] = useState('');
  const [vin, setVin] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [energySource, setEnergySource] = useState('');
  const [counterUnit, setCounterUnit] = useState('');
  const [notes, setNotes] = useState('');
  const [personId, setPersonId] = useState('');
  const [assetId, setAssetId] = useState('');
  const [assignmentType, setAssignmentType] = useState<'operator' | 'keeper' | 'other'>('operator');
  const [assignmentStartsAt, setAssignmentStartsAt] = useState(() => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  });

  const assetsQuery = useQuery({
    queryKey: ['fleet-assets', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_assets')
        .select('id,workspace_id,asset_type,display_name,internal_reference,registration_number,make,model,manufacture_year,vin,serial_number,energy_source,counter_unit,status,notes,created_at')
        .eq('workspace_id', workspace!.id)
        .order('display_name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as FleetAsset[];
    },
  });

  const maintenanceSummaryQuery = useQuery({
    queryKey: ['fleet-maintenance-summary', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_maintenance_plans')
        .select('id,asset_id,title,due_date,due_odometer,status')
        .eq('workspace_id', workspace!.id)
        .order('due_date', { ascending: true });
      if (error) throw error;
      return (data ?? []) as FleetMaintenanceSummary[];
    },
  });

  const odometerSummaryQuery = useQuery({
    queryKey: ['fleet-odometer-summary', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_events')
        .select('asset_id,odometer_reading,occurred_at')
        .eq('workspace_id', workspace!.id)
        .order('occurred_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as FleetOdometerSummary[];
    },
  });

  const assignmentsQuery = useQuery({
    queryKey: ['fleet-assignments', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_assignments')
        .select('id,asset_id,person_entity_id,assignment_type,starts_at,ends_at,status')
        .eq('workspace_id', workspace!.id)
        .order('starts_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as FleetAssignment[];
    },
  });

  const contractsQuery = useQuery({
    queryKey: ['fleet-contracts', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_contracts')
        .select('id,workspace_id,counterparty_entity_id,contract_type,reference,status,created_at')
        .eq('workspace_id', workspace!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as FleetContract[];
    },
  });

  const sourcesQuery = useQuery({
    queryKey: ['fleet-sources', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_sources')
        .select('id,provider,source_label,report_type,status,created_at')
        .eq('workspace_id', workspace!.id)
        .order('source_label', { ascending: true });
      if (error) throw error;
      return (data ?? []) as FleetSource[];
    },
  });

  const importBatchesQuery = useQuery({
    queryKey: ['fleet-import-batches', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canViewEconomics,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_import_batches')
        .select('id,source_id,provider_report_type,file_name,status,total_rows,accepted_rows,rejected_rows,created_at')
        .eq('workspace_id', workspace!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as FleetImportBatch[];
    },
  });

  const importRowsQuery = useQuery({
    queryKey: ['fleet-import-rows', workspace?.id, expandedImportBatchId],
    enabled: !!workspace?.id && !!expandedImportBatchId && activeArea === 'imports' && canViewEconomics,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_import_rows')
        .select('id,source_row_number,source_record_key,source_payload,mapping_status,row_status,warnings')
        .eq('workspace_id', workspace!.id)
        .eq('batch_id', expandedImportBatchId!)
        .order('source_row_number', { ascending: true });
      if (error) throw error;
      return (data ?? []) as FleetImportRow[];
    },
  });

  const importCalculationsQuery = useQuery({
    queryKey: ['fleet-import-calculations', workspace?.id, expandedImportBatchId],
    enabled: !!workspace?.id && !!expandedImportBatchId && activeArea === 'imports' && canViewEconomics,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_import_calculations')
        .select('id,import_row_id,component_id,calculated_amount,asset_code,settlement_direction,calculation_basis,status,finance_item_id,reviewed_at')
        .eq('workspace_id', workspace!.id)
        .eq('import_batch_id', expandedImportBatchId!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as FleetImportCalculation[];
    },
  });

  const contractVersionsQuery = useQuery({
    queryKey: ['fleet-contract-versions', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canViewContractVersions,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_contract_versions')
        .select('id,contract_id,version_number,valid_from,valid_until,terms,notes,created_at')
        .eq('workspace_id', workspace!.id)
        .order('valid_from', { ascending: false });
      if (error) throw error;
      return (data ?? []) as FleetContractVersion[];
    },
  });

  const contractEconomicComponentsQuery = useQuery({
    queryKey: ['fleet-contract-economic-components', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canViewContractVersions && canViewEconomics,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_contract_economic_components')
        .select('id,contract_id,contract_version_id,description,component_kind,settlement_direction,calculation_basis,fixed_amount,rate,asset_code,periodicity,valid_from,valid_until')
        .eq('workspace_id', workspace!.id)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as FleetContractEconomicComponent[];
    },
  });

  const contractRevenueQuery = useQuery({
    queryKey: ['fleet-contract-revenue-commitments', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canViewContractVersions && canViewFinance,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('fleet_contract_revenue_commitments')
        .select('id,contract_id,contract_version_id,description,amount,asset_code,due_date,created_at')
        .eq('workspace_id', workspace!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Array<{id:string;contract_id:string;contract_version_id:string;description:string;amount:number|string;asset_code:string;due_date:string|null;created_at:string}>;
    },
  });

  const contractFinanceItemsQuery = useQuery({
    queryKey: ['fleet-contract-finance-items', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canViewFinance,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('finance_items')
        .select('id,source_module,source_record_id,amount,asset_code')
        .eq('workspace_id', workspace!.id)
        .eq('source_module', 'fleet');
      if (error) throw error;
      return (data ?? []) as FleetFinanceItem[];
    },
  });

  const contractFinanceAllocationsQuery = useQuery({
    queryKey: ['fleet-contract-finance-allocations', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canViewFinance,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('finance_allocations')
        .select('id,item_id,transaction_id,amount')
        .eq('workspace_id', workspace!.id);
      if (error) throw error;
      return (data ?? []) as FleetFinanceAllocation[];
    },
  });

  const contractFinanceTransactionsQuery = useQuery({
    queryKey: ['fleet-contract-finance-transactions', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet') && canViewFinance,
    queryFn: async () => {
      const { data, error } = await fleetDb.from('finance_transactions')
        .select('id,transaction_date,amount,transaction_type')
        .eq('workspace_id', workspace!.id);
      if (error) throw error;
      return (data ?? []) as FleetFinanceTransaction[];
    },
  });

  const counterpartiesQuery = useQuery({
    queryKey: ['fleet-counterparties', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await supabase.from('core_entities')
        .select('id,name,entity_type')
        .eq('workspace_id', workspace!.id)
        .order('name');
      if (error) throw error;
      return (data ?? []) as Person[];
    },
  });

  const peopleQuery = useQuery({
    queryKey: ['fleet-people', workspace?.id],
    enabled: !!workspace?.id && activeModules.includes('fleet'),
    queryFn: async () => {
      const { data, error } = await supabase.from('core_entities')
        .select('id,name,entity_type')
        .eq('workspace_id', workspace!.id)
        .eq('entity_type', 'person')
        .order('name');
      if (error) throw error;
      return (data ?? []) as Person[];
    },
  });

  const assets = assetsQuery.data ?? [];
  const assignments = assignmentsQuery.data ?? [];
  const people = peopleQuery.data ?? [];
  const counterparties = counterpartiesQuery.data ?? [];
  const contracts = contractsQuery.data ?? [];
  const contractVersions = contractVersionsQuery.data ?? [];
  const sources = sourcesQuery.data ?? [];
  const selectedSource = sources.find(source => source.id === selectedSourceId) ?? null;
  const selectedReportType = selectedSource?.report_type.trim().toLocaleLowerCase('pt-PT') ?? '';
  const selectedReportIsSuggested = selectedSource?.provider === 'uber_fleet_portal'
    ? selectedReportType.includes('driver payments') || selectedReportType.includes('pagamentos ao motorista')
    : selectedSource?.provider === 'bolt_fleet_portal'
      ? selectedReportType.includes('driver earnings') || selectedReportType.includes('ganhos por motorista')
      : false;
  const csvAnalysis = csvPreview ? analyzeFleetCsv(csvPreview) : null;
  const csvAssetAnalysis = csvPreview ? analyzeFleetAssetsCsv(csvPreview) : null;
  const csvFinancialAnalysis = csvPreview ? analyzeFleetFinancialCsv(csvPreview) : null;
  const importFieldLabels: Record<(typeof fleetImportFields)[number], string> = {
    external_reference: 'Referência externa', occurred_at: 'Data/hora', description: 'Descrição',
    amount: 'Valor', currency: 'Moeda', registration_number: 'Matrícula', person_name: 'Pessoa / motorista',
  };
  const todayFleet = fleetLocalDate(new Date());
  const maintenanceAlertLimit = new Date();
  maintenanceAlertLimit.setDate(maintenanceAlertLimit.getDate() + 30);
  const maintenanceAlertThrough = fleetLocalDate(maintenanceAlertLimit);
  const latestFleetOdometer = new Map<string, number>();
  for (const reading of odometerSummaryQuery.data ?? []) {
    if (reading.odometer_reading !== null && !latestFleetOdometer.has(reading.asset_id)) {
      latestFleetOdometer.set(reading.asset_id, Number(reading.odometer_reading));
    }
  }
  const maintenancePlans = maintenanceSummaryQuery.data ?? [];
  const overdueMaintenance = maintenancePlans.filter(plan => plan.status === 'planned' && (
    (plan.due_date !== null && plan.due_date < todayFleet)
    || (plan.due_odometer !== null && latestFleetOdometer.has(plan.asset_id)
      && latestFleetOdometer.get(plan.asset_id)! >= Number(plan.due_odometer))
  ));
  const upcomingMaintenance = maintenancePlans.filter(plan => plan.status === 'planned'
    && plan.due_date !== null && plan.due_date >= todayFleet && plan.due_date <= maintenanceAlertThrough
    && !overdueMaintenance.some(overdue => overdue.id === plan.id));
  const expiringContractCount = new Set(contractVersions.filter(version => version.valid_from <= todayFleet
    && version.valid_until !== null && version.valid_until >= todayFleet
    && version.valid_until <= maintenanceAlertThrough).map(version => version.contract_id)).size;
  const activeAssignments = assignments.filter(item => item.status === 'active' && !item.ends_at);
  const counterpartyName = (id: string) => counterparties.find(entity => entity.id === id)?.name ?? 'Contraparte não encontrada';
  const counterpartyNameForFilter = (id: string) => counterparties.find(entity => entity.id === id)?.name ?? '';

  const filteredAssignments = useMemo(() => {
    return assignments.filter(item => assignmentStatusFilter === 'all' || item.status === assignmentStatusFilter);
  }, [assignments, assignmentStatusFilter]);
  const filteredContracts = useMemo(() => {
    const term = contractSearch.trim().toLocaleLowerCase('pt-PT');
    return contracts.filter(contract => {
      const matchesStatus = contractStatusFilter === 'all' || contract.status === contractStatusFilter;
      const searchable = [contract.contract_type, contract.reference ?? '', counterpartyNameForFilter(contract.counterparty_entity_id)]
        .join(' ').toLocaleLowerCase('pt-PT');
      return matchesStatus && (!term || searchable.includes(term));
    });
  }, [contracts, contractStatusFilter, contractSearch, counterparties]);
  const contractVersionStatus = (version: FleetContractVersion) => {
    const today = fleetLocalDate(new Date());
    if (version.valid_until !== null && version.valid_until < today) return 'expired' as const;
    if (version.valid_from > today) return 'upcoming' as const;
    if (version.valid_until === null) return 'open_ended' as const;
    return 'current' as const;
  };
  const filteredContractVersions = contractVersions.filter(version =>
    contractVersionStatusFilter === 'all' || contractVersionStatus(version) === contractVersionStatusFilter
  );
  const applicableContractVersions = useMemo(() => {
    return contracts.map(contract => {
      const applicable = contractVersions
        .filter(version => version.contract_id === contract.id
          && version.valid_from <= contractReferenceDate
          && (version.valid_until === null || version.valid_until >= contractReferenceDate))
        .sort((a, b) => b.version_number - a.version_number);
      return { contract, applicable };
    });
  }, [contracts, contractVersions, contractReferenceDate]);
  const filteredAssets = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-PT');
    return assets.filter(item => {
      const matchesSearch = [item.display_name, item.registration_number ?? '', item.internal_reference ?? '', item.make ?? '', item.model ?? '']
        .some(value => value.toLocaleLowerCase('pt-PT').includes(term));
      const matchesType = assetTypeFilter === 'all' || item.asset_type === assetTypeFilter;
      const matchesStatus = assetStatusFilter === 'all' || item.status === assetStatusFilter;
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [assets, search, assetTypeFilter, assetStatusFilter]);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fleet-assets', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-assignments', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-contracts', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-contract-versions', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-contract-revenue-commitments', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-contract-economic-components', workspace?.id] }),
      queryClient.invalidateQueries({ queryKey: ['fleet-sources', workspace?.id] }),
    ]);
  };

  const registerFinancialCsvBatch = async () => {
    if (!workspace?.id || !csvFile || !csvPreview || !selectedSource || !canManageFleet || !canViewEconomics) return;
    if (selectedSource.status !== 'active' || !['uber_fleet_portal', 'bolt_fleet_portal'].includes(selectedSource.provider)) {
      toast.error('Seleccione uma fonte Uber ou Bolt activa.');
      return;
    }
    setFinancialImportSaving(true);
    try {
      const form = new FormData();
      form.append('workspace_id', workspace.id);
      form.append('source_id', selectedSource.id);
      form.append('mapping', JSON.stringify(Object.fromEntries(
        Object.entries(financialCsvMapping).filter(([, column]) => column !== undefined).map(([field, column]) => [field, Number(column)])
      )));
      form.append('file', csvFile, csvFile.name);
      const { data, error } = await supabase.functions.invoke('fkt-fleet-import', { body: form });
      if (error) {
        let message = error.message || 'Não foi possível registar o relatório.';
        try {
          const details = await error.context?.json();
          if (typeof details?.error === 'string') message = details.error;
        } catch { /* Keep the safe generic error. */ }
        throw new Error(message);
      }
      if (!data || typeof data.batch_id !== 'string') throw new Error('O servidor não confirmou o registo do lote.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fleet-import-batches', workspace.id] }),
        queryClient.invalidateQueries({ queryKey: ['fleet-import-rows', workspace.id] }),
      ]);
      setExpandedImportBatchId(data.batch_id);
      setCsvFile(null);
      toast.success(`Relatório registado: ${data.total_rows} linhas, ${data.rejected_rows} rejeitadas ou duplicadas.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registar o relatório.');
    } finally {
      setFinancialImportSaving(false);
    }
  };

  const calculateImportRow = async (row: FleetImportRow) => {
    if (!workspace?.id || !expandedImportBatchId || !canManageFleet || !canViewEconomics) return;
    const componentId = calculationComponentByRow[row.id];
    if (!componentId) { toast.error('Seleccione uma condição económica contratual.'); return; }
    setCalculationSavingRowId(row.id);
    try {
      const { data, error } = await fleetCalculationDb.rpc('fkt_fleet_calculate_import_row', {
        _workspace_id: workspace.id, _batch_id: expandedImportBatchId, _row_id: row.id, _component_id: componentId,
      });
      if (error) throw new Error(error.message);
      await queryClient.invalidateQueries({ queryKey: ['fleet-import-calculations', workspace.id, expandedImportBatchId] });
      toast.success(data?.created ? 'Cálculo registado para revisão humana.' : 'Já existia um cálculo para esta linha e condição.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível calcular esta linha.');
    } finally { setCalculationSavingRowId(null); }
  };

  const reviewImportCalculation = async (calculation: FleetImportCalculation, decision: 'approve' | 'reject') => {
    if (!workspace?.id || !canManageFleet || !canViewEconomics) return;
    if (decision === 'approve' && !canManageFinanceItems) {
      toast.error('Sem permissão para criar compromissos na Tesouraria.');
      return;
    }
    setCalculationSavingRowId(calculation.import_row_id);
    try {
      const { data, error } = await fleetCalculationReviewDb.rpc('fkt_fleet_review_import_calculation', {
        _workspace_id: workspace.id, _calculation_id: calculation.id, _decision: decision,
      });
      if (error) throw new Error(error.message);
      await queryClient.invalidateQueries({ queryKey: ['fleet-import-calculations', workspace.id, expandedImportBatchId] });
      toast.success(decision === 'approve'
        ? 'Cálculo aprovado e compromisso criado na Tesouraria.'
        : 'Cálculo rejeitado. Não foi criado qualquer compromisso.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível rever o cálculo.');
    } finally { setCalculationSavingRowId(null); }
  };

  const decideImportRow = async (row: FleetImportRow, decision: 'accept' | 'reject', reason: string | null = null) => {
    if (!workspace?.id || !expandedImportBatchId || !canManageFleet || !canViewEconomics) return;
    setReviewSaving(true);
    try {
      const { error } = await fleetReviewDb.rpc('fkt_fleet_review_import_row', {
        _workspace_id: workspace.id,
        _batch_id: expandedImportBatchId,
        _row_id: row.id,
        _decision: decision,
        _reason: reason,
      });
      if (error) throw new Error(error.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fleet-import-rows', workspace.id, expandedImportBatchId] }),
        queryClient.invalidateQueries({ queryKey: ['fleet-import-batches', workspace.id] }),
      ]);
      setReviewTarget(null);
      setReviewReason('');
      toast.success(decision === 'accept' ? 'Linha aceite e decisão auditada.' : 'Linha rejeitada e motivo auditado.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registar a decisão.');
    } finally {
      setReviewSaving(false);
    }
  };

  const previewCsvFile = async (file: File | null) => {
    setCsvPreview(null);
    setCsvFile(null);
    setCsvFileName('');
    setCsvError('');
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setCsvError('O ficheiro excede o limite de pré-visualização de 10 MiB.');
      return;
    }
    if (!file.name.toLocaleLowerCase('pt-PT').endsWith('.csv') && file.type !== 'text/csv') {
      setCsvError('Seleccione um ficheiro CSV.');
      return;
    }
    try {
      const result = parseFleetCsv(await file.text());
      if (result.headers.length === 0) {
        setCsvError('O ficheiro não contém cabeçalhos reconhecíveis.');
        return;
      }
      setCsvPreview(result);
      setCsvFile(file);
      const financialAnalysis = analyzeFleetFinancialCsv(result);
      setFinancialCsvMapping(Object.fromEntries(
        Object.entries(financialAnalysis.suggestedMapping).map(([field, index]) => [field, String(index)])
      ) as Partial<Record<FleetFinancialImportField, string>>);
      setCsvFileName(file.name);
    } catch {
      setCsvError('Não foi possível ler o ficheiro CSV.');
    }
  };

  const importFleetContractsFromCsv = async () => {
    if (!workspace?.id || !canManageFleet || !csvPreview) return;
    const normalizeHeader = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en').replace(/[^a-z0-9]/g, '');
    const aliases: Record<string, string[]> = {
      counterparty: ['contraparte', 'entidade', 'fornecedor', 'empresa', 'counterparty', 'supplier', 'provider'],
      contract_type: ['tipo', 'tipocontrato', 'contrato', 'contracttype', 'type'],
      reference: ['referencia', 'referenciacontrato', 'numero', 'numerocontrato', 'reference', 'contractnumber'],
      status: ['estado', 'status'],
      valid_from: ['inicio', 'datainicio', 'validfrom', 'startdate'],
      valid_until: ['fim', 'datafim', 'validuntil', 'enddate'],
      summary: ['resumo', 'condicoes', 'termos', 'summary', 'terms'],
      notes: ['notas', 'observacoes', 'notes'],
    };
    const columns = new Map<string, number>();
    csvPreview.headers.forEach((header, index) => {
      const normalized = normalizeHeader(header);
      for (const [field, names] of Object.entries(aliases)) {
        if (!columns.has(field) && names.includes(normalized)) columns.set(field, index);
      }
    });
    const counterpartyColumn = columns.get('counterparty');
    const typeColumn = columns.get('contract_type');
    if (counterpartyColumn === undefined || typeColumn === undefined) {
      toast.error('O CSV tem de incluir Contraparte/Fornecedor e Tipo de contrato.');
      return;
    }
    const parseDate = (value: string): string | null => {
      const input = value.trim();
      if (!input) return null;
      let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
      if (match) {
        const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) ? input : null;
      }
      match = /^(\d{2})[/.](\d{2})[/.](\d{4})$/.exec(input);
      if (!match) return null;
      const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
      if (date.getFullYear() !== Number(match[3]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[1])) return null;
      return match[3] + '-' + match[2] + '-' + match[1];
    };
    const entityIndex = new Map<string, Person[]>();
    counterparties.forEach(entity => {
      const key = entity.name.trim().toLocaleLowerCase('pt-PT');
      entityIndex.set(key, [...(entityIndex.get(key) ?? []), entity]);
    });
    const usedReferences = new Set(contracts.map(contract => contract.reference?.trim().toLocaleLowerCase('pt-PT')).filter(Boolean));
    const pendingReferences = new Set<string>();
    const prepared: Array<{ counterpartyId: string; type: string; reference: string | null; status: 'draft' | 'active' | 'expired' | 'terminated' | 'archived'; validFrom: string | null; validUntil: string | null; summary: string; notes: string | null }> = [];
    let skipped = 0;
    let invalid = 0;
    csvPreview.rows.forEach((values, index) => {
      const line = index + 2;
      if (csvPreview.malformedRows.includes(line) || !values.some(value => value.trim())) { skipped += 1; return; }
      const counterpartyName = (values[counterpartyColumn] ?? '').trim();
      const contractType = (values[typeColumn] ?? '').trim();
      const matches = entityIndex.get(counterpartyName.toLocaleLowerCase('pt-PT')) ?? [];
      if (!counterpartyName || matches.length !== 1 || !contractType || contractType.length > 80) { invalid += 1; return; }
      const value = (field: string) => columns.has(field) ? (values[columns.get(field)!] ?? '').trim() : '';
      const reference = value('reference') || null;
      const normalizedReference = reference?.toLocaleLowerCase('pt-PT') ?? '';
      if (normalizedReference && (usedReferences.has(normalizedReference) || pendingReferences.has(normalizedReference))) { skipped += 1; return; }
      const statusText = normalizeHeader(value('status'));
      const status = (['active', 'activo', 'ativa', 'ativa'].includes(statusText) ? 'active'
        : ['expired', 'expirado', 'expirada'].includes(statusText) ? 'expired'
        : ['terminated', 'terminado', 'terminada'].includes(statusText) ? 'terminated'
        : ['archived', 'arquivado', 'arquivada'].includes(statusText) ? 'archived' : 'draft') as 'draft' | 'active' | 'expired' | 'terminated' | 'archived';
      const validFrom = parseDate(value('valid_from'));
      const validUntil = parseDate(value('valid_until'));
      if ((value('valid_from') && !validFrom) || (value('valid_until') && !validUntil) || (validUntil && validFrom && validUntil < validFrom) || (validUntil && !validFrom) || ((validFrom || value('summary') || value('notes')) && !canCreateContractVersion)) { invalid += 1; return; }
      if (normalizedReference) pendingReferences.add(normalizedReference);
      prepared.push({ counterpartyId: matches[0].id, type: contractType, reference, status, validFrom, validUntil, summary: value('summary'), notes: value('notes') || null });
    });
    if (prepared.length === 0) {
      toast.error('Não existem contratos válidos para importar. Ignorados: ' + skipped + '; inválidos: ' + invalid + '.');
      return;
    }
    setCsvContractsImporting(true);
    let imported = 0;
    let failed = 0;
    let contractsCreatedWithoutVersion = 0;
    for (const item of prepared) {
      const { data, error } = await fleetDb.from('fleet_contracts').insert({
        workspace_id: workspace.id,
        counterparty_entity_id: item.counterpartyId,
        contract_type: item.type,
        reference: item.reference,
        status: item.status,
      }).select('id').single();
      if (error || !data?.id) { failed += 1; continue; }
      if (item.validFrom) {
        const { error: versionError } = await fleetDb.from('fleet_contract_versions').insert({
          workspace_id: workspace.id,
          contract_id: data.id,
          version_number: 1,
          valid_from: item.validFrom,
          valid_until: item.validUntil,
          terms: { summary: item.summary || item.type },
          notes: item.notes,
        });
        if (versionError) { failed += 1; contractsCreatedWithoutVersion += 1; continue; }
      }
      imported += 1;
    }
    setCsvContractsImporting(false);
    if (imported > 0) {
      toast.success(imported + ' contratos importados. Ignorados: ' + skipped + '; inválidos: ' + invalid + '; falhas: ' + failed + (contractsCreatedWithoutVersion ? '; contratos criados sem versão: ' + contractsCreatedWithoutVersion : '') + '.');
      await refresh();
      setCsvPreview(null);
      setCsvFileName('');
    } else {
      toast.error('Nenhum contrato foi totalmente importado. Falhas: ' + failed + (contractsCreatedWithoutVersion ? '; contratos criados sem versão: ' + contractsCreatedWithoutVersion : '') + '; ignorados: ' + skipped + '; inválidos: ' + invalid + '.');
    }
  };

  const importFleetAssignmentsFromCsv = async () => {
    if (!workspace?.id || !canManageFleet || !csvPreview) return;
    const normalizeHeader = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en').replace(/[^a-z0-9]/g, '');
    const aliases: Record<string, string[]> = {
      asset: ['activo', 'ativo', 'viatura', 'matricula', 'registration', 'asset', 'referenciainterna'],
      person: ['pessoa', 'nome', 'motorista', 'condutor', 'driver', 'person'],
      starts_at: ['datainicio', 'inicio', 'startsat', 'startdate', 'data'],
      assignment_type: ['tipo', 'tipodeafectacao', 'assignmenttype', 'role'],
    };
    const columns = new Map<string, number>();
    csvPreview.headers.forEach((header, index) => {
      const normalized = normalizeHeader(header);
      for (const [field, names] of Object.entries(aliases)) {
        if (!columns.has(field) && names.includes(normalized)) columns.set(field, index);
      }
    });
    const assetColumn = columns.get('asset');
    const personColumn = columns.get('person');
    const startColumn = columns.get('starts_at');
    if (assetColumn === undefined || personColumn === undefined || startColumn === undefined) {
      toast.error('O CSV de afectações tem de incluir Activo/Matrícula, Pessoa/Motorista e Data de início.');
      return;
    }
    const assetIndex = new Map<string, FleetAsset[]>();
    assets.forEach(asset => {
      [asset.registration_number, asset.internal_reference, asset.display_name].filter(Boolean).forEach(value => {
        const key = value!.trim().toLocaleLowerCase('pt-PT');
        const matches = assetIndex.get(key) ?? [];
        if (!matches.some(match => match.id === asset.id)) assetIndex.set(key, [...matches, asset]);
      });
    });
    const peopleIndex = new Map<string, Person[]>();
    people.forEach(person => {
      const key = person.name.trim().toLocaleLowerCase('pt-PT');
      peopleIndex.set(key, [...(peopleIndex.get(key) ?? []), person]);
    });
    const rows: Record<string, unknown>[] = [];
    let skipped = 0;
    let invalid = 0;
    const seen = new Set<string>();
    const existingAssignmentKeys = new Set(assignments.map(item => [item.asset_id, item.person_entity_id, item.assignment_type, new Date(item.starts_at).toISOString()].join('|')));
    csvPreview.rows.forEach((values, index) => {
      const line = index + 2;
      if (csvPreview.malformedRows.includes(line) || !values.some(value => value.trim())) { skipped += 1; return; }
      const assetKey = (values[assetColumn] ?? '').trim().toLocaleLowerCase('pt-PT');
      const personKey = (values[personColumn] ?? '').trim().toLocaleLowerCase('pt-PT');
      const assetMatches = assetIndex.get(assetKey) ?? [];
      const personMatches = peopleIndex.get(personKey) ?? [];
      const startValue = (values[startColumn] ?? '').trim();
      const startsAtDate = new Date(startValue);
      if (!assetKey || !personKey || assetMatches.length !== 1 || personMatches.length !== 1 || !startValue || Number.isNaN(startsAtDate.getTime())) { invalid += 1; return; }
      const typeValue = columns.has('assignment_type') ? normalizeHeader(values[columns.get('assignment_type')!] ?? '') : '';
      const assignmentType = ['responsavel', 'keeper', 'responsible'].includes(typeValue) ? 'keeper'
        : ['outro', 'other'].includes(typeValue) ? 'other' : 'operator';
      const asset = assetMatches[0];
      const person = personMatches[0];
      const startsAt = startsAtDate.toISOString();
      const key = [asset.id, person.id, assignmentType, startsAt].join('|');
      if (seen.has(key) || existingAssignmentKeys.has(key)) { skipped += 1; return; }
      seen.add(key);
      rows.push({
        workspace_id: workspace.id,
        asset_id: asset.id,
        person_entity_id: person.id,
        assignment_type: assignmentType,
        starts_at: startsAt,
        status: startsAtDate.getTime() > Date.now() ? 'planned' : 'active',
      });
    });
    if (rows.length === 0) {
      toast.error('Não existem afectações válidas para importar. Ignoradas: ' + skipped + '; inválidas: ' + invalid + '.');
      return;
    }
    setCsvImporting(true);
    const { error } = await fleetDb.from('fleet_assignments').insert(rows);
    setCsvImporting(false);
    if (error) {
      toast.error('A importação de afectações não foi concluída: ' + error.message);
      return;
    }
    toast.success(rows.length + ' afectações importadas. Ignoradas: ' + skipped + '; inválidas: ' + invalid + '.');
    await refresh();
    setCsvPreview(null);
    setCsvFileName('');
  };

  const createFleetPerson = async () => {
    if (!workspace?.id || !canManageFleet || !personName.trim()) return;
    const email = personEmail.trim();
    const phone = personPhone.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Indique um endereço de correio electrónico válido.');
      return;
    }
    if (people.some(person => person.name.trim().toLocaleLowerCase('pt-PT') === personName.trim().toLocaleLowerCase('pt-PT'))) {
      toast.error('Já existe uma pessoa com esse nome neste espaço de trabalho.');
      return;
    }
    setPersonSaving(true);
    const { error } = await supabase.from('core_entities').insert({
      workspace_id: workspace.id,
      entity_type: 'person',
      name: personName.trim(),
      email: email || null,
      phone: phone || null,
    });
    setPersonSaving(false);
    if (error) {
      toast.error('Não foi possível registar a pessoa: ' + error.message);
      return;
    }
    toast.success('Pessoa registada.');
    setPersonName('');
    setPersonEmail('');
    setPersonPhone('');
    setPersonDialogOpen(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fleet-people', workspace.id] }),
      queryClient.invalidateQueries({ queryKey: ['core-entities', workspace.id] }),
    ]);
  };

  const importFleetPeopleFromCsv = async () => {
    if (!workspace?.id || !canManageFleet || !csvPreview) return;
    const normalizeHeader = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en').replace(/[^a-z0-9]/g, '');
    const columns = new Map<string, number>();
    const aliases: Record<string, string[]> = {
      name: ['nome', 'name', 'pessoa', 'motorista', 'condutor', 'driver'],
      email: ['email', 'correioeletronico'],
      phone: ['telefone', 'telemovel', 'phone', 'mobile'],
    };
    csvPreview.headers.forEach((header, index) => {
      const normalized = normalizeHeader(header);
      for (const [field, names] of Object.entries(aliases)) {
        if (!columns.has(field) && names.includes(normalized)) columns.set(field, index);
      }
    });
    const nameColumn = columns.get('name');
    if (nameColumn === undefined) {
      toast.error('O CSV tem de incluir uma coluna Nome/Pessoa/Motorista.');
      return;
    }
    const existing = new Set(people.map(person => person.name.trim().toLocaleLowerCase('pt-PT')));
    const seen = new Set<string>();
    const rows: Array<{ workspace_id: string; entity_type: 'person'; name: string; email: string | null; phone: string | null }> = [];
    let skipped = 0;
    let invalid = 0;
    csvPreview.rows.forEach((values, index) => {
      const line = index + 2;
      if (csvPreview.malformedRows.includes(line) || !values.some(value => value.trim())) { skipped += 1; return; }
      const personName = (values[nameColumn] ?? '').trim();
      if (!personName || personName.length > 180) { invalid += 1; return; }
      const key = personName.toLocaleLowerCase('pt-PT');
      if (existing.has(key) || seen.has(key)) { skipped += 1; return; }
      const email = columns.has('email') ? (values[columns.get('email')!] ?? '').trim() : '';
      const phone = columns.has('phone') ? (values[columns.get('phone')!] ?? '').trim() : '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { invalid += 1; return; }
      seen.add(key);
      rows.push({ workspace_id: workspace.id, entity_type: 'person', name: personName, email: email || null, phone: phone || null });
    });
    if (rows.length === 0) {
      toast.error('Não existem pessoas válidas para importar. Ignoradas: ' + skipped + '; inválidas: ' + invalid + '.');
      return;
    }
    setCsvPeopleImporting(true);
    const { error } = await supabase.from('core_entities').insert(rows);
    setCsvPeopleImporting(false);
    if (error) {
      toast.error('A importação de pessoas não foi concluída: ' + error.message);
      return;
    }
    toast.success(rows.length + ' pessoas importadas. Ignoradas: ' + skipped + '; inválidas: ' + invalid + '.');
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fleet-people', workspace.id] }),
      queryClient.invalidateQueries({ queryKey: ['core-entities', workspace.id] }),
    ]);
    setCsvPreview(null);
    setCsvFileName('');
  };

  const importFleetAssetsFromCsv = async () => {
    if (!workspace?.id || !canManageFleet || !csvPreview || !csvAnalysis) return;
    const analysis = analyzeFleetAssetsCsv(csvPreview);
    const nameColumn = analysis.suggestedMapping.display_name;
    if (nameColumn === undefined) {
      toast.error('O CSV tem de incluir uma coluna de designação/nome do activo.');
      return;
    }
    const registrationColumn = analysis.suggestedMapping.registration_number;
    const referenceColumn = analysis.suggestedMapping.internal_reference;
    const makeColumn = analysis.suggestedMapping.make;
    const modelColumn = analysis.suggestedMapping.model;
    const yearColumn = analysis.suggestedMapping.manufacture_year;
    const vinColumn = analysis.suggestedMapping.vin;
    const serialColumn = analysis.suggestedMapping.serial_number;
    const energyColumn = analysis.suggestedMapping.energy_source;
    const counterUnitColumn = analysis.suggestedMapping.counter_unit;
    const existingRegistrations = new Set(assets.map(asset => asset.registration_number?.trim().toLocaleLowerCase('en')).filter(Boolean));
    const existingReferences = new Set(assets.map(asset => asset.internal_reference?.trim().toLocaleLowerCase('en')).filter(Boolean));
    const existingVins = new Set(assets.map(asset => asset.vin?.trim().toUpperCase()).filter(Boolean));
    const existingSerials = new Set(assets.map(asset => asset.serial_number?.trim().toUpperCase()).filter(Boolean));
    const seenRegistrations = new Set<string>();
    const seenReferences = new Set<string>();
    const seenVins = new Set<string>();
    const seenSerials = new Set<string>();
    const rows: Record<string, unknown>[] = [];
    let skipped = 0;
    let invalid = 0;
    for (const line of analysis.validRows) {
      if (analysis.duplicateRows.includes(line)) { skipped += 1; continue; }
      const values = csvPreview.rows[line - 2] ?? [];
      const displayName = values[nameColumn]?.trim() ?? '';
      if (!displayName || displayName.length > 180) { invalid += 1; continue; }
      const registration = registrationColumn === undefined ? '' : (values[registrationColumn] ?? '').trim();
      const reference = referenceColumn === undefined ? '' : (values[referenceColumn] ?? '').trim();
      const normalizedRegistration = registration.toLocaleLowerCase('en');
      const normalizedReference = reference.toLocaleLowerCase('en');
      const vin = vinColumn === undefined ? '' : (values[vinColumn] ?? '').trim().toUpperCase();
      const serialNumber = serialColumn === undefined ? '' : (values[serialColumn] ?? '').trim();
      const normalizedSerial = serialNumber.toUpperCase();
      const energySource = energyColumn === undefined ? '' : (values[energyColumn] ?? '').trim();
      const counterUnit = counterUnitColumn === undefined ? '' : (values[counterUnitColumn] ?? '').trim();
      if (vin.length > 32 || serialNumber.length > 100 || energySource.length > 60 || counterUnit.length > 32) { invalid += 1; continue; }
      if ((normalizedRegistration && (existingRegistrations.has(normalizedRegistration) || seenRegistrations.has(normalizedRegistration))) ||
          (normalizedReference && (existingReferences.has(normalizedReference) || seenReferences.has(normalizedReference))) ||
          (vin && (existingVins.has(vin) || seenVins.has(vin))) ||
          (normalizedSerial && (existingSerials.has(normalizedSerial) || seenSerials.has(normalizedSerial)))) {
        skipped += 1;
        continue;
      }
      let manufactureYear: number | null = null;
      if (yearColumn !== undefined && (values[yearColumn] ?? '').trim()) {
        const parsedYear = Number(values[yearColumn]);
        if (!Number.isInteger(parsedYear) || parsedYear < 1886 || parsedYear > 2200) { invalid += 1; continue; }
        manufactureYear = parsedYear;
      }
      if (normalizedRegistration) seenRegistrations.add(normalizedRegistration);
      if (normalizedReference) seenReferences.add(normalizedReference);
      if (vin) seenVins.add(vin);
      if (normalizedSerial) seenSerials.add(normalizedSerial);
      rows.push({
        workspace_id: workspace.id,
        asset_type: csvAssetType,
        display_name: displayName,
        registration_number: registration || null,
        internal_reference: reference || null,
        make: makeColumn === undefined ? null : (values[makeColumn]?.trim() || null),
        model: modelColumn === undefined ? null : (values[modelColumn]?.trim() || null),
        manufacture_year: manufactureYear,
        vin: vin || null,
        serial_number: serialNumber || null,
        energy_source: energySource || null,
        counter_unit: counterUnit || null,
      });
    }
    if (rows.length === 0) {
      toast.error('Não existem activos válidos para importar. Ignorados: ' + skipped + '; inválidos: ' + invalid + '.');
      return;
    }
    setCsvImporting(true);
    const { error } = await fleetDb.from('fleet_assets').insert(rows);
    setCsvImporting(false);
    if (error) {
      toast.error('A importação não foi concluída: ' + error.message);
      return;
    }
    toast.success(rows.length + ' activos importados. Ignorados: ' + skipped + '; inválidos: ' + invalid + '.');
    setCsvPreview(null);
    setCsvFileName('');
    await refresh();
  };

  const parseManufactureYear = (): number | null | undefined => {
    if (!manufactureYear.trim()) return null;
    const year = Number(manufactureYear);
    if (!Number.isInteger(year) || year < 1886 || year > 2200) {
      toast.error('Indique um ano de fabrico válido, entre 1886 e 2200.');
      return undefined;
    }
    return year;
  };

  const createAsset = async () => {
    if (!workspace?.id || !canManageFleet || !name.trim()) return;
    const year = parseManufactureYear();
    if (year === undefined) return;
    const { data: createdAsset, error } = await fleetDb.from('fleet_assets').insert({
      workspace_id: workspace.id,
      asset_type: assetType,
      display_name: name.trim(),
      registration_number: registration.trim() || null,
      internal_reference: internalReference.trim() || null,
      make: make.trim() || null,
      model: model.trim() || null,
      manufacture_year: year,
      vin: vin.trim().toUpperCase() || null,
      serial_number: serialNumber.trim() || null,
      energy_source: energySource.trim() || null,
      counter_unit: counterUnit.trim() || null,
      notes: notes.trim() || null,
    }).select('id').single();
    if (error || !createdAsset) { toast.error('Não foi possível registar o activo: ' + (error?.message ?? 'Não foi devolvido o identificador do activo.')); return; }
    toast.success('Activo registado.');
    setAssetDialogOpen(false);
    setAssetType('vehicle'); setName(''); setRegistration(''); setInternalReference(''); setMake(''); setModel(''); setManufactureYear(''); setVin(''); setSerialNumber(''); setEnergySource(''); setCounterUnit(''); setNotes('');
    await refresh();
    if (people.length > 0) {
      setAssetId(createdAsset.id);
      setPersonId('');
      setAssignmentType('operator');
      setAssignmentDialogOpen(true);
    } else {
      toast('Activo criado. Registe uma pessoa para poder atribuir-lhe um responsável.');
    }
  };

  const createAssignment = async () => {
    if (!workspace?.id || !canManageFleet || !assetId || !personId) return;
    const { error } = await fleetDb.from('fleet_assignments').insert({
      workspace_id: workspace.id,
      asset_id: assetId,
      person_entity_id: personId,
      assignment_type: assignmentType,
      starts_at: new Date(assignmentStartsAt).toISOString(),
      status: new Date(assignmentStartsAt).getTime() > Date.now() ? 'planned' : 'active',
    });
    if (error) { toast.error('Não foi possível registar a afectação: ' + error.message); return; }
    toast.success(new Date(assignmentStartsAt).getTime() > Date.now() ? 'Afectação futura agendada.' : 'Afectação registada.');
    setAssignmentDialogOpen(false); setAssetId(''); setPersonId('');
    setAssignmentType('operator');
    await refresh();
  };

  const saveAssetDetails = async () => {
    if (!workspace?.id || !canManageFleet || !editingAsset || !name.trim()) return;
    const year = parseManufactureYear();
    if (year === undefined) return;
    const { error } = await fleetDb.from('fleet_assets').update({
      display_name: name.trim(),
      registration_number: registration.trim() || null,
      internal_reference: internalReference.trim() || null,
      make: make.trim() || null,
      model: model.trim() || null,
      manufacture_year: year,
      vin: vin.trim().toUpperCase() || null,
      serial_number: serialNumber.trim() || null,
      energy_source: energySource.trim() || null,
      counter_unit: counterUnit.trim() || null,
      notes: notes.trim() || null,
    }).eq('id', editingAsset.id).eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível guardar o activo: ' + error.message); return; }
    toast.success('Ficha do activo actualizada.');
    setEditingAsset(null); setName(''); setRegistration(''); setInternalReference(''); setMake(''); setModel(''); setManufactureYear(''); setVin(''); setSerialNumber(''); setEnergySource(''); setCounterUnit(''); setNotes('');
    await refresh();
  };

  const openAssetEditor = (asset: FleetAsset) => {
    setEditingAsset(asset);
    setName(asset.display_name);
    setRegistration(asset.registration_number ?? '');
    setInternalReference(asset.internal_reference ?? '');
    setMake(asset.make ?? '');
    setModel(asset.model ?? '');
    setManufactureYear(asset.manufacture_year ? String(asset.manufacture_year) : '');
    setVin(asset.vin ?? '');
    setSerialNumber(asset.serial_number ?? '');
    setEnergySource(asset.energy_source ?? '');
    setCounterUnit(asset.counter_unit ?? '');
    setNotes(asset.notes ?? '');
  };

  const updateAssetStatus = async (asset: FleetAsset, status: 'active' | 'inactive' | 'maintenance' | 'archived') => {
    if (!workspace?.id || !canManageFleet || asset.status === status) return;
    if (status !== 'active' && assignments.some(item => item.asset_id === asset.id && item.status === 'active')) {
      toast.error('Termine primeiro as afectações activas deste activo.');
      return;
    }
    const { error } = await fleetDb.from('fleet_assets')
      .update({ status })
      .eq('id', asset.id)
      .eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível actualizar o estado do activo: ' + error.message); return; }
    toast.success('Estado do activo actualizado.');
    await refresh();
  };

  const startAssignment = async (assignment: FleetAssignment) => {
    if (!workspace?.id || !canManageFleet || assignment.status !== 'planned') return;
    if (new Date(assignment.starts_at).getTime() > Date.now()) {
      toast.error('A data de início desta afectação ainda não foi atingida.');
      return;
    }
    const { error } = await fleetDb.from('fleet_assignments')
      .update({ status: 'active' })
      .eq('id', assignment.id)
      .eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível activar a afectação: ' + error.message); return; }
    toast.success('Afectação activada.');
    await refresh();
  };

  const endAssignment = async (assignment: FleetAssignment) => {
    if (!workspace?.id || !canManageFleet || assignment.status !== 'active') return;
    const { error } = await fleetDb.from('fleet_assignments')
      .update({ status: 'ended', ends_at: new Date().toISOString() })
      .eq('id', assignment.id)
      .eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível terminar a afectação: ' + error.message); return; }
    toast.success('Afectação terminada.');
    await refresh();
  };

  const cancelAssignment = async (assignment: FleetAssignment) => {
    if (!workspace?.id || !canManageFleet || assignment.status !== 'planned') return;
    const { error } = await fleetDb.from('fleet_assignments')
      .update({ status: 'cancelled' })
      .eq('id', assignment.id)
      .eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível cancelar a afectação: ' + error.message); return; }
    toast.success('Afectação agendada cancelada.');
    await refresh();
  };

  const createSource = async () => {
    if (!workspace?.id || !canManageFleet || !sourceLabel.trim() || !sourceReportType.trim()) return;
    const { error } = await fleetDb.from('fleet_sources').insert({
      workspace_id: workspace.id,
      provider: sourceProvider,
      source_label: sourceLabel.trim(),
      report_type: sourceReportType.trim(),
      status: 'active',
    });
    if (error) { toast.error('Não foi possível registar a fonte: ' + error.message); return; }
    toast.success('Fonte registada.');
    setSourceDialogOpen(false); setSourceLabel(''); setSourceReportType('');
    await refresh();
  };

  const toggleSourceStatus = async (source: FleetSource) => {
    if (!workspace?.id || !canManageFleet) return;
    const nextStatus = source.status === 'active' ? 'inactive' : 'active';
    const { error } = await fleetDb.from('fleet_sources')
      .update({ status: nextStatus })
      .eq('id', source.id)
      .eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível actualizar a fonte: ' + error.message); return; }
    toast.success(nextStatus === 'active' ? 'Fonte activada.' : 'Fonte desactivada.');
    await refresh();
  };

  const createContract = async () => {
    if (!workspace?.id || !canManageFleet || !counterpartyId || !contractType.trim() || !initialVersionFrom || !initialVersionSummary.trim()) return;
    if (initialVersionUntil && initialVersionUntil < initialVersionFrom) { toast.error('A data final não pode ser anterior à data inicial.'); return; }
    const hasRevenue = !!initialRevenueDescription.trim() || !!initialRevenueAmount.trim();
    if (hasRevenue && (!initialRevenueDescription.trim() || !initialRevenueAmount.trim() || !initialRevenueAssetCode.trim())) {
      toast.error('Para registar uma condição de receita, indique descrição, montante e activo financeiro.'); return;
    }
    const amount = hasRevenue ? Number(initialRevenueAmount.replace(',', '.')) : null;
    if (hasRevenue && (!Number.isFinite(amount) || (amount ?? 0) <= 0)) { toast.error('Indique um montante válido superior a zero.'); return; }
    const { data: contract, error } = await fleetDb.from('fleet_contracts').insert({
      workspace_id: workspace.id,
      counterparty_entity_id: counterpartyId,
      contract_type: contractType.trim(),
      reference: contractReference.trim() || null,
      status: 'draft',
    }).select('id').single();
    if (error || !contract?.id) { toast.error('Não foi possível registar o contrato: ' + (error?.message ?? 'Identificador não devolvido.')); return; }
    const terms = {
      summary: initialVersionSummary.trim(),
      ...(hasRevenue ? { revenue: { description: initialRevenueDescription.trim(), amount, asset_code: initialRevenueAssetCode.trim().toUpperCase(), due_date: initialRevenueDueDate || null } } : {}),
    };
    const { error: versionError } = await fleetDb.from('fleet_contract_versions').insert({
      workspace_id: workspace.id, contract_id: contract.id, version_number: 1,
      valid_from: initialVersionFrom, valid_until: initialVersionUntil || null,
      terms, notes: null,
    });
    if (versionError) { toast.error('Contrato criado como rascunho, mas não foi possível guardar a versão inicial: ' + versionError.message); await refresh(); return; }
    toast.success(hasRevenue ? 'Contrato e condições económicas guardados como rascunho. O recebível será criado quando activar o contrato.' : 'Contrato e versão inicial guardados como rascunho.');
    setContractDialogOpen(false); setCounterpartyId(''); setContractType(''); setContractReference('');
    setInitialVersionFrom(fleetLocalDate(new Date())); setInitialVersionUntil(''); setInitialVersionSummary('');
    setInitialRevenueDescription(''); setInitialRevenueAmount(''); setInitialRevenueAssetCode('EUR'); setInitialRevenueDueDate('');
    await refresh();
  };

  const openContractEditor = (contract: FleetContract) => {
    setEditingContract(contract);
    setCounterpartyId(contract.counterparty_entity_id);
    setContractType(contract.contract_type);
    setContractReference(contract.reference ?? '');
    setContractDialogOpen(true);
  };

  const saveContractDetails = async () => {
    if (!workspace?.id || !canManageFleet || !editingContract || !counterpartyId || !contractType.trim()) return;
    const { error } = await fleetDb.from('fleet_contracts').update({
      counterparty_entity_id: counterpartyId,
      contract_type: contractType.trim(),
      reference: contractReference.trim() || null,
    }).eq('id', editingContract.id).eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível actualizar o contrato: ' + error.message); return; }
    toast.success('Identificação do contrato actualizada. O histórico de versões foi preservado.');
    setContractDialogOpen(false); setEditingContract(null); setCounterpartyId(''); setContractType(''); setContractReference('');
    await refresh();
  };

  const updateContractStatus = async (contract: FleetContract, status: 'draft' | 'active' | 'expired' | 'terminated' | 'archived') => {
    if (!workspace?.id || !canManageFleet || contract.status === status) return;
    const initialRevenueVersion = status === 'active' ? contractVersions.find(version => version.contract_id === contract.id && version.terms?.revenue) : undefined;
    if (initialRevenueVersion?.terms?.revenue && !canCreateContractRevenue) {
      toast.error('Este contrato tem uma condição de receita. A activação exige também permissões de gestão na Tesouraria.');
      return;
    }
    const { error } = await fleetDb.from('fleet_contracts').update({ status }).eq('id', contract.id).eq('workspace_id', workspace.id);
    if (error) { toast.error('Não foi possível actualizar o estado do contrato: ' + error.message); return; }
    if (status === 'active') {
      const revenue = initialRevenueVersion?.terms?.revenue;
      if (initialRevenueVersion && revenue && canCreateContractRevenue) {
        const alreadyCreated = contractRevenueQuery.data?.some(item => item.contract_version_id === initialRevenueVersion.id);
        if (!alreadyCreated) {
          const { error: revenueError } = await fleetDb.from('fleet_contract_revenue_commitments').insert({
            workspace_id: workspace.id, contract_id: contract.id, contract_version_id: initialRevenueVersion.id,
            description: revenue.description, amount: revenue.amount, asset_code: revenue.asset_code, due_date: revenue.due_date,
          });
          if (revenueError) toast.error('Contrato activado, mas o recebível não foi criado: ' + revenueError.message);
          else toast.success('Contrato activado e compromisso criado na Tesouraria. Não foi registado qualquer recebimento.');
        } else toast.success('Estado do contrato actualizado; o compromisso já existe na Tesouraria.');
      } else toast.success('Contrato activado.');
    } else toast.success('Estado do contrato actualizado.');
    await refresh();
  };

  const createContractVersion = async () => {
    if (!workspace?.id || !canCreateContractVersion || !versionContractId || !versionValidFrom || !versionSummary.trim()) return;
    const startDate = new Date(versionValidFrom + 'T00:00:00');
    if (Number.isNaN(startDate.getTime())) {
      toast.error('Indique uma data de início de vigência válida.');
      return;
    }
    if (versionValidUntil) {
      const endDate = new Date(versionValidUntil + 'T00:00:00');
      if (Number.isNaN(endDate.getTime()) || endDate < startDate) {
        toast.error('A data final não pode ser anterior à data inicial.');
        return;
      }
    }
    const nextVersion = Math.max(0, ...contractVersions.filter(item => item.contract_id === versionContractId).map(item => item.version_number)) + 1;
    const { error } = await fleetDb.from('fleet_contract_versions').insert({
      workspace_id: workspace.id,
      contract_id: versionContractId,
      version_number: nextVersion,
      valid_from: versionValidFrom,
      valid_until: versionValidUntil || null,
      terms: { summary: versionSummary.trim() },
      notes: versionNotes.trim() || null,
    });
    if (error) { toast.error('Não foi possível registar a versão: ' + error.message); return; }
    toast.success('Versão contratual registada.');
    setVersionDialogOpen(false); setVersionContractId(''); setVersionSummary(''); setVersionNotes(''); setVersionValidUntil('');
    await refresh();
  };

  const createContractEconomicComponent = async () => {
    if (!workspace?.id || !canCreateContractVersion || !economicVersionId || !economicDescription.trim()
      || !economicValue.trim() || !economicAssetCode.trim() || !economicValidFrom) return;
    const value = Number(economicValue.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Indique um montante ou uma taxa válida superior a zero.');
      return;
    }
    const version = contractVersions.find(item => item.id === economicVersionId);
    if (!version) { toast.error('A versão contratual já não está disponível.'); return; }
    if (economicValidFrom < version.valid_from
      || (version.valid_until && (!economicValidUntil || economicValidUntil > version.valid_until))
      || (economicValidUntil && economicValidUntil < economicValidFrom)) {
      toast.error('A vigência do componente tem de estar contida na vigência da versão contratual.');
      return;
    }
    if (['fixed_fee', 'fixed_remuneration'].includes(economicKind) && economicBasis !== 'fixed_amount') {
      toast.error('Rendas e remunerações fixas exigem uma base de montante fixo.');
      return;
    }
    if (['percentage', 'revenue_share'].includes(economicKind)
      && (!['gross_revenue', 'net_revenue'].includes(economicBasis) || value > 100)) {
      toast.error('A percentagem exige uma base de receita e um valor entre 0 e 100.');
      return;
    }
    setEconomicSaving(true);
    try {
      const isFixed = economicBasis === 'fixed_amount';
      const { error } = await fleetDb.from('fleet_contract_economic_components').insert({
        workspace_id: workspace.id, contract_id: version.contract_id, contract_version_id: version.id,
        description: economicDescription.trim(), component_kind: economicKind,
        settlement_direction: economicDirection, calculation_basis: economicBasis,
        fixed_amount: isFixed ? value : null, rate: isFixed ? null : value,
        asset_code: economicAssetCode.trim().toUpperCase(), periodicity: economicPeriodicity,
        valid_from: economicValidFrom, valid_until: economicValidUntil || null,
      });
      if (error) throw error;
      toast.success('Condição económica registada. Não foi calculada qualquer liquidação.');
      setEconomicDialogOpen(false); setEconomicVersionId(''); setEconomicDescription(''); setEconomicValue('');
      await queryClient.invalidateQueries({ queryKey: ['fleet-contract-economic-components', workspace.id] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registar a condição económica.');
    } finally { setEconomicSaving(false); }
  };

  const createContractRevenueCommitment = async () => {
    if (!workspace?.id || !canCreateContractRevenue || !revenueVersionId || !revenueDescription.trim()
      || !revenueAmount.trim() || !revenueAssetCode.trim()) return;
    const amount = Number(revenueAmount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Indique um montante válido superior a zero.');
      return;
    }
    setRevenueSaving(true);
    try {
      const version = contractVersions.find(item => item.id === revenueVersionId);
      if (!version) throw new Error('A versão contratual seleccionada já não está disponível.');
      const { error } = await fleetDb.from('fleet_contract_revenue_commitments').insert({
        workspace_id: workspace.id,
        contract_id: version.contract_id,
        contract_version_id: version.id,
        description: revenueDescription.trim(),
        amount,
        asset_code: revenueAssetCode.trim().toUpperCase(),
        due_date: revenueDueDate || null,
      });
      if (error) throw error;
      toast.success('Compromisso criado na Tesouraria. Ainda não foi registado qualquer recebimento.');
      setRevenueDialogOpen(false);
      setRevenueVersionId('');
      setRevenueDescription('');
      setRevenueAmount('');
      setRevenueAssetCode('');
      setRevenueDueDate('');
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível criar o compromisso.');
    } finally {
      setRevenueSaving(false);
    }
  };

  const getPersonName = (id: string) => people.find(person => person.id === id)?.name ?? 'Pessoa não encontrada';
  const assetName = (id: string) => assets.find(asset => asset.id === id)?.display_name ?? 'Activo não encontrado';
  const exportSources = () => {
    if (!canExportFleet || sourcesQuery.isLoading || sourcesQuery.isError) {
      toast.error('Não foi possível confirmar os dados e a permissão de exportação.');
      return;
    }
    const providerNames: Record<FleetSource['provider'], string> = {
      uber_fleet_portal: 'Uber Fleet Portal',
      bolt_fleet_portal: 'Bolt Fleet Portal',
      manual: 'Registo manual',
      other: 'Outra fonte',
    };
    const statusNames = { active: 'Activa', inactive: 'Inactiva' };
    const cell = (value: unknown) => {
      let text = value == null ? '' : String(value);
      if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = sources.map(source => [
      providerNames[source.provider], source.source_label, source.report_type,
      statusNames[source.status], new Date(source.created_at).toLocaleString('pt-PT'),
    ]);
    const csv = '\uFEFF' + [['Plataforma', 'Designação', 'Tipo de relatório', 'Estado', 'Registada em'], ...rows]
      .map(row => row.map(cell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fkt-fleet-fontes-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportContracts = () => {
    if (!canExportFleet || contractsQuery.isError || counterpartiesQuery.isError) {
      toast.error('Não foi possível confirmar os dados e a permissão de exportação.');
      return;
    }
    const columns = ['Tipo de contrato', 'Contraparte', 'Referência', 'Estado', 'Registado em'];
    const escapeCell = (value: unknown) => {
      let text = value == null ? '' : String(value);
      if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const statusNames: Record<string, string> = {
      draft: 'Rascunho', active: 'Activo', expired: 'Expirado',
      terminated: 'Terminado', archived: 'Arquivado',
    };
    const rows = filteredContracts.map(contract => [
      contract.contract_type,
      counterpartyName(contract.counterparty_entity_id),
      contract.reference ?? '',
      statusNames[contract.status] ?? contract.status,
      new Date(contract.created_at).toLocaleString('pt-PT'),
    ]);
    const csv = '\uFEFF' + [columns, ...rows].map(row => row.map(escapeCell).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fkt-fleet-contratos-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportContractVersions = () => {
    if (!canExportFleet || !canViewContractVersions || contractVersionsQuery.isError || contractsQuery.isError || counterpartiesQuery.isError) {
      toast.error('Não foi possível confirmar os dados e a permissão de exportação.');
      return;
    }
    const columns = ['Contrato', 'Contraparte', 'Referência', 'Versão', 'Válida desde', 'Válida até', 'Resumo das condições', 'Notas'];
    const escapeCell = (value: unknown) => {
      let text = value == null ? '' : String(value);
      if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = filteredContractVersions.map(version => {
      const contract = contracts.find(item => item.id === version.contract_id);
      return [
        contract?.contract_type ?? 'Contrato não encontrado',
        contract ? counterpartyName(contract.counterparty_entity_id) : '',
        contract?.reference ?? '',
        version.version_number,
        version.valid_from,
        version.valid_until ?? '',
        version.terms?.summary ?? '',
        version.notes ?? '',
      ];
    });
    const csv = '\uFEFF' + [columns, ...rows].map(row => row.map(escapeCell).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fkt-fleet-versoes-contratuais-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportAssignments = () => {
    if (!canExportFleet || assignmentsQuery.isError || assetsQuery.isError || peopleQuery.isError) {
      toast.error('Não foi possível confirmar os dados e a permissão de exportação.');
      return;
    }
    const columns = ['Pessoa', 'Activo', 'Tipo de afectação', 'Início', 'Fim', 'Estado'];
    const escapeCell = (value: unknown) => {
      let text = value == null ? '' : String(value);
      if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = filteredAssignments.map(item => [
      getPersonName(item.person_entity_id),
      assetName(item.asset_id),
      item.assignment_type === 'operator' ? 'Condutor / operador' : item.assignment_type === 'keeper' ? 'Responsável' : 'Outra afectação',
      new Date(item.starts_at).toLocaleString('pt-PT'),
      item.ends_at ? new Date(item.ends_at).toLocaleString('pt-PT') : '',
      item.status === 'active' ? 'Activa' : item.status === 'planned' ? 'Agendada' : item.status === 'ended' ? 'Terminada' : 'Cancelada',
    ]);
    const csv = '\uFEFF' + [columns, ...rows].map(row => row.map(escapeCell).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fkt-fleet-afectacoes-filtradas-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportAssetRegister = () => {
    if (!canExportFleet || assetsQuery.isError || assignmentsQuery.isError || peopleQuery.isError) {
      toast.error('Não foi possível confirmar os dados e a permissão de exportação.');
      return;
    }
    const rows = filteredAssets.map(asset => ({
      display_name: asset.display_name,
      registration_number: asset.registration_number,
      internal_reference: asset.internal_reference,
      asset_type: asset.asset_type,
      make: asset.make,
      model: asset.model,
      manufacture_year: asset.manufacture_year,
      vin: asset.vin,
      serial_number: asset.serial_number,
      energy_source: asset.energy_source,
      counter_unit: asset.counter_unit,
      status: statusLabels[asset.status],
      assigned_people: activeAssignments
        .filter(assignment => assignment.asset_id === asset.id)
        .map(assignment => getPersonName(assignment.person_entity_id)),
    }));
    const csv = buildFleetAssetsCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fkt-fleet-activos-filtrados-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };


  if (!workspace) return <p className="text-sm text-muted-foreground">Seleccione um espaço de trabalho para utilizar o FKT Frotas.</p>;
  if (!activeModules.includes('fleet')) return <p className="text-sm text-muted-foreground">O FKT Frotas ainda não está activado neste espaço de trabalho.</p>;
  if (viewCapabilityQuery.isLoading || manageCapabilityQuery.isLoading || economicsCapabilityQuery.isLoading) return <QueryState loading>{null}</QueryState>;
  if (viewCapabilityQuery.isError || manageCapabilityQuery.isError || economicsCapabilityQuery.isError) return <QueryState error="Não foi possível confirmar as permissões do FKT Frotas." onRetry={() => { void Promise.all([viewCapabilityQuery.refetch(), manageCapabilityQuery.refetch(), economicsCapabilityQuery.refetch()]); }}>{null}</QueryState>;
  if (!canViewFleet) return <p className="text-sm text-muted-foreground">Não tem permissões de consulta do FKT Frotas neste workspace.</p>;

  return (
    <DashboardPageContainer>
      <PageHeader
        title="FKT Frotas"
        description="Activos, pessoas e afectações operacionais num único espaço de trabalho."
      />
      {canManageFleet && (
        <div className="flex justify-end">
          <Button asChild variant="outline" size="sm">
            <Link to="/fleet/portal"><Users className="mr-2 h-4 w-4" />Portal do Motorista</Link>
          </Button>
        </div>
      )}

      <div className="space-y-6">
      {canViewEconomics && activeArea === 'imports' && <section className="space-y-3 rounded-lg border p-4">
        <DashboardSectionTitle >Relatórios financeiros registados</DashboardSectionTitle>
        <QueryState
          loading={importBatchesQuery.isLoading}
          error={importBatchesQuery.isError ? 'Não foi possível carregar os relatórios registados.' : null}
          empty={(importBatchesQuery.data ?? []).length === 0}
          emptyMessage="Ainda não existem relatórios financeiros registados."
          onRetry={() => { void importBatchesQuery.refetch(); }}
          skeletonRows={2}
        >
          <div className="space-y-2">{(importBatchesQuery.data ?? []).slice(0, 10).map(batch => {
            const source = sources.find(item => item.id === batch.source_id);
            const expanded = expandedImportBatchId === batch.id;
            return <div key={batch.id} className="space-y-2 rounded-md border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><p className="text-sm font-medium">{batch.file_name}</p><p className="text-xs text-muted-foreground">{source?.source_label ?? 'Fonte não disponível'} · {batch.provider_report_type} · {batch.total_rows} linhas · {batch.rejected_rows} rejeitadas/duplicadas · {new Date(batch.created_at).toLocaleString('pt-PT')}</p></div>
                <div className="flex items-center gap-2"><Badge variant={batch.status === 'ready_for_review' ? 'secondary' : batch.status === 'partially_rejected' ? 'outline' : batch.status === 'rejected' ? 'destructive' : 'outline'}>{batch.status === 'ready_for_review' ? 'Aguarda revisão' : batch.status === 'partially_rejected' ? 'Revisão parcial' : batch.status === 'rejected' ? 'Rejeitado' : batch.status}</Badge><Button size="sm" variant="outline" onClick={() => setExpandedImportBatchId(expanded ? null : batch.id)}>{expanded ? 'Fechar linhas' : 'Ver linhas'}</Button></div>
              </div>
              {expanded && <div className="space-y-2 border-t pt-3">
                {importCalculationsQuery.isLoading && <QueryState loading skeletonRows={1}>{null}</QueryState>}
                {importCalculationsQuery.isError && <QueryState error="Não foi possível carregar os cálculos associados a este relatório." onRetry={() => { void importCalculationsQuery.refetch(); }}>{null}</QueryState>}
                <QueryState
                  loading={importRowsQuery.isLoading}
                  error={importRowsQuery.isError ? 'Não foi possível consultar as linhas deste relatório.' : null}
                  empty={(importRowsQuery.data ?? []).length === 0}
                  emptyMessage="Este lote não tem linhas disponíveis para consulta."
                  onRetry={() => { void importRowsQuery.refetch(); }}
                  skeletonRows={2}
                >
                  <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead><tr className="border-b text-muted-foreground"><th className="py-2 pr-3">Linha</th><th className="py-2 pr-3">Referência</th><th className="py-2 pr-3">Estado</th><th className="py-2 pr-3">Mapeamento</th><th className="py-2">Campos mapeados e observações</th><th className="py-2">Decisão</th></tr></thead><tbody>{(importRowsQuery.data ?? []).map(row => <tr key={row.id} className="border-b align-top"><td className="py-2 pr-3 tabular-nums">{row.source_row_number}</td><td className="py-2 pr-3">{row.source_record_key ?? '—'}</td><td className="py-2 pr-3">{row.row_status === 'pending' ? 'Pendente' : row.row_status === 'accepted' ? 'Aceite' : row.row_status === 'rejected' ? 'Rejeitada' : row.row_status === 'duplicate' ? 'Duplicada' : row.row_status}</td><td className="py-2 pr-3">{row.mapping_status}</td><td className="py-2">{Object.entries(row.source_payload?.mapped_fields ?? {}).filter(([field]) => field !== 'person_or_item').map(([field, value]) => <div key={field}><span className="text-muted-foreground">{field}:</span> {value || '—'}</div>)}{(row.warnings ?? []).map((warning, index) => <p key={index} className="text-amber-700">{warning}</p>)}</td><td className="py-2"><div className="flex flex-col items-start gap-2">
                    {row.row_status === 'pending' && canManageFleet && <div className="flex flex-wrap gap-1"><Button size="sm" onClick={() => void decideImportRow(row, 'accept')} disabled={reviewSaving}>Aceitar</Button><Button size="sm" variant="outline" onClick={() => { setReviewTarget(row); setReviewReason(''); }} disabled={reviewSaving}>Rejeitar</Button></div>}
                    {row.row_status === 'accepted' && canManageFleet && canViewEconomics && <div className="flex flex-wrap items-center gap-1">
                      <Select value={calculationComponentByRow[row.id] ?? ''} onValueChange={value => setCalculationComponentByRow(current => ({ ...current, [row.id]: value }))}>
                        <SelectTrigger className="h-8 min-w-[180px]"><SelectValue placeholder="Condição contratual" /></SelectTrigger>
                        <SelectContent>{(contractEconomicComponentsQuery.data ?? []).filter(component => ['percentage','revenue_share'].includes(component.component_kind) && ['gross_revenue','net_revenue'].includes(component.calculation_basis)).map(component => <SelectItem key={component.id} value={component.id}>{component.description} · {component.rate}%</SelectItem>)}</SelectContent>
                      </Select>
                      <Button size="sm" variant="outline" onClick={() => void calculateImportRow(row)} disabled={calculationSavingRowId === row.id || !calculationComponentByRow[row.id]}>{calculationSavingRowId === row.id ? 'A calcular…' : 'Calcular'}</Button>
                    </div>}
                    {(importCalculationsQuery.data ?? []).filter(item => item.import_row_id === row.id).map(item => <div key={item.id} className="flex flex-col items-start gap-1 text-xs text-muted-foreground">
                      <p>{Number(item.calculated_amount).toLocaleString('pt-PT')} {item.asset_code} · {item.settlement_direction === 'receivable' ? 'A receber' : 'A pagar'} · {item.status === 'pending_review' ? 'Pendente de revisão' : item.status === 'approved' ? 'Aprovado · compromisso Tesouraria criado' : 'Rejeitado'}</p>
                      {item.status === 'pending_review' && canManageFleet && canViewEconomics && <div className="flex gap-1">
                        <Button size="sm" onClick={() => void reviewImportCalculation(item, 'approve')} disabled={calculationSavingRowId === row.id || !canManageFinanceItems}>Aprovar e enviar à Tesouraria</Button>
                        <Button size="sm" variant="outline" onClick={() => void reviewImportCalculation(item, 'reject')} disabled={calculationSavingRowId === row.id}>Rejeitar</Button>
                      </div>}
                    </div>)}
                  </div></td></tr>)}</tbody></table></div>
                </QueryState>
              </div>}
            </div>;
          })}</div>
        </QueryState>
      </section>}
      {activeArea === 'overview' && <>
      <section aria-label="Percurso de demonstração do FKT Frotas" className="rounded-lg border p-4 space-y-3">
        <div>
          <DashboardSectionTitle >Demonstração guiada</DashboardSectionTitle>
          <p className="text-sm text-muted-foreground">Percurso recomendado para apresentar o controlo de uma frota, desde o registo até à prevenção de manutenção.</p>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <li className="rounded-md bg-muted/40 p-3"><p className="text-sm font-medium">1. Registar um activo</p><p className="mt-1 text-xs text-muted-foreground">Identificação, matrícula, referência e características.</p><a className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href="#fleet-assets">Ver activos</a></li>
          <li className="rounded-md bg-muted/40 p-3"><p className="text-sm font-medium">2. Registar pessoas e afectações</p><p className="mt-1 text-xs text-muted-foreground">Associar condutores ou responsáveis aos activos.</p><a className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href="#fleet-assignments">Ver afectações</a></li>
          <li className="rounded-md bg-muted/40 p-3"><p className="text-sm font-medium">3. Construir o histórico</p><p className="mt-1 text-xs text-muted-foreground">Registar ocorrências, leituras do contador do activo e custos autorizados.</p><a className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href="#fleet-events">Ver histórico operacional</a></li>
          <li className="rounded-md bg-muted/40 p-3"><p className="text-sm font-medium">4. Planear manutenção</p><p className="mt-1 text-xs text-muted-foreground">Definir prazos por data ou leitura do contador e acompanhar atrasos.</p><a className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href="#fleet-maintenance">Ver manutenção planeada</a></li>
          <li className="rounded-md bg-muted/40 p-3"><p className="text-sm font-medium">5. Controlar contratos</p><p className="mt-1 text-xs text-muted-foreground">Manter contraparte, referência e versões de vigência.</p><a className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href="#fleet-contracts">Ver contratos</a></li>
          <li className="rounded-md bg-muted/40 p-3"><p className="text-sm font-medium">6. Rever alertas</p><p className="mt-1 text-xs text-muted-foreground">Confirmar intervenções em atraso, próximas e contratos a terminar.</p><a className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline" href="#fleet-alerts">Ver alertas</a></li>
        </ol>
        <p className="text-xs text-muted-foreground">Para uma demonstração segura, utilize um workspace isolado e os exemplos CSV identificados como fictícios. Não misture esses dados com registos reais.</p>
      </section>

      <section id="fleet-alerts" aria-label="Alertas operacionais" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><DashboardSectionTitle >Alertas operacionais</DashboardSectionTitle><p className="text-xs text-muted-foreground">Manutenções e contratos a exigir atenção nos próximos 30 dias.</p></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Manutenções em atraso</p><p className="mt-1 text-2xl font-semibold">{maintenanceSummaryQuery.isError || odometerSummaryQuery.isError ? '—' : maintenanceSummaryQuery.isLoading || odometerSummaryQuery.isLoading ? '…' : overdueMaintenance.length}</p><p className="text-xs text-muted-foreground">Por data ou leitura do contador</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Manutenções nos próximos 30 dias</p><p className="mt-1 text-2xl font-semibold">{maintenanceSummaryQuery.isError ? '—' : maintenanceSummaryQuery.isLoading ? '…' : upcomingMaintenance.length}</p><p className="text-xs text-muted-foreground">Intervenções planeadas por data</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Contratos a terminar em 30 dias</p><p className="mt-1 text-2xl font-semibold">{!canViewContractVersions || contractVersionsQuery.isError ? '—' : contractVersionsQuery.isLoading ? '…' : expiringContractCount}</p><p className="text-xs text-muted-foreground">{!canViewContractVersions ? 'Sem permissão para consultar versões' : 'Versões actualmente em vigor'}</p></CardContent></Card>
        </div>
        {(maintenanceSummaryQuery.isError || odometerSummaryQuery.isError || (canViewContractVersions && contractVersionsQuery.isError)) && <QueryState
          error="Não foi possível actualizar todos os alertas operacionais. Os indicadores afectados são apresentados sem valores presumidos."
          onRetry={() => { void Promise.all([
            maintenanceSummaryQuery.refetch(),
            odometerSummaryQuery.refetch(),
            ...(canViewContractVersions ? [contractVersionsQuery.refetch()] : []),
          ]); }}
        >{null}</QueryState>}
        {!maintenanceSummaryQuery.isError && !odometerSummaryQuery.isError && !maintenanceSummaryQuery.isLoading && !odometerSummaryQuery.isLoading && overdueMaintenance.length > 0 && <div className="rounded-lg border border-destructive/30 p-3"><p className="text-sm font-medium">Manutenções que exigem atenção</p><ul className="mt-2 space-y-1 text-sm">{overdueMaintenance.slice(0, 5).map(plan => <li key={plan.id}>{assets.find(asset => asset.id === plan.asset_id)?.display_name ?? 'Activo'} — {plan.title}{plan.due_date && plan.due_date < todayFleet ? ' · Data ultrapassada' : ''}{plan.due_odometer !== null && latestFleetOdometer.has(plan.asset_id) && latestFleetOdometer.get(plan.asset_id)! >= Number(plan.due_odometer) ? ' · Odómetro atingido' : ''}</li>)}</ul></div>}
        {!maintenanceSummaryQuery.isError && !maintenanceSummaryQuery.isLoading && upcomingMaintenance.length > 0 && <div className="rounded-lg border p-3"><p className="text-sm font-medium">Próximas intervenções</p><ul className="mt-2 space-y-1 text-sm">{upcomingMaintenance.slice(0, 5).map(plan => <li key={plan.id}>{fleetDisplayDate(plan.due_date!)} · {assets.find(asset => asset.id === plan.asset_id)?.display_name ?? 'Activo'} — {plan.title}</li>)}</ul></div>}
        {canViewContractVersions && !contractVersionsQuery.isError && !contractVersionsQuery.isLoading && expiringContractCount > 0 && <div className="rounded-lg border p-3"><p className="text-sm font-medium">Contratos a terminar</p><ul className="mt-2 space-y-1 text-sm">{Array.from(new Set(contractVersions.filter(version => version.valid_from <= todayFleet && version.valid_until !== null && version.valid_until >= todayFleet && version.valid_until <= maintenanceAlertThrough).map(version => version.contract_id))).slice(0, 5).map(contractId => { const contract = contracts.find(item => item.id === contractId); const version = contractVersions.filter(item => item.contract_id === contractId && item.valid_from <= todayFleet && item.valid_until !== null && item.valid_until >= todayFleet).sort((a, b) => b.version_number - a.version_number)[0]; return <li key={contractId}>{version?.valid_until ? fleetDisplayDate(version.valid_until) : ''} · {contract?.contract_type ?? 'Contrato'}{contract?.reference ? ' · ' + contract.reference : ''}</li>; })}</ul></div>}
      </section>

      </>}

      {activeArea === 'imports' && <>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><DashboardSectionTitle >Fontes de actividade</DashboardSectionTitle><div className="flex items-center gap-2">{canExportFleet && <Button size="sm" variant="outline" onClick={exportSources} disabled={sourcesQuery.isLoading || sourcesQuery.isError}><Download className="mr-2 h-4 w-4" />Exportar fontes</Button>}{canManageFleet && <Button size="sm" variant="outline" onClick={() => setSourceDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Registar fonte</Button>}</div></div>
        <QueryState
          loading={sourcesQuery.isLoading}
          error={sourcesQuery.isError ? 'Não foi possível carregar as fontes.' : null}
          empty={sources.length === 0}
          emptyMessage="Ainda não existem fontes registadas. Pode configurar uma plataforma ou uma origem manual."
          onRetry={() => { void sourcesQuery.refetch(); }}
          skeletonRows={2}
        >
          <div className="space-y-2">{sources.map(source => <Card key={source.id}><CardContent className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="font-medium">{source.source_label}</p><p className="text-sm text-muted-foreground">{source.provider === 'uber_fleet_portal' ? 'Uber Fleet Portal' : source.provider === 'bolt_fleet_portal' ? 'Bolt Fleet Portal' : source.provider === 'manual' ? 'Registo manual' : 'Outra fonte'} · {source.report_type}</p></div><div className="flex items-center gap-2"><Badge variant={source.status === 'active' ? 'secondary' : 'outline'}>{source.status === 'active' ? 'Activa' : 'Inactiva'}</Badge>{canManageFleet && <Button size="sm" variant="outline" onClick={() => void toggleSourceStatus(source)} aria-label={(source.status === 'active' ? 'Desactivar ' : 'Activar ') + source.source_label}><Power className="mr-1 h-3.5 w-3.5" />{source.status === 'active' ? 'Desactivar' : 'Activar'}</Button>}</div></CardContent></Card>)}</div>
        </QueryState>
      </section>

      <section className="space-y-3 rounded-lg border p-4">
        <div className="space-y-2"><div><DashboardSectionTitle >Importação e modelos CSV</DashboardSectionTitle><p className="mt-1 text-sm text-muted-foreground">Descarregue um modelo vazio ou um exemplo com dados fictícios. Os exemplos são fictícios. Não os importe num workspace com dados reais; utilize-os apenas para pré-visualização ou num ambiente de demonstração isolado.</p></div><div className="flex flex-wrap gap-2">{canManageFleet && <><Button size="sm" variant="outline" onClick={() => downloadFleetImportTemplate('assets')}>Modelo de activos</Button><Button size="sm" variant="outline" onClick={() => downloadFleetImportTemplate('people')}>Modelo de pessoas</Button><Button size="sm" variant="outline" onClick={() => downloadFleetImportTemplate('assignments')}>Modelo de afectações</Button><Button size="sm" variant="outline" onClick={() => downloadFleetImportTemplate('contracts')}>Modelo de contratos</Button><Button size="sm" variant="secondary" onClick={() => downloadFleetImportExample('assets')}>Exemplo de activos</Button><Button size="sm" variant="secondary" onClick={() => downloadFleetImportExample('people')}>Exemplo de pessoas</Button><Button size="sm" variant="secondary" onClick={() => downloadFleetImportExample('assignments')}>Exemplo de afectações</Button><Button size="sm" variant="secondary" onClick={() => downloadFleetImportExample('contracts')}>Exemplo de contratos</Button></>}</div></div>
        <div className="space-y-2"><Label>Fonte associada à amostra (opcional)</Label><Select value={selectedSourceId} onValueChange={setSelectedSourceId}><SelectTrigger><SelectValue placeholder="Seleccionar fonte" /></SelectTrigger><SelectContent>{sources.filter(source => source.status === 'active').map(source => <SelectItem key={source.id} value={source.id}>{source.source_label} · {source.report_type}</SelectItem>)}</SelectContent></Select></div>
        {selectedSource && <p className="text-xs text-muted-foreground">Fonte seleccionada: {selectedSource.source_label} · {selectedSource.report_type}. A associação será guardada ao registar o relatório.</p>}
        {canManageFleet && <div className="flex flex-wrap items-end gap-3"><div className="min-w-[180px] space-y-1"><Label>Tipo dos activos a importar</Label><Select value={csvAssetType} onValueChange={value => setCsvAssetType(value as 'vehicle' | 'equipment' | 'other')}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="vehicle">Veículo</SelectItem><SelectItem value="equipment">Equipamento</SelectItem><SelectItem value="other">Outro</SelectItem></SelectContent></Select></div></div>}
        <Input type="file" accept=".csv,text/csv" onChange={event => void previewCsvFile(event.target.files?.[0] ?? null)} aria-label="Seleccionar ficheiro CSV para pré-visualização" />
        {csvError && <p role="alert" className="text-sm text-destructive">{csvError}</p>}
        {csvPreview && <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{csvFileName}</p><div className="flex flex-wrap gap-2"><Badge variant="outline">{csvPreview.totalRows} linhas</Badge><Badge variant={csvPreview.malformedRows.length ? 'destructive' : 'secondary'}>{csvPreview.malformedRows.length} linhas com colunas inconsistentes</Badge></div></div>
          <p className="text-xs text-muted-foreground">Separador detectado: {csvPreview.delimiter === '\t' ? 'tabulação' : csvPreview.delimiter}. Cabeçalhos: {csvPreview.headers.join(' · ')}</p>
          {csvAnalysis && <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Linhas únicas</p><p className="text-lg font-semibold">{csvAnalysis.validRows.length}</p></div>
            <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Duplicados exactos</p><p className="text-lg font-semibold">{csvAnalysis.duplicateRows.length}</p></div>
            <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Colunas reconhecidas</p><p className="text-lg font-semibold">{Object.keys(csvAnalysis.suggestedMapping).length}</p></div>
          </div>}
          {csvAnalysis && <div className="space-y-2 rounded-md border p-3">
            <p className="text-sm font-medium">Mapeamento sugerido</p>
            {Object.entries(csvAnalysis.suggestedMapping).length === 0
              ? <p className="text-xs text-muted-foreground">Não foram reconhecidas colunas automaticamente. O mapeamento manual será necessário.</p>
              : <ul className="grid gap-1 text-xs sm:grid-cols-2">{Object.entries(csvAnalysis.suggestedMapping).map(([field, index]) => <li key={field}>{importFieldLabels[field as keyof typeof importFieldLabels]} ← {csvPreview.headers[index]}</li>)}</ul>}
            <p className="text-xs text-muted-foreground">Sugestões baseadas apenas nos cabeçalhos; não validam o significado nem a unidade dos valores.</p>
          </div>}
          {csvAnalysis && csvAnalysis.duplicateRows.length > 0 && <p className="text-xs text-amber-700">Possíveis duplicados exactos nas linhas: {csvAnalysis.duplicateRows.slice(0, 10).join(', ')}{csvAnalysis.duplicateRows.length > 10 ? '…' : ''}. A comparação usa a linha integral, não uma chave de negócio.</p>}
          {csvAssetAnalysis && <div className="space-y-1 rounded-md border p-3"><p className="text-sm font-medium">Mapeamento para fichas de activos</p>{Object.entries(csvAssetAnalysis.suggestedMapping).length ? <ul className="grid gap-1 text-xs sm:grid-cols-2">{Object.entries(csvAssetAnalysis.suggestedMapping).map(([field, index]) => <li key={field}>{({ display_name: 'Designação', registration_number: 'Matrícula', internal_reference: 'Referência interna', make: 'Marca', model: 'Modelo', manufacture_year: 'Ano de fabrico' } as Record<string, string>)[field]} ← {csvPreview.headers[index]}</li>)}</ul> : <p className="text-xs text-muted-foreground">Não foram reconhecidas colunas de activos. É necessária uma coluna Designação/Nome para importar.</p>}<p className="text-xs text-muted-foreground">{csvAssetAnalysis.validRows.length} linhas candidatas para fichas de activos; {csvAssetAnalysis.duplicateRows.length} duplicados exactos no ficheiro.</p></div>}
          {csvFinancialAnalysis && <div className="space-y-3 rounded-md border p-3">
            <div><p className="text-sm font-medium">Mapeamento financeiro sugerido — Uber / Bolt</p><p className="text-xs text-muted-foreground">As correspondências automáticas são sugestões baseadas em cabeçalhos genéricos e exemplos ilustrativos; não identificam a plataforma nem certificam o significado dos valores. Confirme cada coluna e corrija o mapeamento antes de registar. Cabeçalhos desconhecidos podem ser associados manualmente. O registo fica para revisão e não cria movimentos na Tesouraria.</p>{selectedSource && !selectedReportIsSuggested && <p className="mt-1 text-xs text-amber-700">O tipo de relatório registado nesta fonte não corresponde aos relatórios para os quais preparámos sugestões preliminares (Uber Driver Payments ou Bolt Driver Earnings). Pode continuar com mapeamento manual, mas confirme cuidadosamente a origem e o significado de cada coluna.</p>}</div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-md bg-muted/40 p-2"><p className="text-xs text-muted-foreground">Colunas reconhecidas</p><p className="font-semibold">{Object.keys(csvFinancialAnalysis.suggestedMapping).length}</p></div>
              <div className="rounded-md bg-muted/40 p-2"><p className="text-xs text-muted-foreground">Linhas duplicadas</p><p className="font-semibold">{csvFinancialAnalysis.duplicateRows.length}</p></div>
              <div className="rounded-md bg-muted/40 p-2"><p className="text-xs text-muted-foreground">Linhas inconsistentes</p><p className="font-semibold">{csvFinancialAnalysis.malformedRows.length}</p></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fleetFinancialImportFields.map(field => <div key={field} className="space-y-1">
                <Label>{({
                  external_reference: 'Referência externa', transaction_date: 'Data da transacção',
                  period_start: 'Início do período', period_end: 'Fim do período', record_type: 'Tipo de registo',
                  person_or_item: 'Motorista / item', gross_amount: 'Valor bruto', commission_amount: 'Comissão / taxa',
                  tips_amount: 'Gorjetas', bonuses_amount: 'Bónus', adjustment_amount: 'Ajustamento',
                  net_payout: 'Valor líquido a receber', currency: 'Moeda',
                } satisfies Record<FleetFinancialImportField, string>)[field]}</Label>
                <Select value={financialCsvMapping[field] ?? 'none'} onValueChange={value => setFinancialCsvMapping(current => ({ ...current, [field]: value === 'none' ? undefined : value }))}>
                  <SelectTrigger><SelectValue placeholder="Não mapeada" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não mapeada</SelectItem>
                    {csvPreview.headers.map((header, index) => <SelectItem key={index} value={String(index)}>{header || '(sem nome)'} — coluna {index + 1}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>)}
            </div>
            {csvFinancialAnalysis.unmappedHeaders.length > 0 && <p className="text-xs text-muted-foreground">Cabeçalhos não reconhecidos automaticamente: {csvFinancialAnalysis.unmappedHeaders.join(' · ')}. Podem ser associados manualmente acima.</p>}
            {csvFinancialAnalysis.duplicateRows.length > 0 && <p className="text-xs text-amber-700">Possíveis linhas repetidas: {csvFinancialAnalysis.duplicateRows.slice(0, 10).join(', ')}{csvFinancialAnalysis.duplicateRows.length > 10 ? '…' : ''}. A comparação é integral, não identifica ainda duplicação económica entre relatórios.</p>}
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">O servidor valida o ficheiro, calcula os hashes, exclui nomes de motoristas, detecta duplicados e regista auditoria. O original não é guardado e não são criados lançamentos na Tesouraria.</p>{canManageFleet && canViewEconomics && <Button size="sm" onClick={() => void registerFinancialCsvBatch()} disabled={financialImportSaving || !csvFile || csvFile.size > 5 * 1024 * 1024 || !selectedSource || selectedSource.status !== 'active' || !['uber_fleet_portal', 'bolt_fleet_portal'].includes(selectedSource.provider) || !csvFinancialAnalysis || !financialCsvMapping.currency || !(['gross_amount', 'commission_amount', 'tips_amount', 'bonuses_amount', 'adjustment_amount', 'net_payout'] as FleetFinancialImportField[]).some(field => Boolean(financialCsvMapping[field]))}>{financialImportSaving ? 'A validar e registar…' : 'Registar para revisão'}</Button>}</div>
          </div>}
          <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[560px] text-left text-xs"><thead className="bg-muted/60"><tr>{csvPreview.headers.map((header, index) => <th key={index} className="px-3 py-2 font-semibold">{header || '(sem nome)'}</th>)}</tr></thead><tbody>{csvPreview.previewRows.map((row, rowIndex) => <tr key={rowIndex} className="border-t">{csvPreview.headers.map((_, columnIndex) => <td key={columnIndex} className="max-w-[240px] truncate px-3 py-2">{row[columnIndex] ?? '—'}</td>)}</tr>)}</tbody></table></div>
          {csvPreview.totalRows > csvPreview.previewRows.length && <p className="text-xs text-muted-foreground">A mostrar {csvPreview.previewRows.length} das {csvPreview.totalRows} linhas.</p>}
          {csvPreview.malformedRows.length > 0 && <p className="text-xs text-destructive">Registos com número de colunas diferente do cabeçalho: {csvPreview.malformedRows.slice(0, 10).join(', ')}{csvPreview.malformedRows.length > 10 ? '…' : ''}.</p>}
          {canManageFleet && <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><p className="text-xs text-muted-foreground">A importação usa as colunas de designação, matrícula, referência, marca, modelo e ano reconhecidas no CSV. Os duplicados existentes no workspace são ignorados.</p><Button onClick={() => void importFleetAssetsFromCsv()} disabled={csvImporting || !csvAssetAnalysis || csvAssetAnalysis.suggestedMapping.display_name === undefined}>{csvImporting ? 'A importar…' : 'Importar activos'}</Button><Button variant="outline" onClick={() => void importFleetPeopleFromCsv()} disabled={csvPeopleImporting || !csvPreview || !canManageFleet}>{csvPeopleImporting ? 'A importar…' : 'Importar pessoas'}</Button><Button variant="outline" onClick={() => void importFleetAssignmentsFromCsv()} disabled={csvImporting || !csvPreview || !canManageFleet}>{csvImporting ? 'A importar…' : 'Importar afectações'}</Button><Button variant="outline" onClick={() => void importFleetContractsFromCsv()} disabled={csvContractsImporting || !csvPreview || !canManageFleet || counterpartiesQuery.isLoading || counterpartiesQuery.isError || contractsQuery.isLoading || contractsQuery.isError}>{csvContractsImporting ? 'A importar…' : 'Importar contratos'}</Button></div>}
        </div>}
      </section>
      </>}



      {activeArea === 'overview' && <>
      <DashboardMetricGrid ariaLabel="Indicadores do FKT Frotas" columns={3}>

        <DashboardMetricCard title="Activos" value={assetsQuery.isError ? '—' : assets.length} description={assetsQuery.isError ? 'Não foi possível carregar' : 'Registados no workspace'} icon={<CarFront className="h-5 w-5" />} loading={assetsQuery.isLoading} />
        <DashboardMetricCard title="Em operação" value={assetsQuery.isError ? '—' : assets.filter(item => item.status === 'active').length} description={assetsQuery.isError ? 'Não foi possível carregar' : 'Activos com estado activo'} icon={<Badge className="h-5 w-5 rounded-full p-0" />} loading={assetsQuery.isLoading} />
        <DashboardMetricCard title="Afectações activas" value={assignmentsQuery.isError ? '—' : activeAssignments.length} description={assignmentsQuery.isError ? 'Não foi possível carregar' : 'Pessoa e activo associados'} icon={<UserRound className="h-5 w-5" />} loading={assignmentsQuery.isLoading} />
      </DashboardMetricGrid>
      </>}




      {activeArea === 'assets' && <>
      <section id="fleet-assets" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><DashboardSectionTitle >Activos registados</DashboardSectionTitle><div className="flex gap-2">{canExportFleet && <Button size="sm" variant="outline" onClick={exportAssetRegister} disabled={assetsQuery.isLoading || assignmentsQuery.isLoading || peopleQuery.isLoading}><Download className="mr-1 h-4 w-4" />Exportar</Button>}{canManageFleet && <Button size="sm" onClick={() => { setAssetType('vehicle'); setName(''); setRegistration(''); setInternalReference(''); setMake(''); setModel(''); setManufactureYear(''); setVin(''); setSerialNumber(''); setEnergySource(''); setCounterUnit(''); setNotes(''); setAssetDialogOpen(true); }}><Plus className="mr-1 h-4 w-4" />Novo activo</Button>}</div></div>
          <div className="flex w-full flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Pesquisar nome, matrícula ou referência…" className="pl-9" /></div>
            <Select value={assetTypeFilter} onValueChange={setAssetTypeFilter}><SelectTrigger className="w-[150px]" aria-label="Filtrar activos por tipo"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os tipos</SelectItem><SelectItem value="vehicle">Veículos</SelectItem><SelectItem value="equipment">Equipamentos</SelectItem><SelectItem value="other">Outros activos</SelectItem></SelectContent></Select>
            <Select value={assetStatusFilter} onValueChange={setAssetStatusFilter}><SelectTrigger className="w-[160px]" aria-label="Filtrar activos por estado"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os estados</SelectItem><SelectItem value="active">Activo</SelectItem><SelectItem value="inactive">Inactivo</SelectItem><SelectItem value="maintenance">Em manutenção</SelectItem><SelectItem value="archived">Arquivado</SelectItem></SelectContent></Select>
            <Badge variant="outline">{filteredAssets.length} / {assets.length}</Badge>
          </div>
        </div>
        <QueryState
          loading={assetsQuery.isLoading}
          error={assetsQuery.isError ? 'Não foi possível carregar os activos.' : null}
          empty={assets.length === 0}
          emptyMessage="Ainda não existem activos. Registe o primeiro activo para iniciar a gestão da frota."
          onRetry={() => { void assetsQuery.refetch(); }}
          skeletonRows={3}
        >
          <QueryState
            empty={filteredAssets.length === 0}
            emptyMessage="Sem resultados para estes filtros. Altere a pesquisa ou os filtros para consultar outros activos."
          >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredAssets.map(asset => <Card key={asset.id}><CardHeader className="pb-2"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><CardTitle className="text-base">{asset.display_name}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{asset.asset_type === 'vehicle' ? 'Veículo' : asset.asset_type === 'equipment' ? 'Equipamento' : 'Outro activo'}{[asset.make, asset.model, asset.manufacture_year ? String(asset.manufacture_year) : '', asset.registration_number].filter(Boolean).length ? ' · ' + [asset.make, asset.model, asset.manufacture_year ? String(asset.manufacture_year) : '', asset.registration_number].filter(Boolean).join(' · ') : ' · Sem identificação complementar'}</p></div>{canManageFleet ? <div className="flex items-center gap-1"><Button size="sm" variant="outline" onClick={() => { setAssetId(asset.id); setPersonId(''); setAssignmentType('operator'); setAssignmentDialogOpen(true); }} disabled={people.length === 0 || asset.status === 'archived'}>Atribuir pessoa</Button><Button size="icon" variant="ghost" aria-label={'Editar ' + asset.display_name} onClick={() => openAssetEditor(asset)}><Pencil className="h-4 w-4" /></Button><Select value={asset.status} onValueChange={value => void updateAssetStatus(asset, value as 'active' | 'inactive' | 'maintenance' | 'archived')}><SelectTrigger className="h-8 w-[150px]" aria-label={'Estado de ' + asset.display_name}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Activo</SelectItem><SelectItem value="inactive">Inactivo</SelectItem><SelectItem value="maintenance">Em manutenção</SelectItem><SelectItem value="archived">Arquivado</SelectItem></SelectContent></Select></div> : <Badge variant="outline">{statusLabels[asset.status]}</Badge>}</div></CardHeader><CardContent className="text-sm text-muted-foreground">{asset.internal_reference && <p>Referência: {asset.internal_reference}</p>}{asset.notes && <p className="mt-2 line-clamp-2">{asset.notes}</p>}</CardContent></Card>)}
            </div>
          </QueryState>
        </QueryState>
      </section>
      </>}



      {activeArea === 'operations' && <>
      <div id="fleet-events"><FleetEventsPanel workspaceId={workspace.id} assets={assets.map(asset => ({ id: asset.id, display_name: asset.display_name, registration_number: asset.registration_number, internal_reference: asset.internal_reference }))} canManage={canManageFleet} canViewEconomics={canViewEconomics} canExport={canExportFleet} /></div>
      </>}


      {activeArea === 'maintenance' && <>
      <div id="fleet-maintenance"><FleetMaintenancePanel workspaceId={workspace.id} assets={assets.map(asset => ({ id: asset.id, display_name: asset.display_name, counter_unit: asset.counter_unit }))} canManage={canManageFleet} canExport={canExportFleet} /></div>
      </>}


      {activeArea === 'people' && <>
      <section id="fleet-assignments" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><DashboardSectionTitle >Pessoas e afectações</DashboardSectionTitle><div className="flex flex-wrap gap-2">{canManageFleet && <Button size="sm" variant="outline" onClick={() => setPersonDialogOpen(true)}><Plus className="mr-1 h-4 w-4" />Nova pessoa</Button>}{canManageFleet && <Button size="sm" variant="outline" onClick={() => { setAssetId(''); setPersonId(''); setAssignmentType('operator'); const now = new Date(); setAssignmentStartsAt(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16)); setAssignmentDialogOpen(true); }} disabled={assets.length === 0 || people.length === 0}><Link2 className="mr-1 h-4 w-4" />Nova afectação</Button>}</div><div className="flex items-center gap-2"><Select value={assignmentStatusFilter} onValueChange={setAssignmentStatusFilter}><SelectTrigger className="h-8 w-[150px]" aria-label="Filtrar afectações por estado"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os estados</SelectItem><SelectItem value="active">Activas</SelectItem><SelectItem value="planned">Agendadas</SelectItem><SelectItem value="ended">Terminadas</SelectItem><SelectItem value="cancelled">Canceladas</SelectItem></SelectContent></Select><Badge variant="outline">{filteredAssignments.length} / {assignments.length}</Badge></div>{canExportFleet && <Button size="sm" variant="outline" onClick={exportAssignments} disabled={assignmentsQuery.isLoading || assignmentsQuery.isError || assetsQuery.isError || peopleQuery.isError}><Download className="mr-2 h-4 w-4" />Exportar afectações</Button>}</div>
        <QueryState
          loading={assignmentsQuery.isLoading || peopleQuery.isLoading}
          error={assignmentsQuery.isError || peopleQuery.isError ? 'Não foi possível carregar as afectações.' : null}
          empty={assignments.length === 0}
          emptyMessage="Ainda não existem afectações registadas."
          onRetry={() => { void Promise.all([assignmentsQuery.refetch(), peopleQuery.refetch()]); }}
          skeletonRows={2}
        >
          <QueryState empty={filteredAssignments.length === 0} emptyMessage="Não existem afectações com este estado.">
            <div className="space-y-2">{filteredAssignments.map(item => <Card key={item.id}><CardContent className="flex flex-wrap items-center gap-3 p-4"><UserRound className="h-4 w-4 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="font-medium">{people.find(person => person.id === item.person_entity_id)?.name ?? 'Pessoa não encontrada'}</p><p className="text-sm text-muted-foreground">{assetName(item.asset_id)} · {item.assignment_type === 'operator' ? 'Condutor / operador' : item.assignment_type === 'keeper' ? 'Responsável' : 'Outra afectação'} · Desde {new Date(item.starts_at).toLocaleString('pt-PT')}{item.ends_at ? ' · Até ' + new Date(item.ends_at).toLocaleString('pt-PT') : ''}</p></div><div className="flex items-center gap-2"><Badge variant={item.status === 'active' ? 'default' : 'outline'}>{item.status === 'active' ? 'Activa' : item.status === 'planned' ? 'Agendada' : item.status === 'ended' ? 'Terminada' : 'Cancelada'}</Badge>{canManageFleet && item.status === 'planned' && <><Button size="sm" variant="outline" onClick={() => void startAssignment(item)} disabled={new Date(item.starts_at).getTime() > Date.now()}>Activar</Button><Button size="sm" variant="ghost" onClick={() => void cancelAssignment(item)}><Ban className="mr-1 h-3.5 w-3.5" />Cancelar</Button></>}{canManageFleet && item.status === 'active' && <Button size="sm" variant="outline" onClick={() => void endAssignment(item)}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Terminar</Button>}</div></CardContent></Card>)}</div>
          </QueryState>
        </QueryState>
      </section>

      {people.length === 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed p-4"><p className="text-sm text-muted-foreground">Ainda não existem pessoas para associar aos activos. Registe aqui uma pessoa ou importe uma lista CSV.</p>{canManageFleet && <Button size="sm" variant="outline" onClick={() => setPersonDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Registar pessoa</Button>}</div>}

      </>}

      {activeArea === 'contracts' && <>
      <section id="fleet-contracts" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><DashboardSectionTitle >Contratos e contrapartes</DashboardSectionTitle><div className="flex gap-2">{canManageFleet && <Button size="sm" variant="outline" onClick={() => { setEditingContract(null); setCounterpartyId(''); setContractType(''); setContractReference(''); setContractDialogOpen(true); }}><Plus className="mr-1 h-4 w-4" />Novo contrato</Button>}</div><div className="flex flex-wrap items-center gap-2"><Input value={contractSearch} onChange={event => setContractSearch(event.target.value)} placeholder="Pesquisar contrato, referência ou contraparte…" aria-label="Pesquisar contratos" className="h-8 w-[230px]" /><Select value={contractStatusFilter} onValueChange={setContractStatusFilter}><SelectTrigger className="h-8 w-[160px]" aria-label="Filtrar contratos por estado"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os estados</SelectItem><SelectItem value="draft">Rascunho</SelectItem><SelectItem value="active">Activo</SelectItem><SelectItem value="expired">Expirado</SelectItem><SelectItem value="terminated">Terminado</SelectItem><SelectItem value="archived">Arquivado</SelectItem></SelectContent></Select><Badge variant="outline">{filteredContracts.length} / {contracts.length}</Badge>{canExportFleet && <Button size="sm" variant="outline" onClick={exportContracts} disabled={contractsQuery.isLoading || contractsQuery.isError || counterpartiesQuery.isLoading || counterpartiesQuery.isError}><Download className="mr-2 h-4 w-4" />Exportar contratos</Button>}</div></div>
        <QueryState
          loading={contractsQuery.isLoading || counterpartiesQuery.isLoading}
          error={contractsQuery.isError || counterpartiesQuery.isError ? 'Não foi possível carregar os contratos.' : null}
          empty={contracts.length === 0}
          emptyMessage="Ainda não existem contratos registados."
          onRetry={() => { void Promise.all([contractsQuery.refetch(), counterpartiesQuery.refetch()]); }}
          skeletonRows={2}
        >
          <QueryState empty={filteredContracts.length === 0} emptyMessage="Não existem contratos com este estado.">
            <div className="space-y-2">{filteredContracts.map(contract => <Card key={contract.id}><CardContent className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="font-medium">{contract.contract_type}</p><p className="text-sm text-muted-foreground">{counterpartyName(contract.counterparty_entity_id)}{contract.reference ? ' · ' + contract.reference : ''}</p></div>{canManageFleet && <Button size="sm" variant="outline" onClick={() => openContractEditor(contract)} aria-label={"Editar contrato " + contract.contract_type}><Pencil className="mr-1 h-3.5 w-3.5" />Editar</Button>}{canManageFleet ? <Select value={contract.status} onValueChange={value => void updateContractStatus(contract, value as 'draft' | 'active' | 'expired' | 'terminated' | 'archived')}><SelectTrigger className="h-8 w-[150px]" aria-label={'Estado do contrato ' + contract.contract_type}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Rascunho</SelectItem><SelectItem value="active">Activo</SelectItem><SelectItem value="expired">Expirado</SelectItem><SelectItem value="terminated">Terminado</SelectItem><SelectItem value="archived">Arquivado</SelectItem></SelectContent></Select> : <Badge variant="outline">{contract.status === 'draft' ? 'Rascunho' : contract.status}</Badge>}</CardContent></Card>)}</div>
          </QueryState>
        </QueryState>
      </section>

      {canViewContractVersions && <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><DashboardSectionTitle >Versões contratuais</DashboardSectionTitle><div className="flex flex-wrap items-center gap-2"><Select value={contractVersionStatusFilter} onValueChange={value => setContractVersionStatusFilter(value as typeof contractVersionStatusFilter)}><SelectTrigger className="h-8 w-[190px]" aria-label="Filtrar versões por vigência"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas ({contractVersions.length})</SelectItem><SelectItem value="current">Em curso ({contractVersions.filter(version => contractVersionStatus(version) === "current").length})</SelectItem><SelectItem value="upcoming">Futuras ({contractVersions.filter(version => contractVersionStatus(version) === "upcoming").length})</SelectItem><SelectItem value="expired">Terminadas ({contractVersions.filter(version => contractVersionStatus(version) === "expired").length})</SelectItem><SelectItem value="open_ended">Sem data final ({contractVersions.filter(version => contractVersionStatus(version) === "open_ended").length})</SelectItem></SelectContent></Select>{canExportFleet && <Button size="sm" variant="outline" onClick={exportContractVersions} disabled={contractVersionsQuery.isLoading || contractVersionsQuery.isError || contractsQuery.isError || counterpartiesQuery.isError || filteredContractVersions.length === 0}><Download className="mr-2 h-4 w-4" />Exportar versões</Button>}{canCreateContractRevenue && <Button size="sm" variant="outline" onClick={() => { setVersionContractId(''); setVersionValidFrom(fleetLocalDate(new Date())); setVersionValidUntil(''); setVersionSummary(''); setVersionNotes(''); setVersionDialogOpen(true); }} disabled={contracts.length === 0}><Plus className="mr-2 h-4 w-4" />Nova versão</Button>}</div></div>
        <Card><CardContent className="space-y-3 p-4">
          <div className="space-y-1"><p className="font-medium">Consultar condições numa data</p><p className="text-sm text-muted-foreground">Identifique as versões cuja vigência inclui a data seleccionada.</p></div>
          <div className="flex flex-wrap items-end gap-3"><div className="space-y-1"><Label htmlFor="fleet-contract-reference-date">Data de referência</Label><Input id="fleet-contract-reference-date" type="date" value={contractReferenceDate} onChange={event => setContractReferenceDate(event.target.value)} /></div><Badge variant="outline">{applicableContractVersions.length} contrato(s) com versão aplicável</Badge></div>
          {contracts.length === 0 ? <p className="text-sm text-muted-foreground">Ainda não existem contratos.</p> :
            <div className="space-y-2">{applicableContractVersions.map(({ contract, applicable }) => <div key={contract.id} className="rounded-lg border p-3">
              <p className="font-medium">{contract.contract_type} · {counterpartyName(contract.counterparty_entity_id)}</p>
              {applicable.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Sem versão contratual aplicável nesta data.</p> : <>
                {applicable.length > 1 && <p className="mt-1 text-xs text-amber-700">Atenção: existem {applicable.length} versões com períodos sobrepostos nesta data.</p>}
                {applicable.map(version => <div key={version.id} className="mt-2 border-t pt-2">
                  <p className="text-sm font-medium">Versão {version.version_number}</p>
                  <p className="text-xs text-muted-foreground">Vigência: {new Date(version.valid_from + 'T00:00:00').toLocaleDateString('pt-PT')}{version.valid_until ? ' a ' + new Date(version.valid_until + 'T00:00:00').toLocaleDateString('pt-PT') : ' (sem data final)'}</p>
                  <p className="mt-1 text-sm">{version.terms?.summary ?? 'Sem resumo das condições.'}</p>
                  <div className="mt-2 space-y-2">
                    {contractRevenueQuery.data?.filter(item => item.contract_version_id === version.id).map(item => {
                      const financeItem = contractFinanceItemsQuery.data?.find(entry =>
                        entry.source_module === 'fleet' && entry.source_record_id === item.id);
                      const itemAllocations = financeItem
                        ? (contractFinanceAllocationsQuery.data ?? []).filter(entry => entry.item_id === financeItem.id)
                        : [];
                      const received = itemAllocations.reduce((sum, entry) => sum + Number(entry.amount), 0);
                      const outstanding = Math.max(0, Number(item.amount) - received);
                      return <div key={item.id} className="rounded-md bg-muted/40 p-2 text-xs space-y-1">
                        <p><span className="font-medium">{item.description}</span> · {Number(item.amount).toLocaleString('pt-PT')} {item.asset_code}</p>
                        <p>{item.due_date ? 'Vencimento: ' + fleetDisplayDate(item.due_date) : 'Sem vencimento definido'}</p>
                        <p>Recebido: {received.toLocaleString('pt-PT')} {item.asset_code} · Por receber: {outstanding.toLocaleString('pt-PT')} {item.asset_code}</p>
                        {itemAllocations.map(allocation => {
                          const transaction = contractFinanceTransactionsQuery.data?.find(entry => entry.id === allocation.transaction_id);
                          return <p key={allocation.id} className="text-muted-foreground">
                            Recebimento de {Number(allocation.amount).toLocaleString('pt-PT')} {item.asset_code}
                            {transaction?.transaction_date ? ' em ' + fleetDisplayDate(transaction.transaction_date) : ''}
                          </p>;
                        })}
                      </div>;
                    })}
                    {canCreateContractVersion && <Button size="sm" variant="outline" onClick={() => {
                      setEconomicVersionId(version.id); setEconomicDescription(''); setEconomicKind('fixed_fee');
                      setEconomicDirection('receivable'); setEconomicBasis('fixed_amount'); setEconomicValue('');
                      setEconomicAssetCode('EUR'); setEconomicPeriodicity('monthly');
                      setEconomicValidFrom(version.valid_from); setEconomicValidUntil(version.valid_until ?? '');
                      setEconomicDialogOpen(true);
                    }}>Adicionar condição económica</Button>}
                    {(contractEconomicComponentsQuery.data ?? []).filter(component => component.contract_version_id === version.id).map(component => <div key={component.id} className="rounded-md border p-2 text-xs space-y-1">
                      <p className="font-medium">{component.description}</p>
                      <p>{component.component_kind === 'fixed_fee' ? 'Renda / valor fixo' : component.component_kind === 'percentage' ? 'Comissão' : component.component_kind === 'revenue_share' ? 'Partilha de receitas' : component.component_kind === 'fixed_remuneration' ? 'Remuneração fixa' : 'Condição personalizada'} · {component.settlement_direction === 'receivable' ? 'A receber' : 'A pagar'}</p>
                      <p>{component.calculation_basis === 'fixed_amount' ? Number(component.fixed_amount).toLocaleString('pt-PT') + ' ' + component.asset_code : Number(component.rate).toLocaleString('pt-PT') + (['gross_revenue','net_revenue'].includes(component.calculation_basis) ? '%' : ' por ' + component.calculation_basis)} · {component.periodicity}</p>
                      <p className="text-muted-foreground">Vigência: {fleetDisplayDate(component.valid_from)}{component.valid_until ? ' a ' + fleetDisplayDate(component.valid_until) : ' · sem data final'}</p>
                    </div>)}
                    {canCreateContractVersion && <Button size="sm" variant="outline" onClick={() => {
                      setRevenueVersionId(version.id);
                      setRevenueDescription('');
                      setRevenueAmount('');
                      setRevenueAssetCode('');
                      setRevenueDueDate('');
                      setRevenueDialogOpen(true);
                    }}>Adicionar compromisso a receber</Button>}
                  </div>
                </div>)}
              </>}
            </div>)}
           </div>}
        </CardContent></Card>
        <QueryState
          loading={contractVersionsQuery.isLoading}
          error={contractVersionsQuery.isError ? 'Não foi possível carregar as versões contratuais.' : null}
          empty={contractVersions.length === 0}
          emptyMessage="Ainda não existem versões contratuais."
          onRetry={() => { void contractVersionsQuery.refetch(); }}
          skeletonRows={2}
        >
          <QueryState empty={filteredContractVersions.length === 0} emptyMessage="Não existem versões com a vigência seleccionada.">
            <div className="space-y-2">{filteredContractVersions.map(version => <Card key={version.id}><CardContent className="space-y-1 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{contracts.find(item => item.id === version.contract_id)?.contract_type ?? 'Contrato'} · v{version.version_number}</p><Badge variant={contractVersionStatus(version) === 'expired' ? 'destructive' : contractVersionStatus(version) === 'upcoming' ? 'secondary' : 'outline'}>{contractVersionStatus(version) === 'expired' ? 'Vigência terminada' : contractVersionStatus(version) === 'upcoming' ? 'Início futuro' : contractVersionStatus(version) === 'open_ended' ? 'Sem data final' : version.valid_until && version.valid_until <= fleetLocalDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)) ? 'Termina nos próximos 30 dias' : 'Vigência em curso'}</Badge></div><p className="text-sm text-muted-foreground">Vigência: {new Date(version.valid_from + 'T00:00:00').toLocaleDateString('pt-PT')}{version.valid_until ? ' a ' + new Date(version.valid_until + 'T00:00:00').toLocaleDateString('pt-PT') : ''}</p><p className="text-sm">{version.terms?.summary ?? 'Sem resumo das condições.'}</p>{version.notes && <p className="text-xs text-muted-foreground">{version.notes}</p>}</CardContent></Card>)}</div>
          </QueryState>
        </QueryState>
      </section>}



      </>}

      {activeArea === 'finance' && (
        <section aria-label="Economia da frota e Tesouraria" className="space-y-4">
          <div>
            <DashboardSectionTitle >Economia da frota e Tesouraria</DashboardSectionTitle>
            <p className="mt-1 text-sm text-muted-foreground">O FKT Frota acompanha os custos e o contexto económico da operação. A Tesouraria do Core mantém o registo financeiro oficial da organização.</p>
          </div>
          <Card>
            <CardHeader><CardTitle>Tesouraria do FKT Core</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Pagamentos, recebimentos, liquidações e saldos devem ser tratados na Tesouraria. Não registe aqui um segundo movimento para representar o mesmo pagamento ou recebimento.</p>
              <p className="text-sm text-muted-foreground">Os custos associados aos eventos Fleet permanecem no histórico operacional. A criação e associação automática de movimentos da Tesouraria a esses eventos ainda não está implementada; até existir essa ligação, registe o movimento financeiro uma única vez na Tesouraria e mantenha a referência ao evento Fleet.</p>
              <a href="/finance" className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Abrir Tesouraria</a>
            </CardContent>
          </Card>
        </section>
      )}

      <Dialog open={!!reviewTarget} onOpenChange={open => { if (!open && !reviewSaving) { setReviewTarget(null); setReviewReason(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeitar linha {reviewTarget?.source_row_number}</DialogTitle>
            <DialogDescription>O motivo é obrigatório e ficará associado à decisão na auditoria. A rejeição não cria nem altera movimentos na Tesouraria.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="fleet-import-review-reason">Motivo da rejeição *</Label>
            <Textarea id="fleet-import-review-reason" value={reviewReason} onChange={event => setReviewReason(event.target.value)} maxLength={1000} rows={3} placeholder="Indique o motivo concreto da rejeição." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)} disabled={reviewSaving}>Cancelar</Button>
            <Button variant="destructive" onClick={() => reviewTarget && void decideImportRow(reviewTarget, 'reject', reviewReason.trim())} disabled={reviewSaving || !reviewReason.trim()}>Confirmar rejeição</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={personDialogOpen} onOpenChange={open => { setPersonDialogOpen(open); if (!open) { setPersonName(''); setPersonEmail(''); setPersonPhone(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nova pessoa</DialogTitle><DialogDescription>Registe uma pessoa no Core para a poder associar a veículos ou equipamentos do FKT Frotas.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label htmlFor="fleet-person-name">Nome *</Label><Input id="fleet-person-name" value={personName} onChange={event => setPersonName(event.target.value)} maxLength={180} autoComplete="name" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-person-email">Correio electrónico</Label><Input id="fleet-person-email" type="email" value={personEmail} onChange={event => setPersonEmail(event.target.value)} maxLength={254} autoComplete="email" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-person-phone">Telefone</Label><Input id="fleet-person-phone" type="tel" value={personPhone} onChange={event => setPersonPhone(event.target.value)} maxLength={40} autoComplete="tel" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPersonDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createFleetPerson()} disabled={!canManageFleet || !personName.trim() || personSaving}>{personSaving ? 'A guardar…' : 'Registar pessoa'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assetDialogOpen} onOpenChange={open => { setAssetDialogOpen(open); if (!open) { setAssetType('vehicle'); setName(''); setRegistration(''); setInternalReference(''); setMake(''); setModel(''); setManufactureYear(''); setVin(''); setSerialNumber(''); setEnergySource(''); setCounterUnit(''); setNotes(''); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Novo activo</DialogTitle><DialogDescription>Registe um veículo ou outro activo operacional. Os restantes dados podem ser completados posteriormente.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Tipo de activo</Label><Select value={assetType} onValueChange={value => setAssetType(value as typeof assetType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="vehicle">Veículo</SelectItem><SelectItem value="equipment">Equipamento</SelectItem><SelectItem value="other">Outro activo</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-name">Designação *</Label><Input id="fleet-asset-name" value={name} onChange={event => setName(event.target.value)} maxLength={180} placeholder="Ex.: Viatura 01" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-registration">Matrícula / identificação</Label><Input id="fleet-asset-registration" value={registration} onChange={event => setRegistration(event.target.value)} maxLength={80} /></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-internal-reference">Referência interna</Label><Input id="fleet-asset-internal-reference" value={internalReference} onChange={event => setInternalReference(event.target.value)} maxLength={100} placeholder="Ex.: FROTA-001" /></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="fleet-asset-make">Marca</Label><Input id="fleet-asset-make" value={make} onChange={event => setMake(event.target.value)} maxLength={80} /></div><div className="space-y-2"><Label htmlFor="fleet-asset-model">Modelo</Label><Input id="fleet-asset-model" value={model} onChange={event => setModel(event.target.value)} maxLength={80} /></div><div className="space-y-2"><Label htmlFor="fleet-asset-year">Ano de fabrico</Label><Input id="fleet-asset-year" type="number" min="1886" max="2200" value={manufactureYear} onChange={event => setManufactureYear(event.target.value)} /></div></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-vin">VIN</Label><Input id="fleet-asset-vin" value={vin} onChange={event => setVin(event.target.value.toUpperCase())} maxLength={32} placeholder="Número de identificação do veículo" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-serial">Número de série</Label><Input id="fleet-asset-serial" value={serialNumber} onChange={event => setSerialNumber(event.target.value)} maxLength={100} /></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-energy">Combustível / fonte de energia</Label><Input id="fleet-asset-energy" value={energySource} onChange={event => setEnergySource(event.target.value)} maxLength={60} placeholder="Ex.: gasóleo, eléctrico, GPL" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-counter-unit">Unidade do contador</Label><Input id="fleet-asset-counter-unit" value={counterUnit} onChange={event => setCounterUnit(event.target.value)} maxLength={32} placeholder="Ex.: km, h, ciclos" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-asset-notes">Notas</Label><Textarea id="fleet-asset-notes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000} rows={2} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAssetDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createAsset()} disabled={!canManageFleet || !name.trim()}>Registar activo</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingAsset} onOpenChange={open => { if (!open) setEditingAsset(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Editar activo</DialogTitle><DialogDescription>Actualize a identificação e as notas do activo.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label htmlFor="fleet-edit-name">Designação *</Label><Input id="fleet-edit-name" value={name} onChange={event => setName(event.target.value)} maxLength={180} /></div>
            <div className="space-y-2"><Label htmlFor="fleet-edit-registration">Matrícula / identificação</Label><Input id="fleet-edit-registration" value={registration} onChange={event => setRegistration(event.target.value)} maxLength={80} /></div>
            <div className="space-y-2"><Label htmlFor="fleet-edit-internal-reference">Referência interna</Label><Input id="fleet-edit-internal-reference" value={internalReference} onChange={event => setInternalReference(event.target.value)} maxLength={100} /></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="fleet-edit-make">Marca</Label><Input id="fleet-edit-make" value={make} onChange={event => setMake(event.target.value)} maxLength={80} /></div><div className="space-y-2"><Label htmlFor="fleet-edit-model">Modelo</Label><Input id="fleet-edit-model" value={model} onChange={event => setModel(event.target.value)} maxLength={80} /></div><div className="space-y-2"><Label htmlFor="fleet-edit-year">Ano de fabrico</Label><Input id="fleet-edit-year" type="number" min="1886" max="2200" value={manufactureYear} onChange={event => setManufactureYear(event.target.value)} /></div></div>
            <div className="space-y-2"><Label htmlFor="fleet-edit-vin">VIN</Label><Input id="fleet-edit-vin" value={vin} onChange={event => setVin(event.target.value.toUpperCase())} maxLength={32} placeholder="Número de identificação do veículo" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-edit-serial">Número de série</Label><Input id="fleet-edit-serial" value={serialNumber} onChange={event => setSerialNumber(event.target.value)} maxLength={100} /></div>
            <div className="space-y-2"><Label htmlFor="fleet-edit-energy">Combustível / fonte de energia</Label><Input id="fleet-edit-energy" value={energySource} onChange={event => setEnergySource(event.target.value)} maxLength={60} placeholder="Ex.: gasóleo, eléctrico, GPL" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-edit-counter-unit">Unidade do contador</Label><Input id="fleet-edit-counter-unit" value={counterUnit} onChange={event => setCounterUnit(event.target.value)} maxLength={32} placeholder="Ex.: km, h, ciclos" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-edit-notes">Notas</Label><Textarea id="fleet-edit-notes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000} rows={3} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditingAsset(null)}>Cancelar</Button><Button onClick={() => void saveAssetDetails()} disabled={!canManageFleet || !name.trim()}>Guardar alterações</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={contractDialogOpen} onOpenChange={open => { setContractDialogOpen(open); if (!open) { setEditingContract(null); setCounterpartyId(''); setContractType(''); setContractReference(''); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingContract ? 'Editar identificação do contrato' : 'Novo contrato'}</DialogTitle><DialogDescription>{editingContract ? 'Altere a identificação. As condições e versões existentes são preservadas.' : 'Registe o contrato e a sua primeira versão no mesmo passo. As condições económicas são opcionais e só originam um recebível quando o contrato for activado.'}</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Contraparte</Label><Select value={counterpartyId} onValueChange={setCounterpartyId}><SelectTrigger><SelectValue placeholder="Seleccionar entidade Core" /></SelectTrigger><SelectContent>{counterparties.map(entity => <SelectItem key={entity.id} value={entity.id}>{entity.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="fleet-contract-type">Tipo de contrato *</Label><Input id="fleet-contract-type" value={contractType} onChange={event => setContractType(event.target.value)} maxLength={80} placeholder="Ex.: Prestação de serviços" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-contract-reference">Referência</Label><Input id="fleet-contract-reference" value={contractReference} onChange={event => setContractReference(event.target.value)} maxLength={120} /></div>
            {!editingContract && <>
              <div className="border-t pt-3"><p className="font-medium">Primeira versão contratual</p><p className="text-xs text-muted-foreground">As condições ficam associadas à versão e ao respectivo período de vigência.</p></div>
              <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="fleet-initial-version-from">Válida desde *</Label><Input id="fleet-initial-version-from" type="date" value={initialVersionFrom} onChange={event => setInitialVersionFrom(event.target.value)} /></div><div className="space-y-2"><Label htmlFor="fleet-initial-version-until">Válida até</Label><Input id="fleet-initial-version-until" type="date" value={initialVersionUntil} min={initialVersionFrom} onChange={event => setInitialVersionUntil(event.target.value)} /></div></div>
              <div className="space-y-2"><Label htmlFor="fleet-initial-version-summary">Resumo das condições *</Label><Textarea id="fleet-initial-version-summary" value={initialVersionSummary} onChange={event => setInitialVersionSummary(event.target.value)} maxLength={4000} rows={3} placeholder="Condições efectivamente acordadas e referência ao documento." /></div>
              <div className="border-t pt-3"><p className="font-medium">Condições económicas (opcional)</p><p className="text-xs text-muted-foreground">Indique apenas valores acordados. Não é criada qualquer receita ou recebimento nesta fase.</p></div>
              <div className="space-y-2"><Label htmlFor="fleet-initial-revenue-description">Descrição do valor a receber</Label><Input id="fleet-initial-revenue-description" value={initialRevenueDescription} onChange={event => setInitialRevenueDescription(event.target.value)} maxLength={240} placeholder="Ex.: Valor contratual mensal" /></div>
              <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="fleet-initial-revenue-amount">Montante</Label><Input id="fleet-initial-revenue-amount" inputMode="decimal" value={initialRevenueAmount} onChange={event => setInitialRevenueAmount(event.target.value)} placeholder="0,00" /></div><div className="space-y-2"><Label htmlFor="fleet-initial-revenue-asset">Activo financeiro</Label><Input id="fleet-initial-revenue-asset" value={initialRevenueAssetCode} onChange={event => setInitialRevenueAssetCode(event.target.value)} maxLength={16} placeholder="EUR" /></div></div>
              <div className="space-y-2"><Label htmlFor="fleet-initial-revenue-due">Primeiro vencimento (se acordado)</Label><Input id="fleet-initial-revenue-due" type="date" value={initialRevenueDueDate} onChange={event => setInitialRevenueDueDate(event.target.value)} /></div>
            </>}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => { setContractDialogOpen(false); setEditingContract(null); }}>Cancelar</Button><Button onClick={() => void (editingContract ? saveContractDetails() : createContract())} disabled={!canManageFleet || !counterpartyId || !contractType.trim() || (!editingContract && (!initialVersionFrom || !initialVersionSummary.trim() || (!!initialVersionUntil && initialVersionUntil < initialVersionFrom)))}>{editingContract ? 'Guardar alterações' : 'Registar contrato e versão'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={sourceDialogOpen} onOpenChange={open => { setSourceDialogOpen(open); if (!open) { setSourceProvider('uber_fleet_portal'); setSourceLabel(''); setSourceReportType(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registar fonte</DialogTitle><DialogDescription>Identifique a origem e o tipo de relatório. Não são guardadas credenciais nem ligações à plataforma.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Plataforma</Label><Select value={sourceProvider} onValueChange={value => setSourceProvider(value as typeof sourceProvider)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="uber_fleet_portal">Uber Fleet Portal</SelectItem><SelectItem value="bolt_fleet_portal">Bolt Fleet Portal</SelectItem><SelectItem value="manual">Registo manual</SelectItem><SelectItem value="other">Outra fonte</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="fleet-source-label">Designação da fonte *</Label><Input id="fleet-source-label" value={sourceLabel} onChange={event => setSourceLabel(event.target.value)} maxLength={160} placeholder="Ex.: Conta principal" /></div>
            <div className="space-y-2"><Label htmlFor="fleet-source-report">Tipo de relatório / origem *</Label><Input id="fleet-source-report" value={sourceReportType} onChange={event => setSourceReportType(event.target.value)} maxLength={100} placeholder="Ex.: Histórico de viagens" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setSourceDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createSource()} disabled={!canManageFleet || !sourceLabel.trim() || !sourceReportType.trim()}>Registar fonte</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={versionDialogOpen} onOpenChange={open => { setVersionDialogOpen(open); if (!open) { setVersionContractId(''); setVersionValidFrom(fleetLocalDate(new Date())); setVersionValidUntil(''); setVersionSummary(''); setVersionNotes(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nova versão contratual</DialogTitle><DialogDescription>As versões são registadas separadamente para preservar as condições aplicáveis em cada período.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Contrato</Label><Select value={versionContractId} onValueChange={setVersionContractId}><SelectTrigger><SelectValue placeholder="Seleccionar contrato" /></SelectTrigger><SelectContent>{contracts.map(item => <SelectItem key={item.id} value={item.id}>{item.contract_type} · {counterpartyName(item.counterparty_entity_id)}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="fleet-version-from">Válida desde *</Label><Input id="fleet-version-from" type="date" value={versionValidFrom} onChange={event => setVersionValidFrom(event.target.value)} /></div><div className="space-y-2"><Label htmlFor="fleet-version-until">Válida até</Label><Input id="fleet-version-until" type="date" value={versionValidUntil} min={versionValidFrom} onChange={event => setVersionValidUntil(event.target.value)} /></div></div>
            <div className="space-y-2"><Label htmlFor="fleet-version-summary">Resumo das condições *</Label><Textarea id="fleet-version-summary" value={versionSummary} onChange={event => setVersionSummary(event.target.value)} maxLength={4000} rows={4} placeholder="Descreva as condições acordadas e a respectiva base documental." /></div>
            <div className="space-y-2"><Label htmlFor="fleet-version-notes">Notas internas</Label><Textarea id="fleet-version-notes" value={versionNotes} onChange={event => setVersionNotes(event.target.value)} maxLength={2000} rows={2} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setVersionDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createContractVersion()} disabled={!canCreateContractVersion || !versionContractId || !versionValidFrom || !versionSummary.trim() || (!!versionValidUntil && versionValidUntil < versionValidFrom)}>Registar versão</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={economicDialogOpen} onOpenChange={open => { setEconomicDialogOpen(open); if (!open && !economicSaving) { setEconomicVersionId(''); setEconomicDescription(''); setEconomicValue(''); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Condição económica contratual</DialogTitle><DialogDescription>Registe uma condição acordada para esta versão. Não são calculadas comissões nem criados movimentos na Tesouraria.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label htmlFor="fleet-economic-description">Descrição *</Label><Input id="fleet-economic-description" value={economicDescription} onChange={event => setEconomicDescription(event.target.value)} maxLength={240} placeholder="Ex.: Comissão sobre receita semanal" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Tipo</Label><Select value={economicKind} onValueChange={value => { const kind = value as typeof economicKind; setEconomicKind(kind); if (kind === 'percentage' || kind === 'revenue_share') setEconomicBasis('gross_revenue'); else if (kind === 'fixed_fee' || kind === 'fixed_remuneration') setEconomicBasis('fixed_amount'); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="fixed_fee">Renda / valor fixo</SelectItem><SelectItem value="percentage">Comissão</SelectItem><SelectItem value="revenue_share">Partilha de receitas</SelectItem><SelectItem value="fixed_remuneration">Remuneração fixa</SelectItem><SelectItem value="custom">Personalizada</SelectItem></SelectContent></Select></div>
              <div className="space-y-2"><Label>Fluxo</Label><Select value={economicDirection} onValueChange={value => setEconomicDirection(value as typeof economicDirection)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="receivable">A receber</SelectItem><SelectItem value="payable">A pagar</SelectItem></SelectContent></Select></div>
            </div>
            <div className="space-y-2"><Label>Base de cálculo</Label><Select value={economicBasis} onValueChange={setEconomicBasis}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="fixed_amount">Montante fixo</SelectItem><SelectItem value="gross_revenue">Receita bruta</SelectItem><SelectItem value="net_revenue">Receita líquida</SelectItem><SelectItem value="units">Unidades</SelectItem><SelectItem value="hours">Horas</SelectItem><SelectItem value="distance">Distância</SelectItem><SelectItem value="custom">Base personalizada</SelectItem></SelectContent></Select></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="fleet-economic-value">{economicBasis === 'fixed_amount' ? 'Montante *' : 'Taxa / valor unitário *'}</Label><Input id="fleet-economic-value" inputMode="decimal" value={economicValue} onChange={event => setEconomicValue(event.target.value)} /></div><div className="space-y-2"><Label htmlFor="fleet-economic-asset">Código monetário *</Label><Input id="fleet-economic-asset" value={economicAssetCode} onChange={event => setEconomicAssetCode(event.target.value)} maxLength={16} /></div></div>
            <div className="space-y-2"><Label>Periodicidade</Label><Select value={economicPeriodicity} onValueChange={setEconomicPeriodicity}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="once">Única</SelectItem><SelectItem value="daily">Diária</SelectItem><SelectItem value="weekly">Semanal</SelectItem><SelectItem value="monthly">Mensal</SelectItem><SelectItem value="quarterly">Trimestral</SelectItem><SelectItem value="yearly">Anual</SelectItem><SelectItem value="per_activity">Por actividade</SelectItem><SelectItem value="custom">Personalizada</SelectItem></SelectContent></Select></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="fleet-economic-from">Válida desde *</Label><Input id="fleet-economic-from" type="date" min={contractVersions.find(item => item.id === economicVersionId)?.valid_from} max={contractVersions.find(item => item.id === economicVersionId)?.valid_until ?? undefined} value={economicValidFrom} onChange={event => setEconomicValidFrom(event.target.value)} /></div><div className="space-y-2"><Label htmlFor="fleet-economic-until">Válida até</Label><Input id="fleet-economic-until" type="date" min={economicValidFrom} max={contractVersions.find(item => item.id === economicVersionId)?.valid_until ?? undefined} value={economicValidUntil} onChange={event => setEconomicValidUntil(event.target.value)} /></div></div>
            <p className="text-xs text-muted-foreground">Percentagens sobre receita: base bruta ou líquida, entre 0 e 100%. Os cálculos e liquidações serão tratados posteriormente, com actividade de origem e revisão.</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEconomicDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createContractEconomicComponent()} disabled={!canCreateContractVersion || economicSaving || !economicDescription.trim() || !economicValue.trim() || !economicAssetCode.trim() || !economicValidFrom}>{economicSaving ? 'A guardar…' : 'Registar condição'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={revenueDialogOpen} onOpenChange={open => { setRevenueDialogOpen(open); if (!open) { setRevenueVersionId(''); setRevenueDescription(''); setRevenueAmount(''); setRevenueAssetCode(''); setRevenueDueDate(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo compromisso contratual</DialogTitle><DialogDescription>Registe um valor efectivamente acordado nesta versão. Cada compromisso é criado na Tesouraria como valor a receber, sem registar entrada de dinheiro.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label htmlFor="fleet-revenue-description">Descrição *</Label><Input id="fleet-revenue-description" value={revenueDescription} onChange={event => setRevenueDescription(event.target.value)} maxLength={240} placeholder="Ex.: Renda mensal de Janeiro" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label htmlFor="fleet-revenue-amount">Montante *</Label><Input id="fleet-revenue-amount" inputMode="decimal" value={revenueAmount} onChange={event => setRevenueAmount(event.target.value)} placeholder="0,00" /></div>
              <div className="space-y-2"><Label htmlFor="fleet-revenue-asset">Código do activo financeiro *</Label><Input id="fleet-revenue-asset" value={revenueAssetCode} onChange={event => setRevenueAssetCode(event.target.value)} maxLength={16} placeholder="Ex.: EUR" /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="fleet-revenue-due">Data de vencimento</Label><Input id="fleet-revenue-due" type="date" value={revenueDueDate} onChange={event => setRevenueDueDate(event.target.value)} /></div>
            <p className="text-xs text-muted-foreground">Pode adicionar vários compromissos à mesma versão, conforme o contrato. O recebimento é registado depois, na Tesouraria.</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setRevenueDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createContractRevenueCommitment()} disabled={!canCreateContractRevenue || revenueSaving || !revenueDescription.trim() || !revenueAmount.trim() || !revenueAssetCode.trim()}>{revenueSaving ? 'A guardar…' : 'Criar compromisso'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignmentDialogOpen} onOpenChange={open => { setAssignmentDialogOpen(open); if (!open) { setAssetId(''); setPersonId(''); setAssignmentType('operator'); const now = new Date(); setAssignmentStartsAt(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16)); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nova afectação</DialogTitle><DialogDescription>Associe uma pessoa já registada no Core a um activo desta frota.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Activo</Label><Select value={assetId} onValueChange={setAssetId}><SelectTrigger><SelectValue placeholder="Seleccionar activo" /></SelectTrigger><SelectContent>{assets.filter(item => item.status !== 'archived').map(item => <SelectItem key={item.id} value={item.id}>{item.display_name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Pessoa</Label><Select value={personId} onValueChange={setPersonId}><SelectTrigger><SelectValue placeholder="Seleccionar pessoa" /></SelectTrigger><SelectContent>{people.map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Tipo de afectação</Label><Select value={assignmentType} onValueChange={value => setAssignmentType(value as typeof assignmentType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="operator">Condutor / operador</SelectItem><SelectItem value="keeper">Responsável</SelectItem><SelectItem value="other">Outra afectação</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="fleet-assignment-start">Início da afectação</Label><Input id="fleet-assignment-start" type="datetime-local" value={assignmentStartsAt} onChange={event => setAssignmentStartsAt(event.target.value)} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setAssignmentDialogOpen(false)}>Cancelar</Button><Button onClick={() => void createAssignment()} disabled={!canManageFleet || !assetId || !personId || !assignmentStartsAt || Number.isNaN(new Date(assignmentStartsAt).getTime())}>Registar afectação</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      </div>
    </DashboardPageContainer>
  );
}
