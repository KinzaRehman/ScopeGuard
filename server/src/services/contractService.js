// Contract service: read access to the seeded contract, notes, invoices
// and flags. No HTTP logic here; controllers call these functions.
// Every getter takes the signed-in user and enforces tenancy, visibility
// and redaction. The UI also hides things, but this is the enforcement point.
import { getStore, getFlag, computeKpis } from '../store.js';
import {
  visibleItems, redactFlag, redactInvoice, redactKpis, DEAL_ID,
} from './access.js';

export function getContract(user) {
  return getStore().contract;
}

export function getNotes(user) {
  // Internal notes only for their own org; shared notes for both parties.
  return visibleItems(user, getStore().notes);
}

export function getInvoices(user) {
  return getStore().invoices.map((inv) => redactInvoice(user, inv));
}

export function getFlags(user) {
  return getStore().flags.map((f) => redactFlag(user, f));
}

export function getFlagById(id, user) {
  const flag = getFlag(id);
  if (!flag) return null;
  return user ? redactFlag(user, flag) : flag;
}

// Raw (unredacted) flag, for server-side use only: review actions and
// explanations need the real amounts. Never return this to a client.
export function getRawFlagById(id) {
  return getFlag(id);
}

export function getKpis(user) {
  return redactKpis(user, computeKpis());
}

export function getMilestones() {
  return getStore().milestones;
}

export function getDealId() {
  return DEAL_ID;
}

export default {
  getContract, getNotes, getInvoices, getFlags, getFlagById, getRawFlagById,
  getKpis, getMilestones, getDealId,
};
