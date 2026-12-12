
import { PrismaClient } from '@prisma/client';

const runDb =
  process.env.RUN_DB_INTEGRATION === 'true' ? describe : describe.skip;

runDb('PostgreSQL booking concurrency invariants', () => {
  const db = new PrismaClient();

  let userId = '';
  const eventIds: string[] = [];
  const bookingIds: string[] = [];

  async function createEvent(seats: number) {
    const event = await db.event.create({
      data: {
        eventCode: `RACE-${Date.now()}-${Math.random()
          .toString(16)
          .slice(2)}`,
        name: 'Race test',
        venue: 'Test venue',
        category: 'Test',
        startsAt: new Date(Date.now() + 86_400_000),
        pricePaise: 10_000,
        availableSeats: seats,
        totalSeats: seats,
      },
    });

    eventIds.push(event.id);
    return event;
  }

  beforeAll(async () => {
    const user = await db.user.create({
      data: {
        name: 'Concurrency Test',
        email: `concurrency-${Date.now()}@example.test`,
        passwordHash: 'not-used',
      },
    });

    userId = user.id;
  });

  afterAll(async () => {
    if (eventIds.length) {
      await db.booking.deleteMany({
        where: { eventId: { in: eventIds } },
      });
    }

    if (bookingIds.length) {
      await db.booking.deleteMany({
        where: { id: { in: bookingIds } },
      });
    }

    if (eventIds.length) {
      await db.event.deleteMany({
        where: { id: { in: eventIds } },
      });
    }

    if (userId) {
      await db.user.delete({
        where: { id: userId },
      });
    }

    await db.$disconnect();
  });

  // TEST 1: 100 concurrent attempts for one available seat.
  // Exactly one transaction must successfully create a booking.
  test(
    '100 simultaneous attempts for the final seat produce exactly one booking',
    async () => {
      const event = await createEvent(1);

      const attempts = await Promise.all(
        Array.from({ length: 100 }, (_, i) =>
          db.$transaction(async (tx) => {
            const changed = await tx.event.updateMany({
              where: {
                id: event.id,
                availableSeats: { gte: 1 },
                startsAt: { gt: new Date() },
              },
              data: {
                availableSeats: { decrement: 1 },
              },
            });

            if (changed.count !== 1) {
              return false;
            }

            const booking = await tx.booking.create({
              data: {
                userId,
                eventId: event.id,
                tickets: 1,
                unitPricePaise: 10_000,
                totalPaise: 10_000,
                idempotencyKey: `last-seat-${Date.now()}-${i}`,
              },
            });

            bookingIds.push(booking.id);
            return true;
          })
        )
      );

      const successfulAttempts = attempts.filter(
        (result) => result === true
      );

      expect(successfulAttempts).toHaveLength(1);

      const updatedEvent = await db.event.findUniqueOrThrow({
        where: { id: event.id },
      });

      expect(updatedEvent.availableSeats).toBe(0);

      const bookingCount = await db.booking.count({
        where: {
          eventId: event.id,
          status: 'CONFIRMED',
        },
      });

      expect(bookingCount).toBe(1);
    },
    30_000
  );

  // TEST 2: 1,000 attempts against 37 available seats.
  // Exactly 37 bookings must succeed.
  test(
    '1,000 attempts never allocate more tickets than the initial inventory',
    async () => {
      const event = await createEvent(37);
      let successes = 0;

      for (let start = 0; start < 1000; start += 100) {
        const batch = await Promise.all(
          Array.from({ length: 100 }, (_, offset) => {
            const index = start + offset;

            return db.$transaction(async (tx) => {
              const changed = await tx.event.updateMany({
                where: {
                  id: event.id,
                  availableSeats: { gte: 1 },
                  startsAt: { gt: new Date() },
                },
                data: {
                  availableSeats: { decrement: 1 },
                },
              });

              if (changed.count !== 1) {
                return false;
              }

              const booking = await tx.booking.create({
                data: {
                  userId,
                  eventId: event.id,
                  tickets: 1,
                  unitPricePaise: 10_000,
                  totalPaise: 10_000,
                  idempotencyKey: `bounded-${Date.now()}-${index}`,
                },
              });

              bookingIds.push(booking.id);
              return true;
            });
          })
        );

        successes += batch.filter(
          (result) => result === true
        ).length;
      }

      expect(successes).toBe(37);

      const updatedEvent = await db.event.findUniqueOrThrow({
        where: { id: event.id },
      });

      expect(updatedEvent.availableSeats).toBe(0);

      const bookingCount = await db.booking.count({
        where: {
          eventId: event.id,
          status: 'CONFIRMED',
        },
      });

      expect(bookingCount).toBe(37);
    },
    60_000
  );

  // TEST 3: A failed booking insert must roll back the seat decrement.
  test(
    'failed booking insert rolls back the inventory decrement',
    async () => {
      const event = await createEvent(2);
      const duplicateKey = `duplicate-${Date.now()}`;

      const existing = await db.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 1,
          unitPricePaise: 10_000,
          totalPaise: 10_000,
          idempotencyKey: duplicateKey,
        },
      });

      bookingIds.push(existing.id);

      await expect(
        db.$transaction(async (tx) => {
          const changed = await tx.event.updateMany({
            where: {
              id: event.id,
              availableSeats: { gte: 1 },
            },
            data: {
              availableSeats: { decrement: 1 },
            },
          });

          if (changed.count !== 1) {
            throw new Error('Unexpected inventory failure');
          }

          await tx.booking.create({
            data: {
              userId,
              eventId: event.id,
              tickets: 1,
              unitPricePaise: 10_000,
              totalPaise: 10_000,
              idempotencyKey: duplicateKey,
            },
          });
        })
      ).rejects.toBeTruthy();

      const updatedEvent = await db.event.findUniqueOrThrow({
        where: { id: event.id },
      });

      expect(updatedEvent.availableSeats).toBe(2);
    },
    30_000
  );
});
