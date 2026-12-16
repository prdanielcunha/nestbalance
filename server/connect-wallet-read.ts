import type {Request,Response} from 'express';
import {requireFirebaseUser,requireHouseholdMember} from './auth.js';
import {parseWalletHolder,readCanonicalWallet} from '../src/core/connect-wallet-read.js';
/** Default-off read-only route; Hub remains commercial authority. */
export async function connectWalletRead(req:Request,res:Response){
 res.setHeader('Cache-Control','private, no-store');
 const fail=(status:number,error:string)=>res.status(status).json({ok:false,error});
 if(process.env.NESTBALANCE_CONNECT_USAGE_ENABLED!=='true')return fail(404,'CONNECT_USAGE_DISABLED');
 try{
  const user=await requireFirebaseUser(req);
  let holder;
  try{holder=parseWalletHolder(req.body);}catch{return fail(400,'INVALID_CONNECT_HOLDER');}
  if(holder.kind==='personal'&&holder.ref!==user.uid)return fail(403,'CONNECT_USAGE_FORBIDDEN');
  if(holder.kind==='household')await requireHouseholdMember(holder.ref,user.uid);
  const token=req.header('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if(!token)return fail(401,'AUTH_REQUIRED');
  const snapshot=await readCanonicalWallet({holder,actorUid:user.uid,token,signal:AbortSignal.timeout(8000)});
  // Revalidate membership and session after the remote read, before returning data.
  const fresh=await requireFirebaseUser(req);
  if(fresh.uid!==user.uid)return fail(403,'CONNECT_USAGE_FORBIDDEN');
  if(holder.kind==='household')await requireHouseholdMember(holder.ref,user.uid);
  if(snapshot.validUntilMs<=Date.now())return fail(503,'CONNECT_USAGE_UNAVAILABLE');
  return res.json({ok:true,snapshot});
 }catch(e){
  const code=(e as {statusCode?:number;message?:string})?.statusCode;
  if(code===401)return fail(401,'AUTH_REQUIRED');
  if(code===403||(e instanceof Error&&e.message==='WALLET_FORBIDDEN'))return fail(403,'CONNECT_USAGE_FORBIDDEN');
  return fail(503,'CONNECT_USAGE_UNAVAILABLE');
 }
}
