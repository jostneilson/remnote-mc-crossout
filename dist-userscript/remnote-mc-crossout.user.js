// ==UserScript==
// @name         RemNote Multiple Choice Cross-Out
// @namespace    https://github.com/jostneilson/remnote-mc-crossout
// @version      0.1.0
// @description  Right-click a multiple-choice answer in the RemNote queue to cross it out and lock it. Right-click again to restore.
// @match        https://www.remnote.com/*
// @match        https://remnote.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==
"use strict";
(() => {
  // src/crossout.ts
  var CROSSED_CLASS = "mcx-crossed";
  var SELECTORS = {
    queue: ".rn-queue-container",
    option: '[data-test^="multiple-choice-option-choice-"]'
  };
  var CSS = `
.${CROSSED_CLASS} {
  text-decoration: line-through !important;
  opacity: 0.4 !important;
  cursor: not-allowed !important;
}
.${CROSSED_CLASS} * { text-decoration: line-through !important; }
`;
  function findOption(target) {
    if (!(target instanceof Element))
      return null;
    const option = target.closest(SELECTORS.option);
    if (!option || !option.closest(SELECTORS.queue))
      return null;
    return option;
  }
  function isCrossed(el) {
    return el.classList.contains(CROSSED_CLASS);
  }
  function toggle(el) {
    return el.classList.toggle(CROSSED_CLASS);
  }
  function resetAll(root) {
    root.querySelectorAll("." + CROSSED_CLASS).forEach((el) => el.classList.remove(CROSSED_CLASS));
  }
  function currentOptions(root) {
    return Array.from(root.querySelectorAll(`${SELECTORS.queue} ${SELECTORS.option}`));
  }
  function isEditable(t) {
    return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  }
  function cardSignature(root) {
    return currentOptions(root).map((o) => o.textContent?.trim() ?? "").join("");
  }
  function watchCardChanges(doc) {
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
  var POINTER_EVENTS = ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick"];
  function install(doc, target = doc.defaultView ?? doc) {
    const onContextMenu = (e) => {
      const option = findOption(e.target);
      if (!option)
        return;
      e.preventDefault();
      e.stopPropagation();
      toggle(option);
    };
    const onPointer = (e) => {
      if (e instanceof MouseEvent && e.button === 2) {
        if (findOption(e.target))
          e.stopPropagation();
        return;
      }
      const option = findOption(e.target);
      if (option && isCrossed(option)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const onKey = (e) => {
      if (!(e instanceof KeyboardEvent))
        return;
      if (isEditable(e.target))
        return;
      if (e.ctrlKey || e.metaKey || e.altKey)
        return;
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > 9)
        return;
      const opts = currentOptions(doc);
      const chosen = opts[n - 1];
      if (chosen && isCrossed(chosen)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const onActivateKey = (e) => {
      if (!(e instanceof KeyboardEvent))
        return;
      if (e.key !== "Enter" && e.key !== " ")
        return;
      const option = findOption(e.target);
      if (option && isCrossed(option)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    target.addEventListener("contextmenu", onContextMenu, true);
    POINTER_EVENTS.forEach((t) => target.addEventListener(t, onPointer, true));
    target.addEventListener("keydown", onKey, true);
    target.addEventListener("keydown", onActivateKey, true);
    return () => {
      target.removeEventListener("contextmenu", onContextMenu, true);
      POINTER_EVENTS.forEach((t) => target.removeEventListener(t, onPointer, true));
      target.removeEventListener("keydown", onKey, true);
      target.removeEventListener("keydown", onActivateKey, true);
      resetAll(doc);
    };
  }

  // userscript/entry.ts
  var style = document.createElement("style");
  style.id = "mcx-crossout";
  style.textContent = CSS;
  document.head.appendChild(style);
  install(document);
  watchCardChanges(document);
  console.info("[MC Cross-Out] userscript active");
})();
