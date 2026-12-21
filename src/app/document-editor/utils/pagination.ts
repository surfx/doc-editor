const EMPTY_PAGE = '<p><br></p>';
const OVERFLOW_TOLERANCE_PX = 2;
const MEANINGFUL_CONTENT = 'img,table,hr,.page-break,[data-field-id]';

function createMeasurer(): HTMLElement {
  const sheet = document.createElement('div');
  sheet.className = 'page-sheet page-sheet-measure';
  Object.assign(sheet.style, {
    position: 'fixed',
    left: '-99999px',
    top: '0',
    visibility: 'hidden',
    pointerEvents: 'none',
    height: '297mm',
    minHeight: '297mm',
    overflow: 'hidden'
  });

  const content = document.createElement('div');
  content.className = 'doc-surface page-content page-content-measure';
  Object.assign(content.style, { minHeight: '245mm', height: '245mm', overflow: 'hidden' });
  sheet.appendChild(content);
  return sheet;
}

/**
 * Divide o HTML em páginas medindo cada bloco de nível superior em uma folha invisível.
 * O conteúdo da página corrente fica na folha de medição, sem clonagens repetidas.
 */
export function splitHtmlIntoPages(fullHtml: string): string[] {
  const source = document.createElement('div');
  source.innerHTML = fullHtml || EMPTY_PAGE;

  const measurer = createMeasurer();
  document.body.appendChild(measurer);
  const content = measurer.querySelector('.page-content-measure') as HTMLElement;
  const pages: string[] = [];

  const overflows = (): boolean => content.scrollHeight > content.clientHeight + OVERFLOW_TOLERANCE_PX;
  const isPageEmpty = (): boolean => !content.textContent?.trim() && !content.querySelector(MEANINGFUL_CONTENT);
  const flushPage = (): void => {
    pages.push(content.innerHTML || EMPTY_PAGE);
    content.innerHTML = '';
  };

  try {
    for (const node of Array.from(source.childNodes)) {
      if (node instanceof HTMLElement && node.matches('[data-page-break="true"]')) {
        content.appendChild(node);
        flushPage();
        continue;
      }
      if (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()) continue;

      const wasEmpty = isPageEmpty();
      content.appendChild(node);
      if (!wasEmpty && overflows()) {
        content.removeChild(node);
        flushPage();
        content.appendChild(node);
      }
      // um bloco maior que a página fica sozinho nela (sem divisão interna)
      if (overflows()) flushPage();
    }
    pages.push(content.innerHTML || EMPTY_PAGE);
  } finally {
    measurer.remove();
  }
  return pages;
}
