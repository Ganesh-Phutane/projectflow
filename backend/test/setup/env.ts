import { prepareEnv } from './test-env';

// Runs before every e2e test file (jest "setupFiles"), i.e. before src/config/env.ts is first imported.
prepareEnv();
