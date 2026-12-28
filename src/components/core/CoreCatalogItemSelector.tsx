import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createCoreCatalogItemSnapshot, useCoreCatalog } from '@/hooks/useCoreCatalog';
import type { CoreCatalogItem, CoreCatalogItemSnapshot } from '@/hooks/useCoreCatalog';

interface CoreCatalogItemSelectorProps {
  value?: string | null;
  itemType?: CoreCatalogItem['item_type'];
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  onSelect: (snapshot: CoreCatalogItemSnapshot | null) => void;
}

export function CoreCatalogItemSelector({
  value,
  itemType,
  label = 'Produto ou serviço',
  placeholder = 'Seleccionar do catálogo',
  disabled = false,
  onSelect,
}: CoreCatalogItemSelectorProps) {
  const catalog = useCoreCatalog({ activeOnly: false });
  const allItems = (catalog.data?.items ?? []).filter(item => !itemType || item.item_type === itemType);
  const items = allItems.filter(item => item.is_active || item.id === value);
  const selectedValue = value && items.some(item => item.id === value) ? value : 'none';

  const handleChange = (nextValue: string) => {
    if (nextValue === 'none') {
      onSelect(null);
      return;
    }
    const item = items.find(candidate => candidate.id === nextValue);
    if (!item || !item.is_active || !catalog.data) return;
    const unit = catalog.data.units.find(candidate => candidate.id === item.unit_id);
    if (!unit?.is_active) return;
    const snapshot = createCoreCatalogItemSnapshot(item, catalog.data.units);
    if (!snapshot) return;
    onSelect(snapshot);
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={selectedValue} onValueChange={handleChange} disabled={disabled || catalog.isLoading || Boolean(catalog.error)}>
        <SelectTrigger aria-label={label}>
          <SelectValue placeholder={catalog.isLoading ? 'A carregar catálogo…' : placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Sem associação ao catálogo</SelectItem>
          {items.map(item => {
            const unit = catalog.data?.units.find(candidate => candidate.id === item.unit_id);
            const typeLabel = item.item_type === 'product' ? 'Produto' : 'Serviço';
            const selectable = item.is_active && Boolean(unit?.is_active);
            const historicalReason = !item.is_active
              ? 'inactivo (histórico)'
              : !unit?.is_active
                ? 'unidade inactiva (histórico)'
                : '';
            return (
              <SelectItem key={item.id} value={item.id} disabled={!selectable}>
                {item.name} · {typeLabel}{unit ? ' · ' + unit.name : ''}{historicalReason ? ' · ' + historicalReason : ''}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      {catalog.error && <p role="status" className="text-xs text-muted-foreground">Não foi possível carregar o catálogo.</p>}
      {!catalog.isLoading && !catalog.error && items.length === 0 && <p className="text-xs text-muted-foreground">Não existem artigos activos deste tipo no catálogo.</p>}
    </div>
  );
}
