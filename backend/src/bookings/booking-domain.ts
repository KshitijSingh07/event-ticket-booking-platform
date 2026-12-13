export type Inventory = { availableSeats: number };
export function validateTicketCount(tickets: number): void {
  if (!Number.isInteger(tickets) || tickets < 1 || tickets > 10) throw new Error('Ticket count must be an integer between 1 and 10');
}
function validateInventory(inventory: Inventory): void {
  if (!Number.isSafeInteger(inventory.availableSeats) || inventory.availableSeats < 0) {
    throw new Error('Invalid inventory');
  }
}

export function canReserve(inventory: Inventory, tickets: number): boolean {
  validateTicketCount(tickets);
  validateInventory(inventory);
  return inventory.availableSeats >= tickets;
}
export function calculateTotal(unitPricePaise: number, tickets: number): number {
  if (!Number.isSafeInteger(unitPricePaise) || unitPricePaise < 0) throw new Error('Invalid unit price');
  validateTicketCount(tickets);
  const total = unitPricePaise * tickets;
  if (!Number.isSafeInteger(total)) throw new Error('Total exceeds safe integer range');
  return total;
}
