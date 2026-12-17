'use client';
import {useEffect,useRef,useState} from 'react';
import type {User} from 'firebase/auth';
import {parseWalletSnapshot,type WalletSnapshot} from '../core/connect-wallet-read';
import styles from './meu-connect-panel.module.css';
const copy={
 'pt-BR':{title:'Meu Connect',personal:'Pessoal',household:'Lar',scope:'Titularidade dos créditos',refresh:'Consultar consumo',loading:'Consultando…',unavailable:'Consumo indisponível. Suas finanças continuam disponíveis.',forbidden:'Sem acesso a esta carteira.',messages:'Mensagens',voiceReplies:'Respostas em áudio',sttSeconds:'Transcrição (segundos)',images:'Imagens',pdfPages:'Páginas de PDF',reports:'Relatórios',available:'disponíveis',updated:'Atualizado em',hint:'Os créditos pessoais e do Lar são separados. Nenhuma cobrança é realizada nesta consulta.'},
 en:{title:'My Connect',personal:'Personal',household:'Household',scope:'Credit holder',refresh:'Check usage',loading:'Checking…',unavailable:'Usage unavailable. Your finances remain available.',forbidden:'No access to this wallet.',messages:'Messages',voiceReplies:'Voice replies',sttSeconds:'Transcription (seconds)',images:'Images',pdfPages:'PDF pages',reports:'Reports',available:'available',updated:'Updated',hint:'Personal and household credits are separate. This check never charges you.'},
 es:{title:'Mi Connect',personal:'Personal',household:'Hogar',scope:'Titular de los créditos',refresh:'Consultar consumo',loading:'Consultando…',unavailable:'Consumo no disponible. Tus finanzas siguen disponibles.',forbidden:'Sin acceso a esta cartera.',messages:'Mensajes',voiceReplies:'Respuestas de voz',sttSeconds:'Transcripción (segundos)',images:'Imágenes',pdfPages:'Páginas PDF',reports:'Informes',available:'disponibles',updated:'Actualizado',hint:'Los créditos personales y del hogar están separados. Esta consulta no realiza cobros.'}
} as const;
type Locale=keyof typeof copy;
type View={key:string;kind:'loading'|'unavailable'|'forbidden'}|{key:string;kind:'ready';snapshot:WalletSnapshot};
export function ConnectWalletUsagePanel({user,householdId,locale}:{user:User;householdId:string;locale:Locale}){
 const t=copy[locale], [kind,setKind]=useState<'personal'|'household'>('personal');
 const key=JSON.stringify([user.uid,kind,kind==='personal'?user.uid:householdId]);
 const [view,setView]=useState<View|null>(null);
 const active=view?.key===key?view:null;
 const request=useRef<AbortController|null>(null),generation=useRef(0);
 useEffect(()=>{setView(null);return()=>{generation.current++;request.current?.abort();};},[key,user]);
 useEffect(()=>{
  if(active?.kind!=='ready')return;
  const timeout=window.setTimeout(()=>setView(v=>v===active?null:v),Math.max(0,active.snapshot.validUntilMs-Date.now()));
  const hide=()=>{if(document.visibilityState==='hidden'){generation.current++;request.current?.abort();setView(null);}};
  document.addEventListener('visibilitychange',hide);
  return()=>{window.clearTimeout(timeout);document.removeEventListener('visibilitychange',hide);};
 },[active]);
 async function refresh(){
  request.current?.abort();const controller=new AbortController();request.current=controller;
  const ticket=++generation.current;setView({key,kind:'loading'});
  const timer=window.setTimeout(()=>controller.abort(),10000);
  const current=()=>ticket===generation.current;
  try{
   const token=await user.getIdToken();
   if(controller.signal.aborted||!current())return;
   const r=await fetch('/api/connect/usage',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({kind,ref:kind==='personal'?user.uid:householdId}),cache:'no-store',redirect:'error',signal:controller.signal});
   if(!current())return;
   if(r.status===401||r.status===403){setView({key,kind:'forbidden'});return;}
   if(!r.ok)throw Error('unavailable');
   const raw=await r.text();if(raw.length>65536||controller.signal.aborted)throw Error('unavailable');
   const body=JSON.parse(raw);
   if(body.ok!==true||!body.snapshot?.scope)throw Error('unavailable');
   // Server independently verified scope against Hub discovery and session.
   const snapshot=parseWalletSnapshot({success:true,snapshot:body.snapshot},body.snapshot.scope,body.snapshot.validUntilMs,Date.now());
   if(current()&&!controller.signal.aborted)setView({key,kind:'ready',snapshot});
  }catch{if(current())setView({key,kind:'unavailable'});}
  finally{window.clearTimeout(timer);if(current()&&controller.signal.aborted)setView({key,kind:'unavailable'});}
 }
 const n=new Intl.NumberFormat(locale),date=new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'});
 const snapshot=active?.kind==='ready'&&active.snapshot.validUntilMs>Date.now()?active.snapshot:null;
 return <section className={styles.panel} aria-label={t.title}>
  <h2>{t.title}</h2><small>{t.hint}</small>
  <label>{t.scope}<select className="premium-input" value={kind} onChange={e=>{generation.current++;request.current?.abort();setView(null);setKind(e.target.value==='household'?'household':'personal');}}><option value="personal">{t.personal}</option><option value="household">{t.household}</option></select></label>
  <button type="button" className="primary-button" disabled={active?.kind==='loading'} onClick={()=>void refresh()}>{active?.kind==='loading'?t.loading:t.refresh}</button>
  {active?.kind==='unavailable'&&<p role="status">{t.unavailable}</p>}{active?.kind==='forbidden'&&<p role="status">{t.forbidden}</p>}
  {snapshot&&<div className={styles.resources} role="status">
   {([...Object.entries(snapshot.meters),...(snapshot.reportUsage?[['reports',snapshot.reportUsage] as const]:[])] as [keyof WalletSnapshot['meters']|'reports',WalletSnapshot['meters']['messages']][]).map(([name,meter])=><div key={name} className={styles.meter}><div className={styles.line}><span>{t[name]}</span><strong>{n.format(meter.available)} / {n.format(meter.granted)} {t.available}</strong></div><progress aria-label={t[name]} max={Math.max(1,meter.granted)} value={meter.available}/></div>)}
   <small>{t.updated}: {date.format(new Date(snapshot.asOfMs))}</small>
  </div>}
 </section>;
}
