import { Request, Response, NextFunction } from 'express';
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (typeof err === 'object' && err && 'issues' in err) return res.status(400).json({ error: 'Validation failed', details: (err as any).issues });
  if (typeof err === 'object' && err && 'code' in err) {
    const code=(err as any).code;
    if(code==='P2002') return res.status(409).json({ error: 'A record with this unique value already exists' });
    if(code==='P2025') return res.status(404).json({ error: 'Requested record was not found' });
    if(code==='P2003') return res.status(409).json({ error: 'This record is referenced by existing data and cannot be changed' });
  }
  console.error(err); return res.status(500).json({ error: 'Internal server error' });
}
