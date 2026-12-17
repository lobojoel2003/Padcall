// Start the built server on a fresh database for end-to-end tests.
import { rmSync } from 'node:fs';

const db = process.env.PADCALL_DB ?? 'test-results/e2e.db';
for (const suffix of ['', '-wal', '-shm']) rmSync(db + suffix, { force: true });
process.env.PADCALL_DB = db;
await import('../server.js');
