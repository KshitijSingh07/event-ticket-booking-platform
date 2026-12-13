import {calculateTotal, canReserve, validateTicketCount} from './booking-domain';

describe('booking domain rules',()=>{
  test('accepts a positive whole ticket count',()=>expect(()=>validateTicketCount(2)).not.toThrow());
  test('accepts the documented maximum of ten tickets at the route boundary',()=>expect(()=>validateTicketCount(10)).not.toThrow());
  test.each([0,-1,1.5,NaN,Infinity,11])('rejects invalid ticket count %s',n=>expect(()=>validateTicketCount(n)).toThrow());
  test('does not reserve more tickets than inventory',()=>expect(canReserve({availableSeats:1},2)).toBe(false));
  test('allows reservation at exact inventory boundary',()=>expect(canReserve({availableSeats:2},2)).toBe(true));
  test.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid inventory count %s',
    availableSeats => expect(() => canReserve({availableSeats}, 1)).toThrow('Invalid inventory')
  );
  test('calculates total using integer paise',()=>expect(calculateTotal(149900,3)).toBe(449700));
  test('rejects negative and unsafe ticket prices',()=>{
    expect(()=>calculateTotal(-1,1)).toThrow('Invalid unit price');
    expect(()=>calculateTotal(Number.MAX_SAFE_INTEGER+1,1)).toThrow('Invalid unit price');
  });
  test('rejects totals outside JavaScript safe integer range',()=>expect(()=>calculateTotal(Number.MAX_SAFE_INTEGER,2)).toThrow('Total exceeds safe integer range'));
});
