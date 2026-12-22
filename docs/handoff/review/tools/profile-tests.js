// Runs inside VS Code: CPU-profiles the extension host while MEASURE_CONFIG runs, writes PROFILE_OUT.
const vscode = require('vscode');
const inspector = require('inspector');
const fs = require('fs');
exports.run = async () => {
  const s = new inspector.Session(); s.connect();
  const post = (m, p) => new Promise((r, j) => s.post(m, p || {}, (e, res) => e ? j(e) : r(res)));
  const folder = vscode.workspace.workspaceFolders[0];
  const done = new Promise(r => vscode.debug.onDidTerminateDebugSession(r));
  await new Promise(r => setTimeout(r, 3000));
  await post('Profiler.enable'); await post('Profiler.setSamplingInterval', { interval: 1000 }); await post('Profiler.start');
  const t1 = Date.now();
  await vscode.debug.startDebugging(folder, process.env.MEASURE_CONFIG || 'Loop stress');
  await done;
  const { profile } = await post('Profiler.stop');
  fs.writeFileSync(process.env.PROFILE_OUT, JSON.stringify(profile));
  console.log('elapsed_ms=' + (Date.now() - t1));
};
