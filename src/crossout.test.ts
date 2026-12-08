// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CROSSED_CLASS, install, watchCardChanges } from './crossout';

// Trimmed copy of RemNote's real queue markup (captured Dec 2026).
const card = (answers: string[]) => `
<div class="rn-queue-container">
  <div class="spaced-repetition-answer" data-test="Queue Answer">
    ${answers
      .map(
        (a, i) => `
    <div data-test="multiple-choice-option-${i}">
      <div class="rounded-lg cursor-pointer" data-test="multiple-choice-option-choice-${i}">
        <span class="RichTextViewer"><span>${a}</span></span><span>${i + 1}</span>
      </div>
    </div>`
      )
      .join('')}
  </div>
</div>
<div class="editor"><span id="outside">not a card</span></div>`;

const opt = (i: number) =>
  document.querySelector<HTMLElement>(`[data-test="multiple-choice-option-choice-${i}"]`)!;
const inner = (i: number) => opt(i).querySelector('span span')!;
const rightClick = (el: Element) => {
  const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  el.dispatchEvent(e);
  return e;
};

let uninstall: () => void;
let selected: string[];
let fakeRemNote: AbortController;

beforeEach(() => {
  document.body.innerHTML = card(['Venus', 'Earth', 'Mars', 'Mercury']);
  selected = [];
  fakeRemNote = new AbortController();
  const signal = fakeRemNote.signal;
  // Stand-in for RemNote's own handlers (bubble phase, like React's).
  document.addEventListener('click', (e) => {
    const o = (e.target as Element).closest('[data-test^="multiple-choice-option-choice-"]');
    if (o) selected.push(o.textContent!.trim());
  }, { signal });
  document.addEventListener('keydown', (e) => selected.push('key ' + e.key), { signal });
  uninstall = install(document);
});
afterEach(() => {
  uninstall();
  fakeRemNote.abort();
});

describe('cross-out', () => {
  it('right-click toggles the cross-out on and off and suppresses the menu', () => {
    const e = rightClick(inner(0));
    expect(e.defaultPrevented).toBe(true);
    expect(opt(0).classList.contains(CROSSED_CLASS)).toBe(true);
    rightClick(inner(0));
    expect(opt(0).classList.contains(CROSSED_CLASS)).toBe(false);
  });

  it('blocks clicks on crossed options but not on others', () => {
    rightClick(inner(1));
    inner(1).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    inner(2).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(selected).toEqual(['Mars3']);
  });

  it('blocks the number key of a crossed option only', () => {
    rightClick(inner(1));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
    expect(selected).toEqual(['key 3']);
  });

  it('ignores number keys typed into editable fields', () => {
    rightClick(inner(1));
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
    expect(selected).toEqual(['key 2']);
  });

  it('leaves right-clicks outside the queue alone', () => {
    const e = rightClick(document.getElementById('outside')!);
    expect(e.defaultPrevented).toBe(false);
  });

  it('uninstall removes all effects', () => {
    rightClick(inner(0));
    uninstall();
    expect(document.querySelectorAll('.' + CROSSED_CLASS).length).toBe(0);
    inner(0).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(selected).toEqual(['Venus1']);
    uninstall = () => {};
  });

  it('resets when a new card appears, even if nodes are reused', async () => {
    const stop = watchCardChanges(document);
    rightClick(inner(0));
    inner(0).textContent = 'Oxygen'; // RemNote reusing the node for the next card
    await vi.waitFor(() => expect(opt(0).classList.contains(CROSSED_CLASS)).toBe(false));
    stop();
  });
});
