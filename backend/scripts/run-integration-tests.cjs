
// Run integration tests in a dedicated test environment.
process.env.NODE_ENV = 'test';
process.env.RUN_DB_INTEGRATION = 'true';

const { run } = require('jest');

run(['--runInBand', ...process.argv.slice(2)]);
