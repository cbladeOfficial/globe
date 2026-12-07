const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'range',
  'color',
  'button',
  'submit',
  'reset',
  'file',
]);

let installed = false;

function isSelectableEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement || target.isContentEditable) {
    return true;
  }
  if (target instanceof HTMLInputElement) {
    return !NON_TEXT_INPUT_TYPES.has((target.type || 'text').toLowerCase());
  }
  return false;
}

/**
 * Prevents accidental mouse/keyboard text selection and image dragging on UI chrome,
 * while preserving normal text selection inside textboxes.
 */
export function installUiGuards(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  document.addEventListener('selectstart', (e) => {
    if (!isSelectableEditable(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('dragstart', (e) => {
    if (!isSelectableEditable(e.target)) {
      e.preventDefault();
    }
  });
}
