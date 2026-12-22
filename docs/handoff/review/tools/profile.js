// Usage: EXT_PATH=<extension dir> node measure.js   (run under xvfb-run)
const { runTests } = require('/home/claude/workspace/hm-venus/node_modules/@vscode/test-electron');
const path = require('path');
const MAIN = path.resolve(__dirname, '../..');
runTests({
  vscodeExecutablePath: path.join(MAIN, '.vscode-test/vscode-linux-arm64-1.151.1/code'),
  extensionDevelopmentPath: process.env.EXT_PATH || MAIN,
  extensionTestsPath: path.join(__dirname, 'profile-tests.js'),
  extensionTestsEnv: { MEASURE_CONFIG: process.env.MEASURE_CONFIG || 'Loop stress', PROFILE_OUT: process.env.PROFILE_OUT },
  launchArgs: [path.join(MAIN, 'review/test-programs'), '--disable-gpu', '--disable-extensions',
    '--user-data-dir=' + require('fs').mkdtempSync(require('os').tmpdir() + '/measure-')],
}).catch(e => { console.error(e); process.exit(1); });
