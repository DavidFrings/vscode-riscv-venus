// Runs inside VS Code: starts the "LED stress" config and prints elapsed_ms.
const vscode = require('vscode');
exports.run = async () => {
  const folder = vscode.workspace.workspaceFolders[0];
  const t0 = Date.now();
  const done = new Promise(r => vscode.debug.onDidTerminateDebugSession(r));
  await new Promise(r => setTimeout(r, 3000)); // let extension host settle
  const t1 = Date.now();
  const ok = await vscode.debug.startDebugging(folder, process.env.MEASURE_CONFIG || 'LED stress');
  if (!ok) throw new Error('startDebugging failed');
  await done;
  console.log('elapsed_ms=' + (Date.now() - t1));
};
