import { AppEvents, declareIndexPlugin, type ReactRNPlugin } from '@remnote/plugin-sdk';
import { CSS, install, resetAll } from '../crossout';

/*
 * Needs Native mode: sandboxed plugins run in an iframe and cannot reach the
 * flashcard queue. The same logic also ships as a userscript (userscript/entry.ts).
 */

const CSS_ID = 'mcx-crossout';
const SANDBOX_WARNED_KEY = 'mcx-sandbox-warned';
let uninstall: (() => void) | null = null;

async function onActivate(plugin: ReactRNPlugin) {
  // Sandboxed plugins run in an iframe and cannot reach the flashcard queue.
  if (window.top !== window) {
    const warned = await plugin.storage.getSynced<boolean>(SANDBOX_WARNED_KEY);
    if (!warned) {
      await plugin.app.toast(
        'Multiple Choice Cross-Out needs Native mode to reach the flashcard queue. ' +
          'Turn it on in Settings > Plugin Settings > Multiple Choice Cross-Out.'
      );
      await plugin.storage.setSynced(SANDBOX_WARNED_KEY, true);
    }
    return;
  }
  await plugin.storage.setSynced(SANDBOX_WARNED_KEY, false);

  await plugin.app.registerCSS(CSS_ID, CSS);
  uninstall = install(document);

  // Every new card (and entering or leaving the queue) starts clean.
  // (SDK 0.0.46 has no "card loaded" event; completing a card precedes the next one.)
  const reset = () => resetAll(document);
  plugin.event.addListener(AppEvents.QueueCompleteCard, undefined, reset);
  plugin.event.addListener(AppEvents.QueueEnter, undefined, reset);
  plugin.event.addListener(AppEvents.QueueExit, undefined, reset);
}

async function onDeactivate(plugin: ReactRNPlugin) {
  uninstall?.();
  uninstall = null;
  await plugin.app.registerCSS(CSS_ID, '');
}

declareIndexPlugin(onActivate, onDeactivate);
