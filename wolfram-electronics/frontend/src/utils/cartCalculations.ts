
// cart calculation helpers
// used by CartContext and unit-tested

export interface CartItemForTotal {
  price: number;
  quantity: number;
}

export function getTotalPrice(items: CartItemForTotal[]): number {
  return items.reduce((total, item) => total + item.price * item.quantity, 0);
}

export function getTotalItems(items: { quantity: number }[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}
