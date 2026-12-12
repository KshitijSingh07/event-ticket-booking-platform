import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../src/app';
import { prisma } from '../src/common/prisma';

const runDb = process.env.RUN_DB_INTEGRATION === 'true' ? describe : describe.skip;
const unique = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

runDb('Authentication API integration', () => {
  const email = `auth-${unique()}@example.test`;
  const password = 'Correct-Horse-42!';
  let userId = '';

  afterAll(async () => {
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  test('registers a user, stores a password hash, and returns a usable JWT', async () => {
    const response = await request(app).post('/api/auth/register')
      .send({ name: 'Integration User', email, password });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe(email);
    expect(response.body.token).toEqual(expect.any(String));
    userId = response.body.user.id;

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(stored.passwordHash).not.toBe(password);
    expect(await bcrypt.compare(password, stored.passwordHash)).toBe(true);
    const protectedResponse = await request(app).get('/api/bookings/me')
      .set('Authorization', `Bearer ${response.body.token}`);
    expect(protectedResponse.status).toBe(200);
  });

  test('rejects duplicate email registration with a clear conflict', async () => {
    const response = await request(app).post('/api/auth/register')
      .send({ name: 'Duplicate User', email, password });
    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/unique/i);
  });

  test('logs in with valid credentials and rejects an incorrect password', async () => {
    const success = await request(app).post('/api/auth/login').send({ email, password });
    expect(success.status).toBe(200);
    expect(success.body.token).toEqual(expect.any(String));

    const failure = await request(app).post('/api/auth/login')
      .send({ email, password: 'wrong-password-123' });
    expect(failure.status).toBe(401);
  });

  test('rejects malformed registration and login payloads', async () => {
    const register = await request(app).post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });
    const login = await request(app).post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'short' });
    expect(register.status).toBe(400);
    expect(login.status).toBe(400);
  });
});
