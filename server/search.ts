import type { Request, Response } from 'express';
import { adminDb } from './firebase-admin.js';
import { requireFirebaseUser, requireHouseholdMember } from './auth.js';
import { matchesFinancialView, type FinancialView } from '../src/core/privacy.js';
import { searchRecords, searchTokens, type SearchableRecord } from '../src/core/search.js';

function text(value:unknown, max=160){return typeof value==='string'?value.trim().slice(0,max):'';}
function fail(res:Response,status:number,code:string){return res.status(status).json({ok:false,error:code});}

export async function universalSearch(req:Request,res:Response){
  res.setHeader('Cache-Control','private, no-store');
  try{
    const user=await requireFirebaseUser(req);
    const householdId=typeof req.body?.householdId==='string'?req.body.householdId:'';
    const query=typeof req.body?.query==='string'?req.body.query.normalize('NFKC').trim():'';
    const view:FinancialView=req.body?.view??'household';
    await requireHouseholdMember(householdId,user.uid,'read');
    if(view!=='household'&&view!=='personal'&&view!=='all') return fail(res,400,'INVALID_SEARCH_VIEW');
    if(query.length<2||query.length>100||!searchTokens(query).length) return fail(res,400,'INVALID_SEARCH_QUERY');
    const household=adminDb.collection('households').doc(householdId);
    const [transactions,commitments,accounts,pots,evidence]=await Promise.all([
      household.collection('transactions').orderBy('createdAt','desc').limit(201).get(),
      household.collection('commitments').orderBy('createdAt','desc').limit(101).get(),
      household.collection('accounts').limit(101).get(),
      household.collection('savingsPots').limit(101).get(),
      household.collection('evidenceAssets').orderBy('createdAt','desc').limit(101).get()
    ]);
    const visible=(docs:typeof transactions.docs,max:number)=>docs.slice(0,max).filter(doc=>{
      const d=doc.data();
      // Legacy records without scope remain household data per the canonical privacy contract.
      // Unknown explicit scopes are not searchable.
      return (d.scope==null||d.scope==='personal'||d.scope==='household')&&matchesFinancialView(d,user.uid,view);
    });
    const records:SearchableRecord[]=[];
    for(const doc of visible(transactions.docs,200)){
      const d=doc.data();records.push({id:doc.id,type:'movement',label:text(d.description),secondary:text(d.observedOn,32),keywords:[text(d.category)]});
    }
    for(const doc of visible(commitments.docs,100)){
      const d=doc.data();records.push({id:doc.id,type:'commitment',label:text(d.description),keywords:[text(d.category)]});
    }
    for(const doc of visible(accounts.docs,100)){
      const d=doc.data();if(d.status==='archived')continue;
      records.push({id:doc.id,type:'account',label:text(d.name),secondary:text(d.institutionName)});
    }
    for(const doc of visible(pots.docs,100)){
      const d=doc.data();if(d.status==='archived')continue;
      records.push({id:doc.id,type:'pot',label:text(d.name),secondary:text(d.institutionName)});
    }
    for(const doc of visible(evidence.docs,100)){
      const d=doc.data();if(d.status!=='accepted'||d.immutable!==true)continue;
      records.push({id:doc.id,type:'document',label:text(d.originalName)});
    }
    const matches=searchRecords(records.filter(record=>record.label),query,25);
    const results=matches.slice(0,24).map(({id,type,label,secondary})=>({
      id,type,label,secondary:secondary||null,
      href:type==='movement'?'/movements':type==='commitment'?'/':type==='account'?'/accounts':type==='pot'?'/pots':'/documents'
    }));
    // A member removed during the read cannot receive the result.
    await requireHouseholdMember(householdId,user.uid,'read');
    // Always mark the recent-only search window; do not expose counts of private records.
    return res.json({ok:true,results,coverage:'recent',moreResults:matches.length>24});
  }catch(err:any){
    const safe=['AUTH_REQUIRED','INVALID_SESSION','INVALID_HOUSEHOLD','HOUSEHOLD_ACCESS_DENIED'];
    return fail(res,err.statusCode||500,safe.includes(err.message)?err.message:'UNIVERSAL_SEARCH_FAILED');
  }
}
