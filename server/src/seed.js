// Seed script: `npm run seed`. Connects to MongoDB if MONGODB_URI is set,
// seeds collections only when they are empty, and re-applies any saved
// review actions to the in-memory flags. In demo mode (no MongoDB) it just
// prints the seeded totals from the flag engine.
import { connectDb, isMongoConnected, disconnectDb } from './config/db.js';
import { seed, flatLines } from './services/demoData.js';
import { runFlagEngine } from './services/flagEngine.js';
import { Contract } from './models/Contract.js';
import { TeamNote } from './models/TeamNote.js';
import { Invoice } from './models/Invoice.js';
import { Flag } from './models/Flag.js';
import { Milestone } from './models/Milestone.js';
import { ReviewAction } from './models/ReviewAction.js';
import { Organization } from './models/Organization.js';
import { User } from './models/User.js';
import { Deal } from './models/Deal.js';
import { ORGS, DEALS, seedUsersWithHashes, DEAL_ID } from './services/access.js';
import { getStore, applyReview } from './store.js';

export async function seedMongoIfEmpty() {
  const data = seed();
  const engine = runFlagEngine({
    lines: flatLines(),
    terms: data.contract.terms,
    notes: data.notes,
  });
  const contractId = data.contract.id;

  // Tenancy: orgs, the shared deal, and demo users (bcrypt hashes, demo-only).
  if ((await Organization.countDocuments()) === 0) {
    await Organization.insertMany(ORGS);
  }
  if ((await Deal.countDocuments()) === 0) {
    await Deal.insertMany(DEALS);
  }
  if ((await User.countDocuments()) === 0) {
    await User.insertMany(seedUsersWithHashes());
  }

  if ((await Contract.countDocuments()) === 0) {
    await Contract.create({ ...data.contract, contractId, dealId: DEAL_ID, buyerOrgId: 'org-bright', sellerOrgId: 'org-northside' });
  }
  if ((await TeamNote.countDocuments()) === 0) {
    const store = getStore();
    await TeamNote.insertMany(
      data.notes.map((n) => {
        const seeded = store.notes.find((s) => s.id === n.id) || {};
        return { ...n, noteId: n.id, contractId, dealId: DEAL_ID, orgId: seeded.orgId || 'org-bright', visibility: seeded.visibility || 'internal' };
      }),
    );
  }
  if ((await Invoice.countDocuments()) === 0) {
    await Invoice.insertMany(
      data.invoices.map((inv) => ({ ...inv, invoiceId: inv.id, contractId, dealId: DEAL_ID, buyerOrgId: 'org-bright', sellerOrgId: 'org-northside' })),
    );
  }
  if ((await Flag.countDocuments()) === 0) {
    await Flag.insertMany(
      engine.flags.map((f) => ({ ...f, flagId: f.id, contractId, dealId: DEAL_ID })),
    );
  }
  if ((await Milestone.countDocuments()) === 0) {
    await Milestone.insertMany(
      data.milestones.map((m) => ({ ...m, milestoneId: m.id, contractId, dealId: DEAL_ID })),
    );
  }
  // Re-apply saved review actions to the in-memory store.
  const actions = await ReviewAction.find().sort({ createdAt: 1 }).lean();
  for (const a of actions) {
    applyReview(a.flagId, a.action, a.note);
  }
  return engine;
}

async function main() {
  const data = seed();
  const engine = runFlagEngine({
    lines: flatLines(),
    terms: data.contract.terms,
    notes: data.notes,
  });
  await connectDb();
  if (isMongoConnected()) {
    await seedMongoIfEmpty();
    console.log('MongoDB seeded (only empty collections were filled).');
    await disconnectDb();
  } else {
    getStore();
    console.log('Demo mode: no MongoDB, in-memory seeded data only.');
  }
  console.log(`Invoices: ${data.invoices.length}, notes: ${data.notes.length}, flags: ${engine.flags.length}`);
  console.log(`Total billed: $${engine.totalBilled}, expected: $${engine.totalExpected}, gap: $${engine.gap}, at risk: $${engine.totalAtRisk}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export default { seedMongoIfEmpty };
