/**
 * Core cross-out logic. Pure DOM code with no RemNote SDK imports, so it can be
 * unit-tested in jsdom.
 *
 * How it works: we attach capture-phase listeners to the whole document.
 * "Capture phase" means our listener runs on the way DOWN the DOM tree, before
 * RemNote's own handlers on the answer buttons get the event. That lets us
 * swallow clicks on crossed-out options before RemNote ever sees them.
 */

export const CROSSED_CLASS = 'mcx-crossed';

/** Selectors for RemNote's markup. Not a public API: fix here if RemNote changes it. */
export const SELECTORS = {
  /** Root of the flashcard queue (documented stable class). */
  queue: '.rn-queue-container',
  /** One clickable answer box on a multiple-choice card (RemNote test hook, seen Dec 2026). */
  option: '[data-test^="multiple-choice-option-choice-"]',
};

export const CSS = `
.${CROSSED_CLASS} {
  text-decoration: line-through !important;
  opacity: 0.4 !important;
  cursor: not-allowed !important;
}
.${CROSSED_CLASS} * { text-decoration: line-through !important; }
`;

/** The answer option containing `target`, if it is inside the queue. */
export function findOption(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const option = target.closest<HTMLElement>(SELECTORS.option);
  if (!option || !option.closest(SELECTORS.queue)) return null;
  return option;
}

export function isCrossed(el: Element): boolean {
  return el.classList.contains(CROSSED_CLASS);
}

export function toggle(el: Element): boolean {
  return el.classList.toggle(CROSSED_CLASS);
}

export function resetAll(root: ParentNode): void {
  root.querySelectorAll('.' + CROSSED_CLASS).forEach((el) => el.classList.remove(CROSSED_CLASS));
}

/** Options on the visible card, in on-screen order (used to map number keys). */
export function currentOptions(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`${SELECTORS.queue} ${SELECTORS.option}`));
}

function isEditable(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

/** Fingerprint of the visible card's options; changes when a new card shows. */
export function cardSignature(root: ParentNode): string {
  return currentOptions(root)
    .map((o) => o.textContent?.trim() ?? '')
    .join('\u0001');
}

/**
 * Clears cross-outs whenever the visible card changes. Used where no queue
 * events exist (userscript). Returns a stop function.
 */
export function watchCardChanges(doc: Document): () => void {
  let last = cardSignature(doc);
  let scheduled = false;
  const check = () => {
    scheduled = false;
    const sig = cardSignature(doc);
    if (sig !== last) {
      last = sig;
      resetAll(doc);
    }
  };
  const obs = new MutationObserver(() => {
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(check);
    }
  });
  obs.observe(doc.body, { childList: true, subtree: true, characterData: true });
  return () => obs.disconnect();
}

/** Events that could select an answer; swallowed when the target is crossed out. */
const POINTER_EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick'];

/**
 * Installs the behavior on `doc`. Returns an uninstall function.
 */
export function install(doc: Document, target: EventTarget = doc.defaultView ?? doc): () => void {
  const onContextMenu = (e: Event) => {
    const option = findOption(e.target);
    if (!option) return;
    e.preventDefault();
    e.stopPropagation();
    toggle(option);
  };

  const onPointer = (e: Event) => {
    // Right-button presses fire mousedown too; let contextmenu handle those.
    if (e instanceof MouseEvent && e.button === 2) {
      if (findOption(e.target)) e.stopPropagation();
      return;
    }
    const option = findOption(e.target);
    if (option && isCrossed(option)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };

  // Number keys 1-9 select options in RemNote; block them for crossed options.
  const onKey = (e: Event) => {
    if (!(e instanceof KeyboardEvent)) return;
    if (isEditable(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1 || n > 9) return;
    const opts = currentOptions(doc);
    const chosen = opts[n - 1];
    if (chosen && isCrossed(chosen)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const onActivateKey = (e: Event) => {
    if (!(e instanceof KeyboardEvent)) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const option = findOption(e.target);
    if (option && isCrossed(option)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };

  target.addEventListener('contextmenu', onContextMenu, true);
  POINTER_EVENTS.forEach((t) => target.addEventListener(t, onPointer, true));
  target.addEventListener('keydown', onKey, true);
  target.addEventListener('keydown', onActivateKey, true);

  return () => {
    target.removeEventListener('contextmenu', onContextMenu, true);
    POINTER_EVENTS.forEach((t) => target.removeEventListener(t, onPointer, true));
    target.removeEventListener('keydown', onKey, true);
    target.removeEventListener('keydown', onActivateKey, true);
    resetAll(doc);
  };
}
