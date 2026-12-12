import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/common/prisma';
import { signToken } from '../src/common/auth';

const runDb = process.env.RUN_DB_INTEGRATION === 'true' ? describe : describe.skip;
const unique = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

runDb('Booking API integration and concurrency', () => {
  let ownerId = '';
  let otherId = '';
  let ownerToken = '';
  let otherToken = '';
  const eventIds: string[] = [];
  const bookingIds: string[] = [];

  async function createEvent(seats: number, startsAt = new Date(Date.now() + 86_400_000)) {
    const event = await prisma.event.create({data:{
      eventCode:`TEST-${unique()}`,
      name:'Integration Test Event', venue:'Test Venue', category:'Test',
      startsAt, pricePaise:12_500, availableSeats:seats, totalSeats:seats,
    }});
    eventIds.push(event.id);
    return event;
  }

  beforeAll(async () => {
    const suffix = unique();
    const owner = await prisma.user.create({data:{name:'Booking Owner',email:`owner-${suffix}@example.test`,passwordHash:'unused'}});
    const other = await prisma.user.create({data:{name:'Other User',email:`other-${suffix}@example.test`,passwordHash:'unused'}});
    ownerId=owner.id; otherId=other.id;
    ownerToken=signToken({sub:owner.id,role:'USER',email:owner.email});
    otherToken=signToken({sub:other.id,role:'USER',email:other.email});
  });

  afterAll(async () => {
    if (eventIds.length) await prisma.booking.deleteMany({where:{eventId:{in:eventIds}}});
    if (bookingIds.length) await prisma.booking.deleteMany({where:{id:{in:bookingIds}}});
    if (eventIds.length) await prisma.event.deleteMany({where:{id:{in:eventIds}}});
    if (ownerId) await prisma.user.deleteMany({where:{id:{in:[ownerId,otherId]}}});
    await prisma.$disconnect();
  });

  test('rejects invalid quantities without changing inventory', async () => {
    const event=await createEvent(4);
    const response=await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization',`Bearer ${ownerToken}`)
      .set('Idempotency-Key',`invalid-${unique()}`).send({tickets:0});
    expect(response.status).toBe(400);
    const after=await prisma.event.findUniqueOrThrow({where:{id:event.id}});
    expect(after.availableSeats).toBe(4);
  });

  test.each([0, -1, 1.5, 11])('rejects invalid ticket quantity %s without changing inventory', async (tickets) => {
    const event = await createEvent(4);
    const response = await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', `invalid-${unique()}`)
      .send({ tickets });
    expect(response.status).toBe(400);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(4);
  });

  test('rejects a quantity larger than available inventory without decrementing seats', async () => {
    const event = await createEvent(2);
    const response = await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', `shortage-${unique()}`)
      .send({ tickets: 3 });
    expect(response.status).toBe(409);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(2);
  });

  test('requires authentication for booking and booking history', async () => {
    const event = await createEvent(2);
    const booking = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    const history = await request(app).get('/api/bookings/me');
    expect(booking.status).toBe(401);
    expect(history.status).toBe(401);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(2);
  });

  test('books atomically, snapshots price, and replays the same idempotency key', async () => {
    const event=await createEvent(5);
    const key=`booking-${unique()}`;
    const first=await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',key).send({tickets:2});
    expect(first.status).toBe(201);
    bookingIds.push(first.body.booking.id);
    expect(first.body.booking.unitPricePaise).toBe(12_500);
    expect(first.body.booking.totalPaise).toBe(25_000);
    const replay=await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',key).send({tickets:2});
    expect(replay.status).toBe(200);
    expect(replay.body.replayed).toBe(true);
    expect(replay.body.booking.id).toBe(first.body.booking.id);
    const mismatchedReplay = await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`).set('Idempotency-Key', key).send({ tickets: 1 });
    expect(mismatchedReplay.status).toBe(409);
    const after=await prisma.event.findUniqueOrThrow({where:{id:event.id}});
    expect(after.availableSeats).toBe(3);
  });

  test('concurrent requests with the same idempotency key return one booking and decrement inventory once', async () => {
    const event = await createEvent(2);
    const key = `same-key-${unique()}`;
    const attempts = await Promise.all(Array.from({ length: 10 }, () => request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', key)
      .send({ tickets: 2 })));

    expect(attempts.every((response) => [200, 201].includes(response.status))).toBe(true);
    const bookingIdsFromResponses = new Set(attempts.map((response) => response.body.booking?.id));
    expect(bookingIdsFromResponses.size).toBe(1);
    expect(attempts.filter((response) => response.status === 201)).toHaveLength(1);
    const after = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(after.availableSeats).toBe(0);
    const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
    expect(bookings).toHaveLength(1);
    bookingIds.push(bookings[0].id);
  }, 30_000);

  test('only the owner can cancel and inventory is restored once', async () => {
    const event=await createEvent(3);
    const booked=await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',`book-${unique()}`).send({tickets:2});
    expect(booked.status).toBe(201);
    const bookingId=booked.body.booking.id; bookingIds.push(bookingId);
    const forbidden=await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization',`Bearer ${otherToken}`).set('Idempotency-Key',`cancel-${unique()}`).send({});
    expect(forbidden.status).toBe(403);
    const key=`cancel-${unique()}`;
    const cancelled=await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',key).send({});
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.booking.status).toBe('CANCELLED');
    const replay=await request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',key).send({});
    expect(replay.status).toBe(200);
    const after=await prisma.event.findUniqueOrThrow({where:{id:event.id}});
    expect(after.availableSeats).toBe(3);
  });

  test('concurrent cancellation retries with the same idempotency key replay one cancellation', async () => {
    const event = await createEvent(2);
    const booked = await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', `same-cancel-book-${unique()}`)
      .send({ tickets: 1 });
    expect(booked.status).toBe(201);
    bookingIds.push(booked.body.booking.id);
    const key = `same-cancel-${unique()}`;
    const attempts = await Promise.all([1, 2].map(() => request(app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', key)
      .send({})));
    expect(attempts.map((response) => response.status).sort()).toEqual([200, 200]);
    expect(attempts.filter((response) => response.body.replayed === false)).toHaveLength(1);
    expect(attempts.filter((response) => response.body.replayed === true)).toHaveLength(1);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(2);
  }, 30_000);

  test('two simultaneous cancellation requests restore inventory exactly once', async () => {
    const event=await createEvent(2);
    const booked=await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',`book-race-${unique()}`).send({tickets:1});
    expect(booked.status).toBe(201);
    const bookingId=booked.body.booking.id; bookingIds.push(bookingId);
    const results=await Promise.all([1,2].map(i=>request(app).post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',`cancel-race-${unique()}-${i}`).send({})));
    expect(results.filter(r=>r.status===200)).toHaveLength(1);
    expect(results.filter(r=>r.status===409)).toHaveLength(1);
    const after=await prisma.event.findUniqueOrThrow({where:{id:event.id}});
    expect(after.availableSeats).toBe(2);
  }, 30_000);

  test('does not allow cancellation after the event has started', async () => {
    const event = await createEvent(2);
    const booked = await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', `past-cancel-book-${unique()}`)
      .send({ tickets: 1 });
    expect(booked.status).toBe(201);
    bookingIds.push(booked.body.booking.id);
    await prisma.event.update({ where: { id: event.id }, data: { startsAt: new Date(Date.now() - 60_000) } });
    const cancelled = await request(app).post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('Idempotency-Key', `past-cancel-${unique()}`)
      .send({});
    expect(cancelled.status).toBe(400);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).availableSeats).toBe(1);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.booking.id } })).status).toBe('CONFIRMED');
  });

  test('100 simultaneous requests for the final seat create exactly one booking', async () => {
    const event=await createEvent(1);
    const attempts=await Promise.all(Array.from({length:100},(_,index)=>request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization',`Bearer ${ownerToken}`)
      .set('Idempotency-Key',`race-${unique()}-${index}`)
      .send({tickets:1})));
    expect(attempts.filter(r=>r.status===201)).toHaveLength(1);
    const after=await prisma.event.findUniqueOrThrow({where:{id:event.id}});
    expect(after.availableSeats).toBe(0);
    const bookings=await prisma.booking.findMany({where:{eventId:event.id}});
    bookingIds.push(...bookings.map(b=>b.id));
    expect(bookings).toHaveLength(1);
  }, 30_000);

  test('rejects booking for an event that has already started', async () => {
    const event=await createEvent(3,new Date(Date.now()-60_000));
    const response=await request(app).post(`/api/events/${event.id}/book`)
      .set('Authorization',`Bearer ${ownerToken}`).set('Idempotency-Key',`past-${unique()}`).send({tickets:1});
    expect(response.status).toBe(400);
    expect((await prisma.event.findUniqueOrThrow({where:{id:event.id}})).availableSeats).toBe(3);
  });
});
