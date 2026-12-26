import { escapeHtml } from './html-utils';

const ALIGN_ICON = (paths: string): string =>
  `<svg width="16" height="14" viewBox="0 0 16 14" fill="currentColor" aria-hidden="true"><path d="${paths}"/></svg>`;

const ICON_LEFT = ALIGN_ICON('M0 0h16v2H0zm0 4h10v2H0zm0 4h16v2H0zm0 4h10v2H0z');
const ICON_CENTER = ALIGN_ICON('M0 0h16v2H0zm3 4h10v2H3zm-3 4h16v2H0zm3 4h10v2H3z');
const ICON_RIGHT = ALIGN_ICON('M0 0h16v2H0zm6 4h10v2H6zM0 8h16v2H0zm6 4h10v2H6z');
const ICON_DELETE =
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
  '<path d="M6 1h4l1 1h3v1H2V2h3l1-1zm-2 3h8l-.8 10H4.8L4 4zm2 2v6h1V6H6zm3 0v6h1V6H9z"/></svg>';

/** HTML do widget de imagem; `src` e `alt` já devem estar escapados */
export function buildImageWidgetHtml(id: string, src: string, alt: string): string {
  return `<div class="image-widget" contenteditable="false" data-image-id="${id}" data-align="center">
  <div class="image-frame" style="width: 60%;">
    <img src="${src}" alt="${alt}" draggable="false" />
    <span class="image-resize-handle" title="Arraste para redimensionar"></span>
  </div>
  <div class="image-toolbar">
    <button type="button" data-img-action="align-left" title="Alinhar à esquerda">${ICON_LEFT}</button>
    <button type="button" data-img-action="align-center" title="Centralizar">${ICON_CENTER}</button>
    <button type="button" data-img-action="align-right" title="Alinhar à direita">${ICON_RIGHT}</button>
    <button type="button" data-img-action="line-before">Linha acima</button>
    <button type="button" data-img-action="line-after">Linha abaixo</button>
    <button type="button" data-img-action="delete" class="image-delete-btn" title="Remover imagem" aria-label="Remover imagem">${ICON_DELETE}</button>
  </div>
</div><p><br></p>`;
}

export interface OptionalOptions {
  enabled?: boolean;
  text?: string;
  attrs?: string;
}

/** Campo opcional inline ou em bloco (começa desativado, salvo `enabled`); `attrs` recebe atributos extras já escapados */
export function buildOptionalHtml(kind: 'inline' | 'block', id: string, label: string, options: OptionalOptions = {}): string {
  const { enabled = false, text = '', attrs: extra = '' } = options;
  const safe = escapeHtml(label);
  const lower = escapeHtml(label.toLowerCase());
  const value = escapeHtml(text);
  const attrs = `contenteditable="false" data-field-id="${id}" data-label="${safe}"${extra ? ` ${extra}` : ''}`;
  const hiddenToggle = enabled ? ' style="display:none;"' : '';
  const bodyDisplay = enabled ? (kind === 'inline' ? 'inline-flex' : 'block') : 'none';
  if (kind === 'inline') {
    return `<span class="optional-widget" ${attrs} data-type="optional-inline" data-enabled="${enabled}">` +
      `<button type="button" class="optional-toggle-btn"${hiddenToggle}>+ ${safe}</button>` +
      `<span class="optional-body" style="display:${bodyDisplay};">` +
      `<input type="text" placeholder="Digite ${lower}..." value="${value}" />` +
      '<button type="button" class="optional-hide-btn">ocultar</button></span></span>&nbsp;';
  }
  return `<div class="optional-widget is-block" ${attrs} data-type="optional-block" data-enabled="${enabled}">` +
    `<button type="button" class="optional-toggle-btn"${hiddenToggle}>+ Adicionar: ${safe}</button>` +
    `<div class="optional-body" style="display:${bodyDisplay};">` +
    `<div class="optional-header"><span>${safe} (${enabled ? 'Ativo' : 'Oculto: não entra na peça'})</span><button type="button" class="optional-hide-btn">Ocultar</button></div>` +
    `<textarea rows="3" placeholder="Redija o texto de ${lower}...">${value}</textarea></div></div><p><br></p>`;
}

/** Campo aberto do gerador de peças: input de uma linha ou, em parágrafo, textarea; `attrs` já vem escapado */
export function buildOpenFieldHtml(id: string, label: string, maxLength: number, paragraph: boolean, attrs: string): string {
  const safe = escapeHtml(label);
  const limit = maxLength > 0 ? ` maxlength="${maxLength}"` : '';
  const base = `contenteditable="false" data-field-id="${id}" data-label="${safe}" data-type="inline-input" ${attrs}`;
  if (paragraph) {
    return `<div class="inline-input-widget is-block" ${base}><textarea rows="3"${limit} placeholder="${safe}..."></textarea></div><p><br></p>`;
  }
  return `<span class="inline-input-widget" ${base}><input type="text"${limit} placeholder="${safe}..." /></span>&nbsp;`;
}

export const PAGE_BREAK_HTML =
  '<div class="page-break" contenteditable="false" data-page-break="true" title="Quebra de página"><span>Quebra de página</span></div>';

/** Bloco de colunas lado a lado, cada uma com um parágrafo vazio */
export function buildColumnsBlockHtml(id: string, count: number): string {
  const cells = Array.from({ length: count }, (_, i) => `<div class="column-cell" data-col-index="${i}"><p><br></p></div>`).join('');
  return `<div class="columns-block" data-columns-id="${id}" data-columns="${count}" ` +
    `style="grid-template-columns:repeat(${count}, minmax(0, 1fr));">${cells}</div>`;
}

const CONTINUED_SELECTOR = '[data-continued="true"]';

/** Texto de um widget em bloco (campo aberto com parágrafo ou área opcional) */
export function getBlockWidgetText(widget: HTMLElement): string {
  const area = widget.querySelector('textarea');
  return area?.value ?? area?.textContent ?? '';
}

export function setBlockWidgetText(widget: HTMLElement, text: string): void {
  const area = widget.querySelector('textarea');
  if (!area) return;
  area.value = text;
  area.textContent = text;
}

/**
 * Junta de volta os widgets em bloco que o paginador dividiu entre páginas: as partes seguintes
 * (data-continued) voltam para o primeiro widget com o mesmo data-field-id.
 */
export function mergeContinuedWidgets(html: string): string {
  if (!html.includes('data-continued')) return html;
  const holder = document.createElement('div');
  holder.innerHTML = html;
  holder.querySelectorAll<HTMLElement>(CONTINUED_SELECTOR).forEach(part => {
    const first = holder.querySelector<HTMLElement>(`[data-field-id="${part.getAttribute('data-field-id')}"]:not([data-continued])`);
    if (first) {
      setBlockWidgetText(first, `${getBlockWidgetText(first)}\n${getBlockWidgetText(part)}`);
      first.querySelector('textarea')?.style.removeProperty('height');
    }
    part.remove();
  });
  return holder.innerHTML;
}
