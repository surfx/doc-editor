export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `${prefix}_${Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

const DANGEROUS_ELEMENTS = 'script,iframe,object,embed,form,base,meta,link,style,svg,math';
const SAFE_URL = /^(https?:|data:image\/(png|jpeg|gif|webp);base64,|#)/i;
const URL_ATTRIBUTES = ['href', 'src', 'xlink:href'];

function isDangerousAttribute(name: string, value: string): boolean {
  if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction') return true;
  if (URL_ATTRIBUTES.includes(name)) return !SAFE_URL.test(value);
  return name === 'style' && /url\s*\(|expression\s*\(|@import/i.test(value);
}

/** Remove elementos e atributos perigosos de HTML vindo de arquivos importados */
export function sanitizeImportedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(DANGEROUS_ELEMENTS).forEach(el => el.remove());
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const el = node as Element;
    Array.from(el.attributes)
      .filter(attr => isDangerousAttribute(attr.name.toLowerCase(), attr.value.trim()))
      .forEach(attr => el.removeAttribute(attr.name));
  }
  return doc.body.innerHTML;
}
