const ONLINE_FONT_STYLESHEETS = [
  'https://cdn.jsdelivr.net/npm/sf-font@1.0.0/stylesheet.css',
  'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap',
  'https://cdn.jsdelivr.net/npm/@fontsource/maple-mono@latest/400.css',
  'https://cdn.jsdelivr.net/npm/@fontsource/maple-mono@latest/500.css',
];

const SF_PRO_TEXT_FACES = `
@font-face {
  font-family: 'SF Pro Text';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('https://applesocial.s3.amazonaws.com/assets/styles/fonts/sanfrancisco/sanfranciscotext-regular-webfont.woff') format('woff');
}
@font-face {
  font-family: 'SF Pro Text';
  font-style: normal;
  font-weight: 500;
  font-display: swap;
  src: url('https://applesocial.s3.amazonaws.com/assets/styles/fonts/sanfrancisco/sanfranciscotext-medium-webfont.woff') format('woff');
}
@font-face {
  font-family: 'SF Pro Text';
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url('https://applesocial.s3.amazonaws.com/assets/styles/fonts/sanfrancisco/sanfranciscotext-semibold-webfont.woff') format('woff');
}
`;

let injected = false;

/**
 * Injects online font stylesheets asynchronously so cold startup never blocks on network latency.
 */
export function loadOnlineFonts(): void {
  if (injected || typeof document === 'undefined') return;
  injected = true;

  const appendFonts = () => {
    if (!document.getElementById('globe-sf-text-faces')) {
      const style = document.createElement('style');
      style.id = 'globe-sf-text-faces';
      style.textContent = SF_PRO_TEXT_FACES;
      document.head.appendChild(style);
    }

    for (const href of ONLINE_FONT_STYLESHEETS) {
      if (document.querySelector(`link[href="${href}"]`)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  };

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(appendFonts);
  } else {
    appendFonts();
  }
}
