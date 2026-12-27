type FinanceItemAmount = { id: string; item_type: string; amount: number };
type FinanceAllocationAmount = { item_id: string; amount: number };

/** Sum only the unpaid/unreceived balance of open commitments of one type. */
export function sumOutstandingByType(
  items: FinanceItemAmount[],
  allocations: FinanceAllocationAmount[],
  itemType: 'receivable' | 'payable',
): number {
  return items
    .filter((item) => item.item_type === itemType)
    .reduce((total, item) => {
      const allocated = allocations
        .filter((allocation) => allocation.item_id === item.id)
        .reduce((sum, allocation) => sum + Number(allocation.amount), 0);
      return total + Math.max(0, Number(item.amount) - allocated);
    }, 0);
}
