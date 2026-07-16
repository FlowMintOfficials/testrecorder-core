/**
 * Suite type for suite-level setup/teardown and run order.
 * A suite is a named collection of tests with optional setup/teardown.
 */

export interface Suite {
  /** Unique identifier */
  id: string;
  /** Suite name */
  name: string;
  /** Optional description */
  description?: string;
  /** Test IDs in run order (first = run first) */
  testIds: string[];
  /** Optional: test ID to run once before all tests (e.g. login) */
  setupTestId?: string | null;
  /** Optional: test ID to run once after all tests (e.g. logout) */
  teardownTestId?: string | null;
  createdAt: number;
  updatedAt: number;
}
