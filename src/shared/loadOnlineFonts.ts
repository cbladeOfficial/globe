const ONLINE_FONT_STYLESHEETS = [
  'https://fonts.cdnfonts.com/css/sf-pro-display',
  'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap',
  'https://cdn.jsdelivr.net/npm/@fontsource/maple-mono@latest/400.css',
  'https://cdn.jsdelivr.net/npm/@fontsource/maple-mono@latest/500.css',
];

let injected = false;

/**
 * Injects online font stylesheets asynchronously so cold startup never blocks on network latency.
 */
export function loadOnlineFonts(): void {
  if (injected || typeof document === 'undefined') return;
  injected = true;

  const appendLinks = () => {
    for (const href of ONLINE_FONT_STYLESHEETS) {
      if (document.querySelector(`link[href="${href}"]`)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  };

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(appendLinks);
  } else {
    appendLinks();
  }
}
