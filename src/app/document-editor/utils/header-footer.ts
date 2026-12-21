/** Campos dinâmicos de cabeçalho e rodapé: o modelo guarda chips que viram número de página e total na exibição */
export type HeaderFooterField = 'page' | 'total';

const FIELD_LABELS: Record<HeaderFooterField, string> = { page: 'Nº', total: 'Total' };
const FIELD_PATTERN = /(<span[^>]*\bhf-(page|total)\b[^>]*>)[^<]*(<\/span>)/g;

export function buildFieldHtml(field: HeaderFooterField): string {
  return `<span class="hf-field hf-${field}" contenteditable="false">${FIELD_LABELS[field]}</span>`;
}

export const DEFAULT_FOOTER_HTML =
  `<p style="text-align: center;">Página ${buildFieldHtml('page')} de ${buildFieldHtml('total')}</p>`;

/** Substitui os chips pelos números reais da página */
export function renderHeaderFooter(html: string, page: number, total: number): string {
  return html.replace(FIELD_PATTERN, (_match, open: string, field: HeaderFooterField, close: string) =>
    `${open}${field === 'page' ? page : total}${close}`);
}

/** Restaura os rótulos dos chips para a edição */
export function toEditableTemplate(html: string): string {
  return html.replace(FIELD_PATTERN, (_match, open: string, field: HeaderFooterField, close: string) =>
    `${open}${FIELD_LABELS[field]}${close}`);
}

export function isHeaderFooterEmpty(html: string): boolean {
  return !html.replace(/<[^>]*>/g, '').replace(/&nbsp;|\u200b/g, ' ').trim();
}
