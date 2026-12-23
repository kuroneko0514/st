import { resolveResourceCSS } from './ResourceMedia';

interface StyleRequest { css: string; rendered: string; suspended?: boolean }
function placeholder(css: string) {
  return css.replace(/url\([^)]*mdpro3-asset:[^)]*\)/g, 'none');
}
const requests = new WeakMap<HTMLStyleElement, StyleRequest>();
const failedStyles = new Set<HTMLStyleElement>();
let observer: MutationObserver | undefined;
let users = 0;

export function retryResourceStyles() {
  for (const element of [...failedStyles]) {
    failedStyles.delete(element);
    const request = requests.get(element);
    if (element.isConnected && request && element.textContent === request.rendered) applyStyles(request.css, element);
  }
}

export function applyStyles(css: string, element: HTMLStyleElement) {
  failedStyles.delete(element);
  requests.delete(element);
  if (!css.includes('mdpro3-asset:')) { element.textContent = css; return; }
  // Layout applies immediately; unresolved URLs never issue an unverified network request.
  const request = { css, rendered: placeholder(css) };
  requests.set(element, request);
  element.textContent = request.rendered;
  const current = () => requests.get(element) === request && element.textContent === request.rendered;
  void resolveResourceCSS(css).then(resolved => {
    if (!current()) return;
    request.rendered = resolved;
    element.textContent = resolved;
  }, error => {
    if (!current() || !element.isConnected) return;
    failedStyles.add(element);
    console.warn('[MDPro3 resources] Stylesheet resource failed', error);
  });
}

function visit(node: Node, action: (element: HTMLStyleElement) => void) {
  if (node instanceof HTMLStyleElement) action(node);
  else if (node instanceof Element) node.querySelectorAll('style').forEach(action);
}

function resolveStyle(element: HTMLStyleElement) {
  if (!element.isConnected) return;
  const css = element.textContent ?? '';
  const request = requests.get(element);
  if (request?.rendered === css) {
    if (request.suspended) applyStyles(request.css, element);
    return;
  }
  failedStyles.delete(element);
  requests.delete(element);
  if (css.includes('mdpro3-asset:')) applyStyles(css, element);
}

// Replacing the request invalidates pending writes and keeps the source weakly for reinsertion.
function suspend(element: HTMLStyleElement) {
  const request = requests.get(element);
  requests.delete(element);
  failedStyles.delete(element);
  if (request && request.rendered === element.textContent) {
    const rendered = placeholder(request.css);
    requests.set(element, { css: request.css, rendered, suspended: true });
    element.textContent = rendered;
  }
}

/** Also supports the existing Tavern build, which inlines CSS or injects Vue style tags. */
export function installResourceStyles() {
  if (!observer) {
    visit(document.documentElement, resolveStyle);
    observer = new MutationObserver(records => {
      for (const record of records) {
        record.removedNodes.forEach(node => visit(node, element => { if (!element.isConnected) suspend(element); }));
        if (record.target instanceof HTMLStyleElement) resolveStyle(record.target);
        else if (record.target.parentElement instanceof HTMLStyleElement) resolveStyle(record.target.parentElement);
        record.addedNodes.forEach(node => visit(node, resolveStyle));
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }
  users++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--users) return;
    observer?.disconnect();
    observer = undefined;
    visit(document.documentElement, suspend);
    failedStyles.clear();
  };
}

/** style-loader hook: resolve resource tokens before CSS/font requests are issued. */
export default function applyResourceStyles(css: string, element: HTMLStyleElement) {
  applyStyles(css, element);
}
