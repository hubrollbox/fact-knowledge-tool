import { describe, expect, it } from 'vitest';
import {
  createCoreCatalogItemSnapshot,
  type CoreCatalogItem,
  type CoreCatalogUnit,
} from './useCoreCatalog';

const item = {
  id: 'item-1',
  item_type: 'service',
  reference: 'SERV-01',
  name: 'Inspecção técnica',
  description: 'Inspecção no local',
  unit_id: 'unit-hour',
  base_price: 45,
  currency_code: 'EUR',
} as CoreCatalogItem;

const unit = {
  id: 'unit-hour',
  code: 'h',
  name: 'Hora',
} as CoreCatalogUnit;

describe('createCoreCatalogItemSnapshot', () => {
  it('copies catalog and unit values into an immutable-by-source snapshot shape', () => {
    const snapshot = createCoreCatalogItemSnapshot(item, [unit]);

    expect(snapshot).toEqual({
      catalog_item_id: 'item-1',
      item_type: 'service',
      reference: 'SERV-01',
      name: 'Inspecção técnica',
      description: 'Inspecção no local',
      unit_id: 'unit-hour',
      unit_code: 'h',
      unit_name: 'Hora',
      base_price: 45,
      currency_code: 'EUR',
    });
  });

  it('returns null when the referenced unit is not available', () => {
    expect(createCoreCatalogItemSnapshot(item, [])).toBeNull();
  });

  it('preserves optional reference, description and price as null', () => {
    const withoutOptionalValues = {
      ...item,
      reference: null,
      description: null,
      base_price: null,
      currency_code: null,
    } as CoreCatalogItem;

    const snapshot = createCoreCatalogItemSnapshot(withoutOptionalValues, [unit]);

    expect(snapshot).toMatchObject({
      catalog_item_id: 'item-1',
      reference: null,
      description: null,
      base_price: null,
      currency_code: null,
      unit_code: 'h',
    });
  });
});
