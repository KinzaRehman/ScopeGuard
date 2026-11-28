// Entry point: listen only. App wiring lives in app.js, data in store.js.
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDb, isMongoConnected } from './config/db.js';
import { seedMongoIfEmpty } from './seed.js';

const app = createApp();

async function start() {
  await connectDb();
  if (isMongoConnected()) {
    try {
      await seedMongoIfEmpty();
    } catch (err) {
      console.log('MongoDB seeding skipped:', err.message);
    }
  }
  app.listen(env.port, () => {
    console.log(`ScopeGuard server listening on port ${env.port} (${isMongoConnected() ? 'mongo' : 'demo'} mode)`);
  });
}

start();
