import { answered, answerSchema, type AskAccount } from './command';
import { type AccountRecord, EMPTY_RECORD } from './record';

/**
 * Accounts kept in a map by their address, answering through JSON as the
 * Durable Objects do.
 */
export function accountsInMemory() {
  const records = new Map<string, AccountRecord>();
  const ask: AskAccount = async (address, command) => {
    const after = answered(records.get(address) ?? EMPTY_RECORD, command);
    records.set(address, after.record);
    return answerSchema.parse(await Response.json(after.answer).json());
  };
  return { records, ask };
}
