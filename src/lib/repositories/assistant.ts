'use client';
import { getBrowserAuthToken } from '@/src/lib/browser-auth-token';
import type { AssistantAnswer } from '@/src/core/assistant';
import type { FinancialView } from '@/src/features/privacy/scope-view-switch';
import type { AppLocale } from '@/src/core/locale';

export type AssistantAnswerResponse={
  ok:true;
  answer:AssistantAnswer;
  grounded:true;
  locale:AppLocale;
  asOf:string;
  view:FinancialView;
};

export async function askFinanceAssistant(householdId:string,question:string,view:FinancialView='household',signal?:AbortSignal){
  const token=await getBrowserAuthToken();

  const response=await fetch('/api/assistant/answer',{
    method:'POST',
    headers:{'content-type':'application/json',authorization:`Bearer ${token}`},
    body:JSON.stringify({householdId,question,view}),
    cache:'no-store',signal
  });
  const json=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(json.error||'ASSISTANT_ANSWER_FAILED');
  if(json.ok!==true||json.grounded!==true||json.view!==view) throw new Error('ASSISTANT_SCOPE_MISMATCH');
  return json as AssistantAnswerResponse;
}
