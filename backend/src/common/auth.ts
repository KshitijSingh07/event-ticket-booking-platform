import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { HttpError } from './errors';
export type TokenUser = { sub: string; role: 'USER'|'ADMIN'; email: string };
declare global { namespace Express { interface Request { user?: TokenUser } } }
export function signToken(user: TokenUser) { const secret = process.env.JWT_ACCESS_SECRET; if (!secret || secret.length < 32) throw new Error('JWT_ACCESS_SECRET must be at least 32 characters'); return jwt.sign(user, secret, { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as jwt.SignOptions['expiresIn'] }); }
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  try { const header = req.headers.authorization; if (!header?.startsWith('Bearer ')) throw new HttpError(401, 'Authentication required'); req.user = jwt.verify(header.slice(7), process.env.JWT_ACCESS_SECRET!) as TokenUser; next(); }
  catch (e) { next(e instanceof HttpError ? e : new HttpError(401, 'Invalid or expired token')); }
}
export function adminOnly(req: Request, _res: Response, next: NextFunction) { if (req.user?.role !== 'ADMIN') return next(new HttpError(403, 'Admin access required')); next(); }
