import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import authRoutes from './auth/routes';
import eventRoutes from './events/routes';
import bookingRoutes, {eventBookingRouter} from './bookings/routes';
import {errorHandler} from './common/errors';
import {prisma} from './common/prisma';
import {openApiSpec} from './openapi';

// swagger-ui-express ships its runtime middleware; use its JS API without widening app types.
const swaggerUi: any = require('swagger-ui-express');

export const app=express();
app.use(helmet());
app.use(cors({origin:process.env.CLIENT_ORIGIN||'http://localhost:5173'}));
app.use(express.json({limit:'1mb'}));
app.use(rateLimit({windowMs:60_000,limit:120,standardHeaders:true,legacyHeaders:false,skip:()=>process.env.NODE_ENV==='test'}));

app.get('/api/health',(_req,res)=>res.json({status:'ok',timestamp:new Date().toISOString()}));
app.get('/api/ready',async(_req,res)=>{
  try { await prisma.$queryRaw`SELECT 1`; res.json({status:'ready'}); }
  catch { res.status(503).json({status:'not_ready'}); }
});
app.get('/api/openapi.json',(_req,res)=>res.json(openApiSpec));
app.use('/api/docs',(req,res,next)=>{res.removeHeader('Content-Security-Policy');next();},swaggerUi.serve,swaggerUi.setup(openApiSpec));
app.use('/api/auth',authRoutes);
app.use('/api/events',eventRoutes);
app.use('/api/events',eventBookingRouter);
app.use('/api/bookings',bookingRoutes);
app.use(errorHandler);
