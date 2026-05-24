// Commission is taken from the final order price
// Factory receives: final_price - commission
// Platform keeps: commission

export function getCommissionPerUnit(quantity: number): number {
  if (quantity >= 600) return 10
  return 5
}

// What factory receives after platform takes commission
export function getFactoryAmount(finalPrice: number, quantity: number): number {
  const commission = getCommissionPerUnit(quantity)
  return (finalPrice - commission) * quantity
}

// What platform keeps
export function getPlatformCommission(quantity: number): number {
  return getCommissionPerUnit(quantity) * quantity
}
