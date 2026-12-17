'use client';
import { getBrowserAuthToken } from '@/src/lib/browser-auth-token';
import type { FinancialView } from '@/src/core/privacy';
export type SearchResult={id:string;type:'movement'|'commitment'|'account'|'pot'|'document';label:string;secondary:string|null;href:string};
export async function searchHousehold(householdId:string,query:string,view:FinancialView,signal:AbortSignal){
  const token=await getBrowserAuthToken();
  const response=await fetch('/api/search',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${token}`},body:JSON.stringify({householdId,query,view}),cache:'no-store',signal});
  if(!response.ok) throw new Error('SEARCH_FAILED');
  return await response.json() as {ok:true;results:SearchResult[];coverage:'recent';moreResults:boolean};
}
