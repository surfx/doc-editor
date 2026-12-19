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

/** Campo preenchível inline */
export function buildInlineInputHtml(id: string, label: string): string {
  const safe = escapeHtml(label);
  return `<span class="inline-input-widget" contenteditable="false" data-field-id="${id}" data-label="${safe}" data-type="inline-input">` +
    `<input type="text" placeholder="${safe}..." /></span>&nbsp;`;
}

/** Campo opcional inline ou em bloco (começa desativado) */
export function buildOptionalHtml(kind: 'inline' | 'block', id: string, label: string): string {
  const safe = escapeHtml(label);
  const lower = escapeHtml(label.toLowerCase());
  const attrs = `contenteditable="false" data-field-id="${id}" data-label="${safe}"`;
  if (kind === 'inline') {
    return `<span class="optional-widget" ${attrs} data-type="optional-inline" data-enabled="false">` +
      `<button type="button" class="optional-toggle-btn">+ ${safe}</button>` +
      '<span class="optional-body" style="display:none;">' +
      `<input type="text" placeholder="Digite ${lower}..." />` +
      '<button type="button" class="optional-hide-btn">ocultar</button></span></span>&nbsp;';
  }
  return `<div class="optional-widget is-block" ${attrs} data-type="optional-block" data-enabled="false">` +
    `<button type="button" class="optional-toggle-btn">+ Adicionar: ${safe}</button>` +
    '<div class="optional-body" style="display:none;">' +
    `<div class="optional-header"><span>${safe} (Ativo)</span><button type="button" class="optional-hide-btn">Ocultar</button></div>` +
    `<textarea rows="3" placeholder="Redija o texto de ${lower}..."></textarea></div></div><p><br></p>`;
}

export const PAGE_BREAK_HTML =
  '<div class="page-break" contenteditable="false" data-page-break="true" title="Quebra de página"><span>Quebra de página</span></div>';

/** Bloco de colunas lado a lado, cada uma com um parágrafo vazio */
export function buildColumnsBlockHtml(id: string, count: number): string {
  const cells = Array.from({ length: count }, (_, i) => `<div class="column-cell" data-col-index="${i}"><p><br></p></div>`).join('');
  return `<div class="columns-block" data-columns-id="${id}" data-columns="${count}" ` +
    `style="grid-template-columns:repeat(${count}, minmax(0, 1fr));">${cells}</div>`;
}
