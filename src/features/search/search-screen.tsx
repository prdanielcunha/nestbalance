'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ProductTopbar} from '@/src/features/navigation/product-topbar';
import {ScopeViewSwitch,useFinancialView} from '@/src/features/privacy/scope-view-switch';
import {usePrivateText} from '@/src/features/privacy/money-value';
import {useI18n} from '@/src/i18n/locale-provider';
import {searchHousehold,type SearchResult} from '@/src/lib/repositories/search';

export function SearchScreen({householdId}:{householdId:string}){
  const {locale}=useI18n();
  const l=(pt:string,en:string,es:string)=>locale==='en'?en:locale==='es'?es:pt;
  const privateText=usePrivateText();
  const [view,setView]=useFinancialView();
  const [query,setQuery]=useState('');
  const [retry,setRetry]=useState(0);
  const normalized=query.trim();
  const [state,setState]=useState<{key:string;status:'loading'|'ready'|'error';results:SearchResult[];more:boolean}|null>(null);
  const key=JSON.stringify([householdId,view,normalized,retry]);
  useEffect(()=>{
    if(normalized.length<2){setState(null);return;}
    const controller=new AbortController();
    setState({key,status:'loading',results:[],more:false});
    const timer=window.setTimeout(()=>{
      void searchHousehold(householdId,normalized,view,controller.signal)
        .then(data=>{if(!controller.signal.aborted)setState({key,status:'ready',results:data.results,more:data.moreResults});})
        .catch(()=>{if(!controller.signal.aborted)setState({key,status:'error',results:[],more:false});});
    },300);
    return ()=>{controller.abort();window.clearTimeout(timer);};
  },[key,householdId,normalized,view]);
  // Never display a prior response after switching the Lar, scope or query.
  const current=state?.key===key?state:null;
  const label=(type:SearchResult['type'])=>({
    movement:l('Movimento','Movement','Movimiento'),commitment:l('Compromisso','Bill','Compromiso'),
    account:l('Conta','Account','Cuenta'),pot:l('Cofrinho','Savings pot','Alcancía'),document:l('Documento','Document','Documento')
  })[type];
  const allowed=new Set(['/','/movements','/accounts','/pots','/documents']);
  return <main className="app-shell assistant-shell">
    <ProductTopbar section={l('Busca','Search','Búsqueda')}/>
    <ScopeViewSwitch value={view} onChange={setView}/>
    <section className="assistant-hero">
      <h1>{l('Encontre na sua vida financeira','Find in your financial life','Encuentra en tu vida financiera')}</h1>
      <p>{l('Busca em registros recentes autorizados. Documentos são pesquisados pelo nome; use Documentos para buscar pelo conteúdo.','Search recent records you can access. Documents are matched by name; use Documents to search their contents.','Busca registros recientes autorizados. Los documentos se buscan por nombre; usa Documentos para buscar por contenido.')}</p>
      <div className="assistant-composer">
        <label htmlFor="universal-search">{l('O que procura?','What are you looking for?','¿Qué buscas?')}</label>
        <input id="universal-search" type="search" value={query} onChange={event=>setQuery(event.target.value)} maxLength={100} autoComplete="off" style={{minHeight:44,width:'100%',fontSize:'1rem'}}/>
      </div>
      <div aria-live="polite" aria-busy={normalized.length>=2&&(!current||current.status==='loading')}>
        {normalized.length<2?<p>{l('Digite pelo menos duas letras.','Enter at least two letters.','Escribe al menos dos letras.')}</p>:
          !current||current.status==='loading'?<p>{l('Buscando…','Searching…','Buscando…')}</p>:
          current.status==='error'?<div><p role="alert">{l('Busca indisponível. Confira a conexão e tente novamente.','Search unavailable. Check your connection and try again.','Búsqueda no disponible. Comprueba la conexión e inténtalo de nuevo.')}</p><button className="primary-button" onClick={()=>setRetry(n=>n+1)}>{l('Tentar novamente','Try again','Reintentar')}</button></div>:
          <>{current.results.length===0&&<p>{l('Nada encontrado nos registros recentes.','No matches in recent records.','No hay coincidencias en registros recientes.')}</p>}
          <ul style={{listStyle:'none',padding:0,display:'grid',gap:8}}>
            {current.results.filter(item=>allowed.has(item.href)).map(item=><li key={item.type+':'+item.id} style={{overflowWrap:'anywhere'}}>
              <Link href={item.href} className="household-pill" style={{display:'flex',flexWrap:'wrap',gap:8,minHeight:44,alignItems:'center'}}>
                <span>{label(item.type)}</span><strong>{privateText(item.label)}</strong>{item.secondary&&<small>{privateText(item.secondary)}</small>}
              </Link>
            </li>)}
          </ul>
          {current.more&&<p>{l('Refine a busca para encontrar mais resultados.','Refine your search for more results.','Refina la búsqueda para encontrar más resultados.')}</p>}</>}
      </div>
    </section>
  </main>;
}
