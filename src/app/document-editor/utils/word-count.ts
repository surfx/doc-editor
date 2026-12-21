const BLOCK_END = /<\/(p|div|li|td|th|h[1-6])\s*>|<br\s*\/?\s*>/gi;
const IGNORED_CONTENT = 'style,script,button,.optional-widget[data-enabled="false"]';

/** Conta as palavras do HTML do documento, ignorando botões e campos opcionais desativados */
export function countWords(html: string): number {
  const template = document.createElement('template');
  template.innerHTML = html.replace(BLOCK_END, '$& ');
  template.content.querySelectorAll(IGNORED_CONTENT).forEach(el => el.remove());
  const text = (template.content.textContent ?? '').trim();
  return text ? text.split(/\s+/).length : 0;
}
