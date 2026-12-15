import { readConnectFinancialDomain, type ConnectFinancialRead, type ConnectReadPorts } from '../src/core/connect-domain-read.js';
import { readFinanceAssistant } from './assistant.js';

type NativeAnswer = Awaited<ReturnType<typeof readFinanceAssistant>>;

/**
 * Server-only composition point, intentionally not registered as an HTTP route.
 * The production grant verifier must come from the certified Hub/Connect contract.
 */
export function createConnectAssistantReader(verifyGrant?: ConnectReadPorts<NativeAnswer>['verifyGrant']){
  return (request: ConnectFinancialRead) => readConnectFinancialDomain<NativeAnswer>(
    request,
    verifyGrant ? {
      verifyGrant,
      readDomain: ({actorUid,householdId,scope,question}) =>
        readFinanceAssistant({actorUid,householdId,question,requestedView:scope})
    } : undefined
  );
}
