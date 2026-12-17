import {matchesFinancialView,scopedCommitmentKey,type FinancialView} from './privacy.js';

export type InboxRecord={id:string;kind:'document'|'invoice'|'movement'|'commitment'|'account'|'pot'|'snapshot';data:Record<string,unknown>;createdAtMs:number};
export function buildInbox(records:InboxRecord[],uid:string,view:FinancialView){
  const visible=records.filter(({data})=>(data.scope==null||data.scope==='personal'||data.scope==='household')&&matchesFinancialView(data,uid,view));
  const linked=new Set<string>();
  for(const {kind,data} of visible){
    if(kind==='document')continue;
    const ids=[...(Array.isArray(data.evidenceIds)?data.evidenceIds:[]),data.evidenceId,data.sourceEvidenceId,data.canonicalEvidenceId];
    for(const id of ids)if(typeof id==='string'&&id){const key=scopedCommitmentKey(id,data);if(key)linked.add(key);}
  }
  const items=visible.flatMap(({id,kind,data,createdAtMs})=>{
    let stage:'processing'|'review'|'resolved';
    let title:unknown;
    if(kind==='document'){
      const isLinked=[id,data.canonicalEvidenceId].some(x=>typeof x==='string'&&linked.has(scopedCommitmentKey(x,data)??''));
      stage=data.status==='awaiting_upload'?'processing':isLinked||data.status==='duplicate'?'resolved':data.extractionState==='pending'?'processing':'review';
      title=data.originalName;
    }else if(kind==='invoice'){
      stage=data.status==='complete'?'resolved':'review';title=data.invoiceKey;
    }else if(kind==='movement'||kind==='commitment'){
      if(data.source!=='universal_capture')return [];
      stage=Array.isArray(data.needsReview)&&data.needsReview.length?'review':'resolved';title=data.description;
    }else return [];
    return [{id:kind+':'+id,kind,stage,title:typeof title==='string'?title.slice(0,160):'',scope:data.scope==='personal'?'personal':'household',createdAtMs}];
  }).sort((a,b)=>b.createdAtMs-a.createdAtMs||a.id.localeCompare(b.id)).slice(0,160);
  return {items,counts:{review:items.filter(x=>x.stage==='review').length,processing:items.filter(x=>x.stage==='processing').length,resolved:items.filter(x=>x.stage==='resolved').length},coverage:'recent' as const};
}
