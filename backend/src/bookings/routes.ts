import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../common/prisma';
import { authenticate } from '../common/auth';
import { HttpError } from '../common/errors';
import { calculateTotal } from './booking-domain';
const router=Router();
router.use(authenticate);
export const eventBookingRouter=Router();
eventBookingRouter.use(authenticate);
router.get('/me',async(req,res,next)=>{try{const bookings=await prisma.booking.findMany({where:{userId:req.user!.sub},include:{event:true},orderBy:{createdAt:'desc'}});res.json({bookings});}catch(e){next(e);}});
router.post('/:id/cancel',async(req,res,next)=>{try{
 const cancellationKey=req.header('Idempotency-Key');if(!cancellationKey||cancellationKey.length<8||cancellationKey.length>128)throw new HttpError(400,'Idempotency-Key header (8-128 chars) is required');
 const replay=await prisma.booking.findUnique({where:{cancellationIdempotencyKey:cancellationKey},include:{event:true}});if(replay){if(replay.id!==req.params.id||replay.userId!==req.user!.sub)throw new HttpError(409,'Idempotency key was already used for another cancellation');return res.json({booking:replay,replayed:true});}
 const booking=await prisma.$transaction(async tx=>{
  const current=await tx.booking.findUnique({where:{id:req.params.id},include:{event:true}});
  if(!current)throw new HttpError(404,'Booking not found');
  if(current.userId!==req.user!.sub)throw new HttpError(403,'You cannot cancel another user\'s booking');
  if(current.status==='CANCELLED')throw new HttpError(409,'Booking is already cancelled');
  if(current.event.startsAt<=new Date())throw new HttpError(400,'Cancellation is allowed only before the event starts');
  const changed=await tx.booking.updateMany({where:{id:current.id,status:'CONFIRMED'},data:{status:'CANCELLED',cancelledAt:new Date(),cancellationIdempotencyKey:cancellationKey}});
  if(changed.count!==1)throw new HttpError(409,'Booking was already changed');
  await tx.event.update({where:{id:current.eventId},data:{availableSeats:{increment:current.tickets}}});
  return tx.booking.findUniqueOrThrow({where:{id:current.id},include:{event:true}});
 });res.json({booking,replayed:false});
 }catch(e){
  const key=req.header('Idempotency-Key');
  if(key){
   try{const existing=await prisma.booking.findUnique({where:{cancellationIdempotencyKey:key},include:{event:true}});
    if(existing){if(existing.id===req.params.id&&existing.userId===req.user!.sub)return res.json({booking:existing,replayed:true});return next(new HttpError(409,'Idempotency key was already used for another cancellation'));}
   }catch(lookupError){return next(lookupError);}
  }
  next(e);
 }});
eventBookingRouter.post('/:id/book',async(req,res,next)=>{try{
 const {tickets}=z.object({tickets:z.number().int().min(1).max(10)}).parse(req.body);const key=req.header('Idempotency-Key');if(!key||key.length<8||key.length>128)throw new HttpError(400,'Idempotency-Key header (8-128 chars) is required');
 const previous=await prisma.booking.findUnique({where:{idempotencyKey:key},include:{event:true}});if(previous){if(previous.userId!==req.user!.sub || previous.eventId!==req.params.id || previous.tickets!==tickets)throw new HttpError(409,'Idempotency key was already used for a different request');return res.json({booking:previous,replayed:true});}
 const booking=await prisma.$transaction(async tx=>{
  const event=await tx.event.findUnique({where:{id:req.params.id}});if(!event)throw new HttpError(404,'Event not found');if(event.startsAt<=new Date())throw new HttpError(400,'Past events cannot be booked');
  let totalPaise:number;try{totalPaise=calculateTotal(event.pricePaise,tickets);}catch{throw new HttpError(400,'Booking total exceeds the supported amount');}if(totalPaise>2_147_483_647)throw new HttpError(400,'Booking total exceeds the supported amount');
  const changed=await tx.event.updateMany({where:{id:event.id,availableSeats:{gte:tickets},startsAt:{gt:new Date()}},data:{availableSeats:{decrement:tickets}}});
  if(changed.count!==1)throw new HttpError(409,'Insufficient seats available or event has started');
  return tx.booking.create({data:{userId:req.user!.sub,eventId:event.id,tickets,unitPricePaise:event.pricePaise,totalPaise,idempotencyKey:key},include:{event:true}});
 });res.status(201).json({booking,replayed:false});
 }catch(e){
  const key=req.header('Idempotency-Key');
  if(key){
   try{const existing=await prisma.booking.findUnique({where:{idempotencyKey:key},include:{event:true}});
    if(existing){if(existing.userId===req.user!.sub&&existing.eventId===req.params.id&&existing.tickets===req.body?.tickets)return res.status(200).json({booking:existing,replayed:true});return next(new HttpError(409,'Idempotency key was already used for a different request'));}
   }catch(lookupError){return next(lookupError);}
  }
  next(e);
 }});
export default router;
