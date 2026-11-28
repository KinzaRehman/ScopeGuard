import { isMongoConnected } from '../config/db.js';

export function getHealth(req, res) {
  const mongo = isMongoConnected();
  res.json({
    status: 'ok',
    mode: mongo ? 'mongo' : 'demo',
    db: mongo ? 'connected' : 'in-memory demo data',
  });
}

export default { getHealth };
