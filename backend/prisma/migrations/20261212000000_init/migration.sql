CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');
CREATE TABLE "User" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'USER', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Event" (
  "id" TEXT NOT NULL, "eventCode" TEXT NOT NULL, "name" TEXT NOT NULL, "venue" TEXT NOT NULL,
  "category" TEXT NOT NULL, "description" TEXT NOT NULL DEFAULT '', "startsAt" TIMESTAMP(3) NOT NULL,
  "pricePaise" INTEGER NOT NULL, "availableSeats" INTEGER NOT NULL, "totalSeats" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Event_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Event_pricePaise_check" CHECK ("pricePaise" >= 0),
  CONSTRAINT "Event_availableSeats_check" CHECK ("availableSeats" >= 0),
  CONSTRAINT "Event_totalSeats_check" CHECK ("totalSeats" >= "availableSeats")
);
CREATE TABLE "Booking" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "eventId" TEXT NOT NULL, "tickets" INTEGER NOT NULL,
  "unitPricePaise" INTEGER NOT NULL, "totalPaise" INTEGER NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED', "idempotencyKey" TEXT NOT NULL, "cancellationIdempotencyKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "cancelledAt" TIMESTAMP(3),
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Booking_tickets_check" CHECK ("tickets" >= 1),
  CONSTRAINT "Booking_money_check" CHECK ("unitPricePaise" >= 0 AND "totalPaise" >= 0),
  CONSTRAINT "Booking_total_check" CHECK ("totalPaise" = "unitPricePaise" * "tickets"),
  CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Booking_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL, "actorId" TEXT, "action" TEXT NOT NULL, "resourceType" TEXT NOT NULL,
  "resourceId" TEXT NOT NULL, "metadata" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Event_eventCode_key" ON "Event"("eventCode");
CREATE UNIQUE INDEX "Booking_idempotencyKey_key" ON "Booking"("idempotencyKey");
CREATE UNIQUE INDEX "Booking_cancellationIdempotencyKey_key" ON "Booking"("cancellationIdempotencyKey");
CREATE INDEX "Event_startsAt_idx" ON "Event"("startsAt");
CREATE INDEX "Event_category_startsAt_idx" ON "Event"("category", "startsAt");
CREATE INDEX "Event_name_idx" ON "Event"("name");
CREATE INDEX "Booking_userId_createdAt_idx" ON "Booking"("userId", "createdAt");
CREATE INDEX "Booking_eventId_status_idx" ON "Booking"("eventId", "status");
CREATE INDEX "AuditLog_resourceType_resourceId_idx" ON "AuditLog"("resourceType", "resourceId");
