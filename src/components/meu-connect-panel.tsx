import type { ConnectMeter, ConnectView } from '../core/connect-consumption';
import styles from './meu-connect-panel.module.css';

const copy = {
  'pt-BR': { title:'Meu Connect', loading:'Consultando o Hub…', unavailable:'Saldo indisponível no momento. Suas finanças continuam disponíveis.', forbidden:'Você não tem permissão para ver este consumo.', messages:'Mensagens disponíveis', used:'utilizadas', available:'disponível', resources:'Recursos do seu pacote', voice:'Respostas em áudio', stt:'Transcrição de áudios', photos:'Fotos e comprovantes', pdf:'Páginas de PDF', reports:'Relatórios visuais', included:'Incluídos', notIncluded:'Não incluídos', renewal:'Renovação', updated:'Atualizado em', recharge:'Adicionar mensagens', history:'Histórico, alertas e recargas aguardam integração central.', min:'min' },
  en: { title:'My Connect', loading:'Checking with the Hub…', unavailable:'Balance temporarily unavailable. Your finances remain available.', forbidden:'You do not have permission to view this usage.', messages:'Available messages', used:'used', available:'available', resources:'Your package resources', voice:'Voice responses', stt:'Audio transcription', photos:'Photos and receipts', pdf:'PDF pages', reports:'Visual reports', included:'Included', notIncluded:'Not included', renewal:'Renewal', updated:'Updated', recharge:'Add messages', history:'History, alerts and top-ups await central integration.', min:'min' },
  es: { title:'Mi Connect', loading:'Consultando el Hub…', unavailable:'Saldo no disponible temporalmente. Tus finanzas siguen disponibles.', forbidden:'No tienes permiso para ver este consumo.', messages:'Mensajes disponibles', used:'utilizados', available:'disponible', resources:'Recursos de tu paquete', voice:'Respuestas de voz', stt:'Transcripción de audio', photos:'Fotos y comprobantes', pdf:'Páginas de PDF', reports:'Informes visuales', included:'Incluidos', notIncluded:'No incluidos', renewal:'Renovación', updated:'Actualizado el', recharge:'Añadir mensajes', history:'El historial, las alertas y las recargas esperan la integración central.', min:'min' }
} as const;
type Locale = keyof typeof copy;
function Meter({ label, value, locale, minutes = false }: {label:string;value:ConnectMeter;locale:Locale;minutes?:boolean}) {
  const n = new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const divisor = minutes ? 60 : 1;
  const labelValue = n.format(value.available / divisor) + '/' + n.format(value.total / divisor) + (minutes ? ' '+copy[locale].min : '');
  return <div className={styles.meter}>
    <div className={styles.line}><span>{label}</span><strong>{labelValue}</strong></div>
    <progress aria-label={label} aria-valuetext={labelValue} max={Math.max(1,value.total)} value={value.available}/>
  </div>;
}
/** Isolated presentation only. Do not mount until the Hub reader and permissions are certified. */
export function MeuConnectPanel({ view, locale = 'pt-BR' }: {view:ConnectView;locale?:Locale}) {
  const c=copy[locale];
  if(view.kind !== 'ready') return <section className={styles.panel} aria-label={c.title}><h2>{c.title}</h2><p role="status">{view.kind === 'loading' ? c.loading : view.kind === 'forbidden' ? c.forbidden : c.unavailable}</p></section>;
  const d=view.data;
  const n=new Intl.NumberFormat(locale);
  const p=new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:0});
  const money=new Intl.NumberFormat(locale,{style:'currency',currency:d.currency});
  const date=new Intl.DateTimeFormat(locale,{dateStyle:'medium'});
  const fraction=d.messages.total ? d.messages.available/d.messages.total : 0;
  return <section className={styles.panel} aria-label={c.title}>
    <header className={styles.header}>
      <span className={styles.mark} aria-hidden="true">C</span>
      <div className={styles.heading}><h2>{c.title}</h2><span>{d.contractLabel}</span></div>
      <div className={styles.price}><strong>{money.format(d.priceMinor/100)}</strong><span>{d.statusLabel}</span></div>
    </header>
    <div className={styles.balance}>
      <span>{c.messages}</span>
      <div className={styles.number}><strong>{n.format(d.messages.available)}</strong><span>/ {n.format(d.messages.total)}</span></div>
      <progress className={styles.mainProgress} aria-label={c.messages} aria-valuetext={n.format(d.messages.available)+' / '+n.format(d.messages.total)} max={Math.max(1,d.messages.total)} value={d.messages.available}/>
      <div className={styles.line}><span>{n.format(d.usedMessages)} {c.used}</span><span>{p.format(fraction)} {c.available}</span></div>
    </div>
    <div className={styles.resources}>
      <h3>{c.resources}</h3>
      <Meter label={c.voice} value={d.voice} locale={locale}/>
      <Meter label={c.stt} value={d.transcriptionSeconds} locale={locale} minutes/>
      <Meter label={c.photos} value={d.images} locale={locale}/>
      <Meter label={c.pdf} value={d.pdfPages} locale={locale}/>
      <div className={styles.line}><span>{c.reports}</span><strong>{d.visualReportsIncluded?c.included:c.notIncluded}</strong></div>
    </div>
    <footer className={styles.footer}>
      {d.renewalAt && <span>{c.renewal}: {date.format(new Date(d.renewalAt))}</span>}
      <span>{c.updated}: {date.format(new Date(d.updatedAt))}</span>
      <button type="button" disabled>{c.recharge}</button>
      <small>{c.history}</small>
    </footer>
  </section>;
}
