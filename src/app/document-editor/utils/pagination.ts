import { getBlockWidgetText, setBlockWidgetText } from './widget-html';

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

function isSplittableWidget(node: Node): node is HTMLElement {
  return node instanceof HTMLElement && node.matches('.is-block[data-field-id]')
    && !!node.querySelector('textarea') && node.getAttribute('data-enabled') !== 'false';
}

function fitTextarea(widget: HTMLElement): void {
  const area = widget.querySelector('textarea');
  if (!area) return;
  area.style.height = 'auto';
  area.style.height = `${area.scrollHeight}px`;
}

/** Maior quantidade de linhas (de 1 a max) que cabe na página; 0 se nem uma linha couber */
function linesThatFit(widget: HTMLElement, lines: string[], max: number, overflows: () => boolean): number {
  let low = 0;
  let high = max;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    setBlockWidgetText(widget, lines.slice(0, mid).join('\n'));
    fitTextarea(widget);
    if (overflows()) high = mid - 1;
    else low = mid;
  }
  return low;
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

  /** Widget em bloco com texto longo: começa numa página e continua na seguinte, linha a linha */
  const placeSplittable = (first: HTMLElement): void => {
    let widget = first;
    let lines = getBlockWidgetText(widget).split('\n');
    for (;;) {
      content.appendChild(widget);
      fitTextarea(widget);
      if (!overflows()) return;
      const fit = lines.length > 1 ? linesThatFit(widget, lines, lines.length - 1, overflows) : 0;
      if (fit === 0) {
        setBlockWidgetText(widget, lines.join('\n'));
        fitTextarea(widget);
        if (isPageEmpty() || content.children.length === 1) {
          flushPage();
          return;
        }
        content.removeChild(widget);
        flushPage();
        continue;
      }
      setBlockWidgetText(widget, lines.slice(0, fit).join('\n'));
      fitTextarea(widget);
      flushPage();
      lines = lines.slice(fit);
      widget = widget.cloneNode(true) as HTMLElement;
      widget.setAttribute('data-continued', 'true');
      setBlockWidgetText(widget, lines.join('\n'));
    }
  };

  try {
    for (const node of Array.from(source.childNodes)) {
      if (node instanceof HTMLElement && node.matches('[data-page-break="true"]')) {
        content.appendChild(node);
        flushPage();
        continue;
      }
      if (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()) continue;

      if (isSplittableWidget(node)) {
        placeSplittable(node);
        continue;
      }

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
