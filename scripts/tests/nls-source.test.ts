import { describe, expect, it } from 'vitest';
import { findHardcodedPresentationStrings, stripComments } from '../../.github/scripts/nls-source.ts';

describe('stripComments', () => {
  it('removes line and block comments', () => {
    const stripped = stripComments('probe.ts', "const key = 'chat.copy'; // chat.empty\n/* chat.empty */\n");
    expect(stripped).toContain("'chat.copy'");
    expect(stripped).not.toContain('chat.empty');
  });

  it('preserves strings, templates and regex literals', () => {
    const source = "const a = 'chat.copy'; const b = `chat.${kind}`; const r = /[\"']/;";
    expect(stripComments('probe.ts', source)).toBe(source);
  });

  it('does not let a regex literal swallow a following comment', () => {
    const stripped = stripComments('probe.ts', 'const r = /["]/; // chat.empty\n');
    expect(stripped).toContain('const r = /["]/;');
    expect(stripped).not.toContain('chat.empty');
  });

  it('does not treat division as a regex', () => {
    const stripped = stripComments('probe.ts', 'const x = a / b; // chat.empty\n');
    expect(stripped).not.toContain('chat.empty');
  });

  it('strips a line comment that starts right after a colon', () => {
    const stripped = stripComments('probe.ts', "const labels = { first:// chat.copied\n  'value',\n};\n");
    expect(stripped).not.toContain('chat.copied');
    expect(stripped).toContain("'value'");
  });

  it('strips a colon comment even when the property is named like a URL scheme', () => {
    const stripped = stripComments('probe.ts', "const labels = { http:// chat.copied\n  'value',\n};\n");
    expect(stripped).not.toContain('chat.copied');
    expect(stripped).toContain("'value'");
  });

  it('keeps URLs in strings and JSX text', () => {
    const source = "const url = 'https://example.com'; // chat.copied\nconst link = <p>https://example.com</p>;\n";
    const stripped = stripComments('probe.tsx', source);
    expect(stripped).toContain("'https://example.com'");
    expect(stripped).toContain('<p>https://example.com</p>');
    expect(stripped).not.toContain('chat.copied');
  });

  it('keeps JSX closing tags intact', () => {
    const stripped = stripComments('probe.tsx', 'const view = <div></div>; // chat.empty\n');
    expect(stripped).toContain('<div></div>');
    expect(stripped).not.toContain('chat.empty');
  });

  it('preserves line count', () => {
    const source = 'const a = 1;\n// b\n/* c\nd */\nconst e = 2;';
    expect(stripComments('probe.ts', source).split('\n')).toHaveLength(5);
  });
});

describe('findHardcodedPresentationStrings', () => {
  it('flags literal messages passed to show helpers and dialogs', () => {
    const source = [
      "showSaveFailure(parent, new Error('The destination folder already contains a media folder'));",
      "dialog.showMessageBox(parent, { type: 'error', message: nls.t('project.dialog.error.alreadyExists') });",
      "dialog.showMessageBox(parent, { type: 'error', message: 'Raw message' });",
      "dialog.showErrorBox('Raw title', nls.t('project.dialog.error.alreadyExists'));",
      "showProjectDialogError(parent, title, 'Raw detail');",
      'showSaveFailure(parent, new Error(`Raw template ${detail}`));',
    ].join('\n');

    expect(findHardcodedPresentationStrings('probe.ts', source)).toEqual([
      { line: 1, text: 'The destination folder already contains a media folder' },
      { line: 3, text: 'Raw message' },
      { line: 4, text: 'Raw title' },
      { line: 5, text: 'Raw detail' },
      { line: 6, text: 'Raw template' },
    ]);
  });

  it('finds literals inside concatenations, conditionals and template substitutions', () => {
    const source = [
      "showProjectDialogError(parent, title, 'Could not save: ' + detail);",
      "showProjectDialogError(parent, title, kind === 'error' ? 'Raw A' : 'Raw B');",
      'showProjectDialogError(parent, title, `${detail}`);',
      "showProjectDialogError(parent, title, `${'Raw message'}`);",
      "showProjectDialogError(parent, title, nls.t('project.dialog.error.saveFailed', detail) + detail);",
    ].join('\n');

    expect(findHardcodedPresentationStrings('probe.ts', source)).toEqual([
      { line: 1, text: 'Could not save:' },
      { line: 2, text: 'Raw A' },
      { line: 2, text: 'Raw B' },
      { line: 4, text: 'Raw message' },
    ]);
  });

  it('checks filter names but not extensions in open/save dialogs', () => {
    const source = [
      "dialog.showOpenDialog(parent, { filters: [{ name: 'Images', extensions: ['png'] }] });",
      "dialog.showSaveDialog(parent, { filters: [{ name: nls.t('project.dialog.open.filter'), extensions: ['doru'] }] });",
      "dialog.showOpenDialog(parent, { filters: compact ? [{ name: 'Raw images', extensions: ['png'] }] : [] });",
      "dialog.showSaveDialog(parent, { filters: customFilters || [{ name: nls.t('project.dialog.open.filter'), extensions: ['doru'] }] });",
    ].join('\n');

    expect(findHardcodedPresentationStrings('probe.ts', source)).toEqual([
      { line: 1, text: 'Images' },
      { line: 3, text: 'Raw images' },
    ]);
  });

  it('flags raw text in open/save dialogs and button arrays', () => {
    const source = [
      "dialog.showSaveDialog(parent, { title: 'Save project' });",
      "dialog.showOpenDialog(parent, { title: nls.t('project.dialog.open.title') });",
      "dialog.showMessageBox(parent, { message: nls.t('project.dialog.error.saveFailed', detail), buttons: ['Cancel', nls.t('project.dialog.save.button')] });",
      "dialog.showOpenDialog(parent, { title: nls.t('project.dialog.open.title'), filters: [{ name: nls.t('project.dialog.open.filter'), extensions: ['doru'] }] });",
    ].join('\n');

    expect(findHardcodedPresentationStrings('probe.ts', source)).toEqual([
      { line: 1, text: 'Save project' },
      { line: 3, text: 'Cancel' },
    ]);
  });

  it('does not treat comparison operands as message text', () => {
    const source = [
      'dialog.showMessageBox(parent, {',
      "  message: kind === 'error' && nls.t('project.dialog.error.alreadyExists') || nls.t('project.dialog.error.saveFailed', detail),",
      '});',
      "showProjectDialogError(parent, title, kind === 'error' ? nls.t('project.dialog.error.saveFailed', detail) : 'Raw fallback');",
    ].join('\n');

    expect(findHardcodedPresentationStrings('probe.ts', source)).toEqual([{ line: 4, text: 'Raw fallback' }]);
  });

  it('ignores internal errors, comments and nls calls', () => {
    const source = [
      "const error = new Error('internal failure');",
      "// showSaveFailure(parent, new Error('commented out'));",
      "showFileExistsError(parent, nls.t('project.dialog.error.alreadyExists'));",
      "dialog.showMessageBox(parent, { type: 'error', message: nls.t('project.dialog.error.saveFailed', detail) });",
    ].join('\n');

    expect(findHardcodedPresentationStrings('probe.ts', source)).toEqual([]);
  });
});
