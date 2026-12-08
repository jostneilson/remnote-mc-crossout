import { CSS, install, watchCardChanges } from '../src/crossout';

const style = document.createElement('style');
style.id = 'mcx-crossout';
style.textContent = CSS;
document.head.appendChild(style);
install(document);
watchCardChanges(document);
console.info('[MC Cross-Out] userscript active');
