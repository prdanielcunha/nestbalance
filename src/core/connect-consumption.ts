/**
 * PROVISIONAL presentation boundary for Hub #521 / NestBalance #151.
 * Not a network or entitlement contract. No wallet, price table, debit, or checkout here.
 * A future server adapter must authenticate, revalidate, and map the canonical Hub response.
 */
export type ConnectMeter = { available: number; total: number };
export type ConnectConsumption = {
  contractLabel: string;
  priceMinor: number;
  currency: string;
  statusLabel: string;
  version: string;
  updatedAt: string;
  messages: ConnectMeter;
  usedMessages: number;
  voice: ConnectMeter;
  transcriptionSeconds: ConnectMeter;
  images: ConnectMeter;
  pdfPages: ConnectMeter;
  visualReportsIncluded: boolean;
  renewalAt: string | null;
};
export type ConnectView =
  | { kind: 'loading' | 'unavailable' | 'forbidden' }
  | { kind: 'ready'; data: ConnectConsumption };
export interface HubConsumptionReader {
  // Bound to an already authenticated, server-authorized contract and actor.
  read(): Promise<unknown>;
}
export const unavailableConnectReader: HubConsumptionReader = {
  async read() { throw new Error('Central contract not configured'); }
};
const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const isDate = (s: unknown): s is string => typeof s === 'string' && Number.isFinite(Date.parse(s));
const isLabel = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= 200;
function isMeter(v: unknown): v is ConnectMeter {
  if (!v || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  return isCount(m.available) && isCount(m.total) && m.available <= m.total;
}
export function isConnectConsumption(v: unknown): v is ConnectConsumption {
  if (!v || typeof v !== 'object') return false;
  const d = v as Record<string, unknown>;
  return isLabel(d.contractLabel) && isCount(d.priceMinor) &&
    typeof d.currency === 'string' && /^[A-Z]{3}$/.test(d.currency) &&
    isLabel(d.statusLabel) && isLabel(d.version) && isDate(d.updatedAt) &&
    isMeter(d.messages) && isCount(d.usedMessages) &&
    d.usedMessages <= d.messages.total - d.messages.available &&
    isMeter(d.voice) && isMeter(d.transcriptionSeconds) &&
    isMeter(d.images) && isMeter(d.pdfPages) &&
    typeof d.visualReportsIncluded === 'boolean' &&
    (d.renewalAt === null || isDate(d.renewalAt));
}
/** No stale or default-zero fallback; this is presentation only, never authorization. */
export async function loadConnectView(reader: HubConsumptionReader = unavailableConnectReader): Promise<ConnectView> {
  try {
    const data = await reader.read();
    return isConnectConsumption(data) ? { kind: 'ready', data } : { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}
/** Checkout and paid actions deliberately remain impossible in this slice. */
export const connectPaidActionsEnabled = false;
