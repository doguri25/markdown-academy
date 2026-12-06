import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { history, redo, redoDepth, undo, undoDepth } from '@codemirror/commands';
import { computeLinePrefixSpec, computeWrapSpec, type WrapActionKey } from '@/engine/markdown/editorActions';

function applyWrapToState(state: EditorState, key: WrapActionKey): EditorState {
  const { from, to } = state.selection.main;
  const spec = computeWrapSpec(state.doc.toString(), from, to, key);
  return state.update({ changes: spec.changes, selection: spec.selection }).state;
}

describe('Smart Markdown Editor Actions & History', () => {
  it('applies sequential formatting across multiple words on the first invocation', () => {
    const initial =
      '중요한 것은 정확성이고, 차분하게 검토해야 합니다.\n\n초안 메모 대신 정식 보고서를 제출하세요.';
    let state = EditorState.create({ doc: initial, extensions: [history()] });

    // 1. Select "중요한 것" -> apply **
    const w1From = initial.indexOf('중요한 것');
    state = state.update({
      selection: { anchor: w1From, head: w1From + '중요한 것'.length },
    }).state;
    state = applyWrapToState(state, '**');
    expect(state.doc.toString()).toContain('**중요한 것**');

    // 2. Select "차분하게" in updated doc -> apply *
    const docAfterBold = state.doc.toString();
    const w2From = docAfterBold.indexOf('차분하게');
    state = state.update({
      selection: { anchor: w2From, head: w2From + '차분하게'.length },
    }).state;
    state = applyWrapToState(state, '*');
    expect(state.doc.toString()).toContain('*차분하게*');

    // 3. Select "초안 메모" -> apply ~~
    const docAfterItalic = state.doc.toString();
    const w3From = docAfterItalic.indexOf('초안 메모');
    state = state.update({
      selection: { anchor: w3From, head: w3From + '초안 메모'.length },
    }).state;
    state = applyWrapToState(state, '~~');
    expect(state.doc.toString()).toContain('~~초안 메모~~');
  });

  it('preserves leading and trailing whitespace outside inline markers', () => {
    const doc = '여기는 차분하게 작성하세요.';
    const from = doc.indexOf(' 차분하게 ');
    const to = from + ' 차분하게 '.length;
    const spec = computeWrapSpec(doc, from, to, '*');
    const next = EditorState.create({ doc }).update({
      changes: spec.changes,
      selection: spec.selection,
    }).state;

    expect(next.doc.toString()).toBe('여기는 *차분하게* 작성하세요.');
    expect(next.sliceDoc(next.selection.main.from, next.selection.main.to)).toBe('차분하게');
  });

  it('toggles inline markers cleanly including **word** + * -> ***word***', () => {
    // Wrap -> unwrap **
    const s1 = EditorState.create({
      doc: '핵심 단어',
      selection: { anchor: 0, head: 2 },
    });
    const s2 = applyWrapToState(s1, '**');
    expect(s2.doc.toString()).toBe('**핵심** 단어');
    expect(s2.sliceDoc(s2.selection.main.from, s2.selection.main.to)).toBe('핵심');

    const s2b = applyWrapToState(s2, '**');
    expect(s2b.doc.toString()).toBe('핵심 단어');

    // **핵심** + * -> ***핵심***, then * -> **핵심**
    const s3 = applyWrapToState(s2, '*');
    expect(s3.doc.toString()).toBe('***핵심*** 단어');
    const s4 = applyWrapToState(s3, '*');
    expect(s4.doc.toString()).toBe('**핵심** 단어');

    // Inline selection containing markers directly: "~~삭제~~" -> "삭제"
    const sStrike = EditorState.create({
      doc: '~~삭제~~',
      selection: { anchor: 0, head: 6 },
    });
    const sUnstrike = applyWrapToState(sStrike, '~~');
    expect(sUnstrike.doc.toString()).toBe('삭제');

    // Inline code backtick toggle
    const sCode = EditorState.create({
      doc: 'npm run dev',
      selection: { anchor: 0, head: 11 },
    });
    const wrappedCode = applyWrapToState(sCode, '`');
    expect(wrappedCode.doc.toString()).toBe('`npm run dev`');
    expect(applyWrapToState(wrappedCode, '`').doc.toString()).toBe('npm run dev');
  });

  it('applies, swaps, and toggles line prefixes (#, ##, -, 1., >, - [ ])', () => {
    let state = EditorState.create({
      doc: '제목 텍스트',
      selection: { anchor: 0, head: 0 },
    });

    const h1 = computeLinePrefixSpec(state, '# ')!;
    state = state.update(h1).state;
    expect(state.doc.toString()).toBe('# 제목 텍스트');

    // Swap # to ##
    const h2 = computeLinePrefixSpec(state, '## ')!;
    state = state.update(h2).state;
    expect(state.doc.toString()).toBe('## 제목 텍스트');

    // Toggle ## off
    const h2Off = computeLinePrefixSpec(state, '## ')!;
    state = state.update(h2Off).state;
    expect(state.doc.toString()).toBe('제목 텍스트');

    // List markers swap cleanly and toggle off
    const ul = computeLinePrefixSpec(state, '- ')!;
    state = state.update(ul).state;
    expect(state.doc.toString()).toBe('- 제목 텍스트');

    const task = computeLinePrefixSpec(state, '- [ ] ')!;
    state = state.update(task).state;
    expect(state.doc.toString()).toBe('- [ ] 제목 텍스트');

    const taskOff = computeLinePrefixSpec(state, '- [ ] ')!;
    state = state.update(taskOff).state;
    expect(state.doc.toString()).toBe('제목 텍스트');
  });

  it('supports CodeMirror undo and redo with accurate undoDepth/redoDepth tracking', () => {
    let state = EditorState.create({
      doc: '중요한 기록',
      extensions: [history()],
      selection: { anchor: 0, head: 3 },
    });
    expect(undoDepth(state)).toBe(0);
    expect(redoDepth(state)).toBe(0);

    const wrap = computeWrapSpec(state.doc.toString(), 0, 3, '**');
    state = state.update({ changes: wrap.changes, selection: wrap.selection }).state;
    expect(state.doc.toString()).toBe('**중요한** 기록');
    expect(undoDepth(state)).toBe(1);

    let dispatchedState: EditorState = state;
    const undoOk = undo({
      state: dispatchedState,
      dispatch: (tr) => {
        dispatchedState = dispatchedState.update(tr).state;
      },
    });
    expect(undoOk).toBe(true);
    expect(dispatchedState.doc.toString()).toBe('중요한 기록');
    expect(undoDepth(dispatchedState)).toBe(0);
    expect(redoDepth(dispatchedState)).toBe(1);

    const redoOk = redo({
      state: dispatchedState,
      dispatch: (tr) => {
        dispatchedState = dispatchedState.update(tr).state;
      },
    });
    expect(redoOk).toBe(true);
    expect(dispatchedState.doc.toString()).toBe('**중요한** 기록');
    expect(redoDepth(dispatchedState)).toBe(0);
  });
});
