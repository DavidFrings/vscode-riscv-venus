### Task 9: Venus Options tree (`feat/options-tree`)

**Files:** Modify `src/menu/venusMenu.ts`, `package.json` (`menus.view/title`), `CHANGELOG.md`; Create `src/test/suite/venusMenu.test.ts`

**Interfaces:** `VenusMenuItem` gains optional constructor param `icon?: string` → sets `this.iconPath = new vscode.ThemeIcon(icon)`.

- [ ] Step 1: Write failing test `src/test/suite/venusMenu.test.ts`:
  ```ts
  suite('VenusMenuProvider', () => {
    test('root items have icons and Views is expanded', async () => {
      const p = new VenusMenuProvider();
      const root = await p.getChildren();
      const views = root.find(i => i.label === 'Views')!;
      assert.strictEqual(views.collapsibleState, vscode.TreeItemCollapsibleState.Expanded);
      root.forEach(i => assert.ok(i.iconPath instanceof vscode.ThemeIcon, i.label));
    });
    test('Views lists Terminal and every view has an icon', async () => {
      const p = new VenusMenuProvider();
      const views = (await p.getChildren()).find(i => i.label === 'Views')!;
      const children = await p.getChildren(views);
      assert.ok(children.some(c => c.label === 'Terminal' && c.command?.command === 'riscv-venus.openTerminal'));
      children.forEach(c => assert.ok(c.iconPath instanceof vscode.ThemeIcon, c.label));
    });
  });
  ```
- [ ] Step 2: Run tests → both fail.
- [ ] Step 3: Implement. Icons: Views `list-flat`, Assembly `file-binary`, Led Matrix `circuit-board`, Memory `symbol-number`, Seven Segment Board `dashboard`, Robot UI `robot` (fallback `hubot` if `robot` codicon missing in VS Code 1.48 – check `codicon` list), Terminal `terminal`, Open Settings `settings-gear`, Set Variable Format `symbol-variable`, Open Documentation `book`. "Views" uses `TreeItemCollapsibleState.Expanded`. Remove the `view/title` menu entry with `when: view == venusAssembly` (leave `"menus": {}` out entirely if it becomes empty).
- [ ] Step 4: Standard check → new tests pass.
- [ ] Step 5: Screenshots via `node review/tools/shoot.js {dark,light} phase1-options-tree-after` (layout shot shows the tree).
- [ ] Step 6: CHANGELOG line: `* Venus Options: add Terminal, icons, expand Views by default`.
- [ ] Step 7: Commit `feat: improve venus options tree`.

