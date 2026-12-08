# Multiple Choice Cross-Out

Eliminate wrong answers on RemNote multiple-choice flashcards, the way you would cross them out on a paper exam.

- **Right-click** an answer option in the flashcard queue to cross it out. It fades and gets a strikethrough.
- A crossed-out option is **locked**: clicking it or pressing its number key does nothing, so you can't pick it by accident.
- **Right-click it again** to restore it.
- Every new card starts fresh.

Works on RemNote's built-in multiple-choice cards. Desktop only for now (mobile long-press is planned).

## Requirements
This plugin needs **Native mode**, because RemNote's plugin API does not yet expose the answer buttons of built-in multiple-choice cards. Turn it on in **Settings > Plugin Settings > Multiple Choice Cross-Out > Native mode**. Without it, the plugin shows a one-time notice and does nothing else.

## Privacy and permissions
- Reads none of your notes and changes none of your data. RemNote requires every plugin to hold a Read permission before it can listen to queue events, so it requests read-only access, which it does not use to read content.
- Makes no network requests and sends no data anywhere.
- Its only effects are a CSS class on answer options you right-click, and ignoring clicks or number keys on options you crossed out. Disabling the plugin removes all of it.

## Browser alternative (userscript)
On remnote.com in a browser, the same feature runs as a userscript with no plugin needed:
1. Install the **Tampermonkey** extension. In Chrome, open `chrome://extensions`, click **Details** on Tampermonkey, and turn on **Allow User Scripts**.
2. Create a new script in Tampermonkey, paste in [`dist-userscript/remnote-mc-crossout.user.js`](dist-userscript/remnote-mc-crossout.user.js), and save.

## Development
```bash
npm install
npm run dev                # serves the plugin on http://localhost:8081
                           # RemNote > Settings > Plugins > Build > Develop from localhost
npm test                   # unit tests (jsdom)
npm run check-types
npm run build              # validates the manifest and creates PluginZip.zip
npm run build:userscript   # creates dist-userscript/remnote-mc-crossout.user.js
```

All behavior lives in [`src/crossout.ts`](src/crossout.ts). It is plain DOM code shared by the plugin (`src/widgets/index.tsx`) and the userscript (`userscript/entry.ts`). If a RemNote update changes the answer button markup, the selector to fix is `SELECTORS.option`.

## License
MIT
