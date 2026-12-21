/**
 * Único ponto de acesso à API de edição nativa do navegador (document.execCommand/queryCommand*).
 * Ela está obsoleta, porém ainda é a única que preserva o histórico e o comportamento nativo do contenteditable;
 * concentrar as chamadas aqui permite trocá-la por outra implementação mexendo em um só arquivo.
 */

const STATE_COMMANDS = [
  'bold', 'italic', 'underline', 'strikeThrough', 'subscript', 'superscript', 'insertUnorderedList', 'insertOrderedList',
  'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull'
];

export function runRichTextCommand(command: string, value?: string): boolean {
  return document.execCommand(command, false, value);
}

export function insertRichTextHtml(html: string): boolean {
  return runRichTextCommand('insertHTML', html);
}

export function readFormatState(): Record<string, boolean> {
  return Object.fromEntries(STATE_COMMANDS.map(command => [command, document.queryCommandState(command)]));
}

export function readBlockFormat(): string {
  const block = document.queryCommandValue('formatBlock').toUpperCase();
  return ['H1', 'H2', 'H3'].includes(block) ? block : 'P';
}

export function readFontName(): string {
  return document.queryCommandValue('fontName').replace(/["']/g, '');
}

export function readFontSize(): string {
  return document.queryCommandValue('fontSize');
}
