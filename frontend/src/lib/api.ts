import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_URL||'http://localhost:4000/api'});
api.interceptors.request.use(config=>{const token=localStorage.getItem('token');if(token)config.headers.Authorization=`Bearer ${token}`;return config;});
export type EventItem={id:string;eventCode:string;name:string;venue:string;category:string;description:string;startsAt:string;pricePaise:number;availableSeats:number;totalSeats:number};
export type Booking={id:string;tickets:number;totalPaise:number;status:'CONFIRMED'|'CANCELLED';createdAt:string;event:EventItem};
export const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(paise/100);
export const dateLabel=(value:string)=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
