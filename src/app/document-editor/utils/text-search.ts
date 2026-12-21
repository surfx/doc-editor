export interface TextHit {
  root: HTMLElement;
  node: Text;
  start: number;
  end: number;
}

const IGNORED_PARENTS = 'button,style,script,[data-enabled="false"]';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Localiza todas as ocorrências do termo (sem diferenciar maiúsculas) nos textos das páginas */
export function findTextHits(roots: HTMLElement[], term: string): TextHit[] {
  const pattern = new RegExp(escapeRegExp(term), 'giu');
  const hits: TextHit[] = [];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      if (node.parentElement?.closest(IGNORED_PARENTS)) continue;
      for (const match of (node.textContent ?? '').matchAll(pattern)) {
        const start = match.index ?? 0;
        hits.push({ root, node: node as Text, start, end: start + match[0].length });
      }
    }
  }
  return hits;
}
