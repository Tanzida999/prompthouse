/**
 * Runs synchronously in <head> before first paint so the saved theme
 * is applied without a flash. Dark is the default.
 */
const script = `(function(){try{var t=localStorage.getItem('ph-theme');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(e){document.documentElement.dataset.theme='dark'}})()`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
