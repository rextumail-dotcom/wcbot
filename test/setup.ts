import { initTestDb, closeDb } from '../src/db/index.js';

beforeEach(() => {
  initTestDb();
});

afterEach(() => {
  closeDb();
});
