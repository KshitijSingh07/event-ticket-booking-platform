import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../common/prisma';
import { HttpError } from '../common/errors';
import { signToken } from '../common/auth';
const router = Router();
const credentials = z.object({ email: z.string().email().transform(v=>v.toLowerCase()), password: z.string().min(8).max(72) });
router.post('/register', async (req,res,next) => { try {
  const body = credentials.extend({ name: z.string().trim().min(2).max(80) }).parse(req.body);
  const passwordHash = await bcrypt.hash(body.password, 12);
  const user = await prisma.user.create({ data: { name: body.name, email: body.email, passwordHash }, select: { id:true,name:true,email:true,role:true } });
  res.status(201).json({ user, token: signToken({ sub:user.id, role:user.role, email:user.email }) });
} catch(e) { next(e); } });
router.post('/login', async (req,res,next) => { try {
  const body = credentials.parse(req.body); const user = await prisma.user.findUnique({ where:{email:body.email} });
  if (!user || !(await bcrypt.compare(body.password,user.passwordHash))) throw new HttpError(401,'Invalid email or password');
  res.json({ user:{id:user.id,name:user.name,email:user.email,role:user.role}, token:signToken({sub:user.id,role:user.role,email:user.email}) });
} catch(e) { next(e); } });
export default router;
