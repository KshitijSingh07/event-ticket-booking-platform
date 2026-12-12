import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/common/prisma';
import { signToken } from '../src/common/auth';

const runDb = process.env.RUN_DB_INTEGRATION === 'true' ? describe : describe.skip;
const unique = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

runDb('Events API integration and authorization', () => {
  let adminId = '';
  let userId = '';
  let adminToken = '';
  let userToken = '';
  const eventIds: string[] = [];
  const eventCodes: string[] = [];

  async function createEvent(overrides: Record<string, unknown> = {}) {
    const suffix = unique();
    const payload = {
      eventCode: `EVENT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: 'API Test Concert',
      venue: 'Test Arena',
      category: 'Concert',
      startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      pricePaise: 15000,
      availableSeats: 25,
      ...overrides,
    };
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(payload);
    expect(response.status).toBe(201);
    eventIds.push(response.body.event.id);
    eventCodes.push(payload.eventCode);
    return response.body.event;
  }

  beforeAll(async () => {
    const suffix = unique();
    const admin = await prisma.user.create({ data: { name: 'Admin Test', email: `admin-${suffix}@example.test`, passwordHash: 'unused', role: 'ADMIN' } });
    const user = await prisma.user.create({ data: { name: 'Regular Test', email: `user-${suffix}@example.test`, passwordHash: 'unused', role: 'USER' } });
    adminId = admin.id; userId = user.id;
    adminToken = signToken({ sub: admin.id, role: 'ADMIN', email: admin.email });
    userToken = signToken({ sub: user.id, role: 'USER', email: user.email });
  });

  afterAll(async () => {
    if (eventIds.length) {
      await prisma.booking.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    }
    if (adminId) await prisma.user.deleteMany({ where: { id: { in: [adminId, userId] } } });
    await prisma.$disconnect();
  });

  test('requires admin authorization for event creation, update, deletion and inventory changes', async () => {
    const payload = { eventCode: `DENIED-${unique()}`, name: 'Denied Event', venue: 'Test Venue', category: 'Concert', startsAt: new Date(Date.now() + 86_400_000).toISOString(), pricePaise: 1000, availableSeats: 10 };
    expect((await request(app).post('/api/events').send(payload)).status).toBe(401);
    expect((await request(app).post('/api/events').set('Authorization', `Bearer ${userToken}`).send(payload)).status).toBe(403);
    const event = await createEvent();
    expect((await request(app).put(`/api/events/${event.id}`).set('Authorization', `Bearer ${userToken}`).send({ name: 'Changed' })).status).toBe(403);
    expect((await request(app).post(`/api/events/${event.id}/add-seats`).set('Authorization', `Bearer ${userToken}`).send({ seats: 5 })).status).toBe(403);
    expect((await request(app).delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${userToken}`)).status).toBe(403);
  });

  test('rejects duplicate event codes on create and update', async () => {
    const first = await createEvent();
    const second = await createEvent();
    const duplicateCreate = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      eventCode: first.eventCode, name: 'Duplicate Code', venue: 'Venue', category: 'Music',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(), pricePaise: 1000, availableSeats: 5,
    });
    expect(duplicateCreate.status).toBe(409);
    const duplicateUpdate = await request(app).put(`/api/events/${second.id}`).set('Authorization', `Bearer ${adminToken}`).send({ eventCode: first.eventCode });
    expect(duplicateUpdate.status).toBe(409);
  });

  test('lists upcoming events and searches by name, venue, category, date and price', async () => {
    const event = await createEvent({ name: 'Unique Jazz Showcase', venue: 'Blue Hall', category: 'Jazz', pricePaise: 22000 });
    const all = await request(app).get('/api/events');
    expect(all.status).toBe(200);
    expect(all.body.events.some((item: { id: string }) => item.id === event.id)).toBe(true);

    const byName = await request(app).get('/api/events/search').query({ q: 'Unique Jazz' });
    expect(byName.body.events.some((item: { id: string }) => item.id === event.id)).toBe(true);
    const byVenue = await request(app).get('/api/events/search').query({ q: 'Blue Hall' });
    expect(byVenue.body.events.some((item: { id: string }) => item.id === event.id)).toBe(true);
    const byCategory = await request(app).get('/api/events/search').query({ category: 'Jazz' });
    expect(byCategory.body.events.some((item: { id: string }) => item.id === event.id)).toBe(true);
    const byPrice = await request(app).get('/api/events/search').query({ minPrice: 22000, maxPrice: 22000 });
    expect(byPrice.body.events.some((item: { id: string }) => item.id === event.id)).toBe(true);
    const byDate = await request(app).get('/api/events/search').query({ from: new Date(Date.now() + 6 * 86_400_000).toISOString(), to: new Date(Date.now() + 8 * 86_400_000).toISOString() });
    expect(byDate.body.events.some((item: { id: string }) => item.id === event.id)).toBe(true);
  });

  test('admin can update an event, add seats, and delete an event without bookings', async () => {
    const event = await createEvent({ availableSeats: 10 });
    const update = await request(app).put(`/api/events/${event.id}`).set('Authorization', `Bearer ${adminToken}`).send({ name: 'Updated Concert' });
    expect(update.status).toBe(200);
    expect(update.body.event.name).toBe('Updated Concert');
    const add = await request(app).post(`/api/events/${event.id}/add-seats`).set('Authorization', `Bearer ${adminToken}`).send({ seats: 7 });
    expect(add.status).toBe(200);
    expect(add.body.event.availableSeats).toBe(17);
    const remove = await request(app).delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(remove.status).toBe(204);
    eventIds.splice(eventIds.indexOf(event.id), 1);
  });

  test('rejects invalid search ranges and past event creation', async () => {
    expect((await request(app).get('/api/events/search').query({ minPrice: 500, maxPrice: 100 })).status).toBe(400);
    const past = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      eventCode: `PAST-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: 'Past Event', venue: 'Venue', category: 'Music',
      startsAt: new Date(Date.now() - 60_000).toISOString(), pricePaise: 1000, availableSeats: 10,
    });
    expect(past.status).toBe(400);
  });

// ADDITIONAL_EVENT_EDGE_CASE_TESTS

  test('returns 404 for events that do not exist', async () => {
    const missingId = `missing-${unique()}`;

    expect((await request(app).get(`/api/events/${missingId}`)).status).toBe(404);

    expect((await request(app)
      .put(`/api/events/${missingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({name: 'Updated'})).status).toBe(404);

    expect((await request(app)
      .post(`/api/events/${missingId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({seats: 5})).status).toBe(404);
  });

  test.each([
    [{from: 'invalid-date'}, 'invalid from date'],
    [{to: 'invalid-date'}, 'invalid to date'],
    [{from: new Date(Date.now() + 8 * 86400000).toISOString(), to: new Date(Date.now() + 6 * 86400000).toISOString()}, 'reversed dates'],
    [{minPrice: -1}, 'negative minimum price'],
    [{maxPrice: -1}, 'negative maximum price'],
    [{minPrice: 1.5}, 'fractional minimum price'],
    [{maxPrice: 1.5}, 'fractional maximum price'],
  ])('rejects invalid search filters: %s', async (filters: Record<string, string | number>, _label: string) => {
    const response = await request(app)
      .get('/api/events/search')
      .query(filters);

    expect(response.status).toBe(400);
  });

  test('rejects invalid seat additions and inventory overflow', async () => {
    const event = await createEvent();

    for (const seats of [0, -1, 1.5, 2147483648]) {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({seats});

      expect(response.status).toBe(400);
    }

    const fullInventoryEvent = await createEvent({
      availableSeats: 2147483647,
    });

    const overflow = await request(app)
      .post(`/api/events/${fullInventoryEvent.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({seats: 1});

    expect(overflow.status).toBe(400);
  });
});
