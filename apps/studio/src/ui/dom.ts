export function getRequiredEl<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required DOM element #${id}`);
  return el as T;
}

export function showToast(message: string): void {
  const container = getRequiredEl('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    window.setTimeout(() => el.remove(), 220);
  }, 2200);
}

const copyTimers = new WeakMap<HTMLElement, number>();
let lastCopyAnnouncement = '';

function legacyCopy(text: string): boolean {
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

function reportCopyStatus(button: HTMLElement, ok: boolean): void {
  const tip = button.nextElementSibling;
  const prevTimer = copyTimers.get(button);
  if (prevTimer !== undefined) window.clearTimeout(prevTimer);

  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let message = ok ? 'Copied' : 'Copy failed';
  if (message === lastCopyAnnouncement) message += '\u00A0';
  lastCopyAnnouncement = message;

  if (tip instanceof HTMLElement) {
    tip.textContent = '';
  }
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => {
    if (tip instanceof HTMLElement) tip.textContent = message;
  });

  copyTimers.set(
    button,
    window.setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip instanceof HTMLElement) tip.textContent = '';
    }, 2000)
  );
}

export async function copyFromButton(
  button: HTMLElement,
  text: string,
  successToast: string
): Promise<void> {
  if (!text) return;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
    } else if (!legacyCopy(text)) {
      throw new Error('Copy failed');
    }
    reportCopyStatus(button, true);
    showToast(successToast);
  } catch {
    try {
      if (legacyCopy(text)) {
        reportCopyStatus(button, true);
        showToast(successToast);
        return;
      }
    } catch {
      // fall through
    }
    reportCopyStatus(button, false);
    showToast('Copy failed — please select text manually');
  }
}

export function bindCopyCommands(getCodeForTargetId: (targetId: string) => { text: string; toast: string } | null): void {
  const handleCopy = (button: HTMLElement, targetId: string | null) => {
    if (!targetId) return;
    const payload = getCodeForTargetId(targetId);
    if (!payload) return;
    void copyFromButton(button, payload.text, payload.toast);
  };

  if ('CommandEvent' in window) {
    document.addEventListener(
      'command',
      (event: Event) => {
        const cmdEvent = event as Event & { command?: string; source?: HTMLElement };
        if (cmdEvent.command === '--copy' && cmdEvent.source && event.target instanceof HTMLElement) {
          handleCopy(cmdEvent.source, event.target.id);
        }
      },
      true
    );
  } else {
    document.addEventListener('click', (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('button[command="--copy"]') : null;
      if (!target) return;
      handleCopy(target, target.getAttribute('commandfor'));
    });
  }
}

export function downloadFile(filename: string, content: string | Uint8Array, mime: string): void {
  try {
    const part: BlobPart = typeof content === 'string' ? content : new Uint8Array(content);
    const blob = new Blob([part], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${filename}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showToast(`Export error: ${msg}`);
  }
}
