import { DEFAULT_FOOTER_HTML } from './header-footer';
import { sanitizeImportedHtml } from './html-utils';
import { ExtractedField } from '../models/document.model';

const SCHEMA_VERSION = '2.0';

export interface DocumentSnapshot {
  fields: ExtractedField[];
  headerHtml: string;
  footerHtml: string;
  htmlSnapshot: string;
}

export interface ImportedDocument {
  headerHtml: string;
  footerHtml: string;
  html: string;
}

export type ImportResult = { ok: true; document: ImportedDocument } | { ok: false; error: string };

export function buildDocumentJson(snapshot: DocumentSnapshot): string {
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      mode: 'continuous-document',
      framework: 'Angular v22',
      ...snapshot
    },
    null,
    2
  );
}

/** Serializa o HTML no formato de importação, usado para "novo documento" e "documento de exemplo" */
export function buildImportText(htmlSnapshot: string): string {
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, htmlSnapshot });
}

/** Valida o JSON importado e sanitiza todo o HTML que ele traz */
export function parseDocumentJson(text: string): ImportResult {
  let data: Record<string, unknown> | null;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Arquivo JSON inválido.' };
  }
  const snapshot = data?.['htmlSnapshot'];
  if (!data || data['schemaVersion'] !== SCHEMA_VERSION || typeof snapshot !== 'string' || !snapshot.trim()) {
    return { ok: false, error: 'JSON incompatível ou sem htmlSnapshot.' };
  }
  const html = sanitizeImportedHtml(snapshot);
  if (!html) return { ok: false, error: 'Documento sem conteúdo válido.' };
  const header = data['headerHtml'];
  const footer = data['footerHtml'];
  return {
    ok: true,
    document: {
      html,
      headerHtml: typeof header === 'string' ? sanitizeImportedHtml(header) : '',
      footerHtml: typeof footer === 'string' ? sanitizeImportedHtml(footer) : DEFAULT_FOOTER_HTML
    }
  };
}

export function downloadJson(content: string, fileName: string): void {
  downloadText(content, fileName, 'application/json');
}

export function downloadText(content: string, fileName: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Troca o título da página durante a impressão, pois o navegador o sugere como nome do PDF */
export function setTitleWhilePrinting(title: string): void {
  const originalTitle = document.title;
  document.title = title.trim().replace(/[\/:*?"<>|]/g, '-') || 'documento';
  window.addEventListener('afterprint', () => { document.title = originalTitle; }, { once: true });
}
