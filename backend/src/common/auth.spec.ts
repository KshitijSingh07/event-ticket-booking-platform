import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { signToken, authenticate, adminOnly, TokenUser } from './auth';

describe('Authentication utilities', () => {
  const originalSecret = process.env.JWT_ACCESS_SECRET;
  const originalExpiresIn = process.env.JWT_EXPIRES_IN;
  const secret = 'test-secret-that-is-at-least-32-characters-long';

  const user: TokenUser = {
    sub: 'user-123',
    role: 'USER',
    email: 'user@example.com',
  };

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = secret;
    delete process.env.JWT_EXPIRES_IN;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
    else process.env.JWT_ACCESS_SECRET = originalSecret;

    if (originalExpiresIn === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalExpiresIn;
  });

  describe('signToken', () => {
    it('creates a verifiable token containing the user claims', () => {
      const token = signToken(user);
      const decoded = jwt.verify(token, secret) as TokenUser;

      expect(decoded).toMatchObject(user);
    });

    it('uses the configured token expiry when supplied', () => {
      process.env.JWT_EXPIRES_IN = '5m';

      const token = signToken(user);
      const decoded = jwt.decode(token) as jwt.JwtPayload;

      expect(decoded.exp! - decoded.iat!).toBe(300);
    });

    it('rejects a missing JWT secret', () => {
      delete process.env.JWT_ACCESS_SECRET;

      expect(() => signToken(user)).toThrow(
        'JWT_ACCESS_SECRET must be at least 32 characters',
      );
    });

    it('rejects a short JWT secret', () => {
      process.env.JWT_ACCESS_SECRET = 'short-secret';

      expect(() => signToken(user)).toThrow(
        'JWT_ACCESS_SECRET must be at least 32 characters',
      );
    });
  });

  describe('authenticate', () => {
    let req: Request;
    let res: Response;
    let next: NextFunction;

    beforeEach(() => {
      req = { headers: {} } as Request;
      res = {} as Response;
      next = jest.fn();
    });

    it('rejects a missing authorization header', () => {
      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 401, message: 'Authentication required' }),
      );
    });

    it('rejects a non-Bearer authorization header', () => {
      req.headers.authorization = 'Basic token';

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 401, message: 'Authentication required' }),
      );
    });

    it('attaches a verified user to the request', () => {
      req.headers.authorization = `Bearer ${signToken(user)}`;

      authenticate(req, res, next);

      expect(req.user).toMatchObject(user);
      expect(next).toHaveBeenCalledWith();
    });

    it('rejects an invalid token', () => {
      req.headers.authorization = 'Bearer invalid-token';

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 401, message: 'Invalid or expired token' }),
      );
    });

    it('rejects an expired token', () => {
      const expiredToken = jwt.sign(user, secret, { expiresIn: '-1s' });
      req.headers.authorization = `Bearer ${expiredToken}`;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 401, message: 'Invalid or expired token' }),
      );
    });

    it('maps verification failure caused by a missing secret to HTTP 401', () => {
      delete process.env.JWT_ACCESS_SECRET;
      req.headers.authorization = `Bearer ${jwt.sign(user, secret)}`;

      authenticate(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 401, message: 'Invalid or expired token' }),
      );
    });
  });

  describe('adminOnly', () => {
    let req: Request;
    let res: Response;
    let next: NextFunction;

    beforeEach(() => {
      req = {} as Request;
      res = {} as Response;
      next = jest.fn();
    });

    it('allows an ADMIN user', () => {
      req.user = { ...user, role: 'ADMIN' };

      adminOnly(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('rejects a regular USER', () => {
      req.user = user;

      adminOnly(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 403, message: 'Admin access required' }),
      );
    });

    it('rejects a request without an authenticated user', () => {
      adminOnly(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 403, message: 'Admin access required' }),
      );
    });
  });
});
