import { closeAllTestDatabases } from "../data/helpers/sqljs-driver";

/**
 * Frees the sql.js WASM databases each test file opened. Registered via
 * `setupFilesAfterEnv` for both Jest projects so workers exit cleanly.
 */
afterAll(() => {
  closeAllTestDatabases();
});
