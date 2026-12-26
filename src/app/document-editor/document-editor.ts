import { DocumentToolbar, ToolbarCommand } from './toolbar/document-toolbar';
import { DocumentStatus } from './status/document-status';
import { FloatingToolbars } from './floating-toolbars/floating-toolbars';
import { ModalDialog } from './modal-dialog/modal-dialog';
import { PecaDialogs } from './peca-dialogs/peca-dialogs';
import { createId, escapeHtml, sanitizeImportedHtml } from './utils/html-utils';
import {
  PAGE_BREAK_HTML, buildColumnsBlockHtml, buildImageWidgetHtml, mergeContinuedWidgets
} from './utils/widget-html';
import {
  HeaderFooterField, buildFieldHtml, isHeaderFooterEmpty, renderHeaderFooter, toEditableTemplate, DEFAULT_FOOTER_HTML
} from './utils/header-footer';
import { splitHtmlIntoPages } from './utils/pagination';
import * as columnsDom from './utils/columns-dom';
import * as tableDom from './utils/table-dom';
import { DocumentHistory } from './utils/document-history';
import { buildDocumentJson, buildImportText, downloadJson, downloadText, parseDocumentJson, setTitleWhilePrinting } from './utils/document-io';
import {
  insertRichTextHtml, readBlockFormat, readFontName, readFontSize, readFormatState, runRichTextCommand
} from './utils/rich-text';
import { findTextHits } from './utils/text-search';
import { countWords } from './utils/word-count';
import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, QueryList, ViewChild, ViewChildren, computed, inject, signal
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExtractedField } from './models/document.model';
import { PecaGeracao, PecaInsertion, PecaRequest, PecaValues } from './models/peca.model';
import { PecaCatalogService } from './utils/peca-catalog.service';
import { analyzeTemplate, buildInsertionHtml, resolveTemplate, toPpeTemplate } from './utils/peca-tokens';
import { ColumnsAction, ColumnsToolbarState, LinkToolbarState, TableAction, TableTarget } from './models/floating.model';

const MAX_DOM_RETRIES = 20;
const DOM_RETRY_DELAY_MS = 50;
const WORD_COUNT_DEBOUNCE_MS = 300;

const EXEC_COMMANDS = [
  'bold', 'italic', 'underline', 'strikeThrough', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull',
  'insertUnorderedList', 'insertOrderedList', 'indent', 'outdent', 'superscript', 'subscript'
];

const LINE_HEIGHTS = ['1', '1.5'];

/** Inserções diretas (sem janela); os nomes são gerados porque servem apenas de identificação */
const PECA_DIRECT_COMMANDS: Record<string, (id: string) => PecaInsertion> = {
  'peca:aberto': id => ({ kind: 'ABERTO', args: [id, '50'] }),
  'peca:abertoParagrafo': id => ({ kind: 'ABERTO_PARAGRAFO', args: [id, '500'] }),
  'peca:delegacia': id => ({ kind: 'SELECAO', args: ['delegacias_uf', id] }),
  'peca:usuario': id => ({ kind: 'SELECAO', args: ['usuarios_uf', id] }),
  'peca:opcional': id => ({ kind: 'OPCIONAL', args: [id] }),
  'peca:opcionalDesmarcada': id => ({ kind: 'OPCIONAL_DESMARCADA', args: [id] }),
  'peca:secampo': id => ({ kind: 'SECAMPO', args: [id] })
};
const LINE_BLOCKS = 'p, h1, h2, h3, h4, li, blockquote, pre';

type HeaderFooterKind = 'header' | 'footer';

interface AppDialog {
  kind: 'confirm' | 'alert' | 'link';
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
  onConfirm?: () => void;
}

interface DocPage { index: number; html: string; }

@Component({
  selector: 'app-document-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, DocumentToolbar, DocumentStatus, FloatingToolbars, ModalDialog, PecaDialogs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './document-editor.html',
  styleUrl: './document-editor.css'
})
export class DocumentEditor implements AfterViewInit, OnDestroy {
  @ViewChildren('editorSurface')
  editorSurfaces?: QueryList<ElementRef<HTMLDivElement>>;

  @ViewChild('jsonOpen') private jsonOpen?: ElementRef<HTMLInputElement>;
  @ViewChild('localImage') private localImage?: ElementRef<HTMLInputElement>;
  readonly docTitle = signal('Documento sem título');
  readonly formatState = signal<Record<string, boolean>>({});
  readonly blockFormat = signal('P');
  readonly fontName = signal('');
  readonly fontSize = signal('');
  readonly canBreakColumn = signal(false);
  readonly zoom = signal(100);
  readonly searchStatus = signal('');
  /** Contagem recalculada com debounce: reler o HTML inteiro a cada tecla seria caro em documentos longos */
  readonly wordCount = signal(0);
  private wordCountTimer: ReturnType<typeof setTimeout> | null = null;

  private scheduleWordCount(): void {
    if (this.wordCountTimer) clearTimeout(this.wordCountTimer);
    this.wordCountTimer = setTimeout(() => {
      this.wordCountTimer = null;
      this.wordCount.set(countWords(this.rawHtml()));
    }, WORD_COUNT_DEBOUNCE_MS);
  }

  runToolbar(event: ToolbarCommand): void {
    const {name, value} = event;
    switch (name) {
      case 'new':
        this.askConfirm('Novo documento', 'Criar um documento em branco? Salve o documento atual se quiser guardá-lo.', 'Criar', () => {
          this.docTitle.set('Documento sem título');
          this.setMode('edit');
          this.importJsonText(buildImportText('<p><br></p>'));
        });
        return;
      case 'sample': {
        this.askConfirm('Documento de exemplo', 'Substituir o documento atual pelo exemplo?', 'Substituir', () => {
          const example = document.getElementById('initial-document-template') as HTMLTemplateElement | null;
          if (!example?.innerHTML.trim()) return;
          this.setMode('edit');
          this.docTitle.set('Contrato de exemplo');
          this.importJsonText(buildImportText(example.innerHTML));
        });
        return;
      }
      case 'openJson': this.jsonOpen?.nativeElement.click(); return;
      case 'savePdf': this.savePdf(); return;
      case 'saveJson': this.exportJson(); return;
      case 'print': this.printDocument(); return;
      case 'peca:exportar': this.exportPecaModelo(); return;
      case 'edit': this.setMode('edit'); return;
      case 'preview': this.setMode('preview'); return;
      case 'json': this.setMode('json'); return;
    }
    if (this.viewMode() !== 'edit') return;
    if (this.headerFooterEdit() && !this.isTextFormatCommand(name) && name !== 'table') return;
    if (name.startsWith('peca:')) {
      this.runPecaCommand(name);
      return;
    }
    switch (name) {
      case 'undo': this.undo(); return;
      case 'redo': this.redo(); return;
      case 'clear': this.clearFormatting(); return;
      case 'image': this.saveSelection(); this.localImage?.nativeElement.click(); return;
      case 'table': {
        const [cols, rows] = (value ?? '3x3').split('x').map(Number);
        this.insertTable(cols, rows);
        return;
      }
      case 'columns': this.insertColumns(Number(value) || 2); return;
      case 'columnBreak': this.insertColumnBreak(); return;
      case 'pageBreak': this.insertPageBreak(); return;
      case 'rule': this.exec('insertHorizontalRule'); return;
      case 'link': this.openLinkDialog(this.linkAtCaret()); return;
      case 'format': if(value) this.exec('formatBlock',value); return;
      case 'font': if(value) this.exec('fontName',value); return;
      case 'size': if(value) this.exec('fontSize',value); return;
      case 'color': if(value && /^#[0-9a-f]{6}$/i.test(value)) this.exec('foreColor',value); return;
      case 'highlight': this.exec('hiliteColor','#fff2a6'); return;
      case 'lineHeight': if (value && LINE_HEIGHTS.includes(value)) this.applyLineHeight(value); return;
      default:
        if (EXEC_COMMANDS.includes(name)) this.exec(name);
    }
  }

  private isTextFormatCommand(name: string): boolean {
    return EXEC_COMMANDS.includes(name) || ['font', 'size', 'color', 'highlight'].includes(name);
  }

  findNext(value: string): void {
    const term = value.trim();
    if (!term) { this.searchStatus.set('Digite um termo para localizar.'); return; }
    if (this.viewMode() === 'json') { this.searchStatus.set('Volte à edição para localizar texto.'); return; }
    const roots = this.getEditorRoots();
    const hits = findTextHits(roots, term);
    if (!hits.length) { this.searchStatus.set('Nenhum resultado.'); return; }
    const prior = this.savedRange;
    const found = prior ? hits.findIndex(h => h.node === prior.startContainer && h.start === prior.startOffset && h.end === prior.endOffset) : -1;
    const i = (found + 1) % hits.length;
    const h = hits[i];
    const range = document.createRange(); range.setStart(h.node,h.start); range.setEnd(h.node,h.end);
    this.activePageIndex = roots.indexOf(h.root);
    this.focusEditorWithoutScroll(h.root);
    const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range);
    this.savedRange = range.cloneRange();
    h.node.parentElement?.scrollIntoView({block:'nearest',inline:'nearest'});
    this.searchStatus.set('Resultado '+(i+1)+' de '+hits.length);
  }

  readonly pages = signal<DocPage[]>([{ index: 0, html: '' }]);

  /** Modos: 'edit' | 'preview' | 'json' */
  readonly viewMode = signal<'edit' | 'preview' | 'json'>('edit');

  /** Snapshot do HTML contínuo e dos campos extraídos para o JSON */
  readonly rawHtml = signal<string>('');
  readonly extractedFields = signal<ExtractedField[]>([]);

  /** Menu de contexto da tabela (clique direito): guarda também o alvo clicado */
  readonly contextMenu = signal<TableTarget | null>(null);

  /** Toolbar de tabela (clique na tabela) */
  readonly tableToolbar = signal<TableTarget | null>(null);

  /** Toolbar de bloco de colunas */
  readonly columnsToolbar = signal<ColumnsToolbarState | null>(null);

  /** Imagem atualmente selecionada no editor */
  readonly selectedImageWidget = signal<HTMLElement | null>(null);

  /** Confirmação de remoção de imagem */
  readonly pendingDeleteImage = signal<number | null>(null);

  /** Confirmação de remoção de tabela */
  /** Posição da tabela no documento: a paginação pode recriar o DOM e invalidar a referência ao elemento */
  readonly pendingDeleteTable = signal<number | null>(null);

  private imageResizeState: {
    widget: HTMLElement;
    frame: HTMLElement;
    startX: number;
    startWidth: number;
  } | null = null;

  readonly documentJson = computed(() =>
    buildDocumentJson({
      fields: this.extractedFields(),
      headerHtml: this.headerHtml(),
      footerHtml: this.footerHtml(),
      htmlSnapshot: this.rawHtml()
    })
  );

  private savedRange: Range | null = null;
  private readonly history = new DocumentHistory();
  private readonly pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  private historyDebounce: ReturnType<typeof setTimeout> | null = null;
  private isApplyingHistory = false;
  private activePageIndex = 0;
  private isPaginating = false;
  private paginationTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly sanitizer = inject(DomSanitizer);
  private readonly pecaCatalogo = inject(PecaCatalogService);
  readonly headerHtml = signal('');
  readonly footerHtml = signal(DEFAULT_FOOTER_HTML);
  /** Cabeçalho/rodapé em edição (duplo clique) e o rascunho exibido no editor */
  readonly headerFooterEdit = signal<{ kind: HeaderFooterKind; page: number } | null>(null);
  readonly headerFooterDraft = signal<SafeHtml>('');

  /** Todo HTML de cabeçalho/rodapé passa pelo sanitizador antes de ser marcado como confiável para o [innerHTML] */
  private toTrustedHtml(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(sanitizeImportedHtml(html));
  }

  /** Cabeçalho e rodapé de cada folha, com os campos de página e total já preenchidos */
  readonly pageViews = computed(() => {
    const total = this.pages().length;
    const render = (html: string, page: number): { html: SafeHtml; empty: boolean } => ({
      html: this.toTrustedHtml(renderHeaderFooter(html, page, total)),
      empty: isHeaderFooterEmpty(html)
    });
    return this.pages().map((_page, index) => ({
      header: render(this.headerHtml(), index + 1),
      footer: render(this.footerHtml(), index + 1)
    }));
  });

  startHeaderFooterEdit(kind: HeaderFooterKind, page: number): void {
    if (this.viewMode() !== 'edit') return;
    this.finishHeaderFooterEdit();
    const template = toEditableTemplate(kind === 'header' ? this.headerHtml() : this.footerHtml());
    this.headerFooterDraft.set(this.toTrustedHtml(template));
    this.headerFooterEdit.set({ kind, page });
    this.later(() => {
      const editor = this.headerFooterEditor();
      if (!editor) return;
      editor.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
  }

  finishHeaderFooterEdit(): void {
    const edit = this.headerFooterEdit();
    if (!edit) return;
    const html = sanitizeImportedHtml((this.headerFooterEditor()?.innerHTML ?? '').replace(/\u200b/g, ''));
    const value = isHeaderFooterEmpty(html) ? '' : html;
    this.headerFooterEdit.set(null);
    (edit.kind === 'header' ? this.headerHtml : this.footerHtml).set(value);
    this.getActiveRoot()?.focus({ preventScroll: true });
  }

  insertHeaderFooterField(field: HeaderFooterField): void {
    const editor = this.headerFooterEditor();
    if (!editor) return;
    editor.focus({ preventScroll: true });
    // o caractere invisível mantém o cursor fora do chip, que não é editável
    insertRichTextHtml(`${buildFieldHtml(field)}&#8203;`);
  }

  private headerFooterEditor(): HTMLElement | null {
    return document.querySelector<HTMLElement>('.hf-editor');
  }

  /** Modal genérico (confirmação, aviso e inserção de link) no lugar dos diálogos nativos do navegador */
  readonly dialog = signal<AppDialog | null>(null);
  readonly linkUrl = signal('');
  readonly linkText = signal('');
  readonly linkError = signal('');
  readonly linkNeedsText = signal(false);
  readonly linkToolbar = signal<{ x: number; y: number; index: number; href: string } | null>(null);
  private editingLink: number | null = null;

  askConfirm(title: string, message: string, confirmLabel: string, onConfirm: () => void, danger = false): void {
    this.dialog.set({ kind: 'confirm', title, message, confirmLabel, danger, onConfirm });
  }

  showAlert(message: string): void {
    this.dialog.set({ kind: 'alert', title: 'Aviso', message, confirmLabel: 'OK', danger: false });
  }

  closeDialog(): void {
    if (!this.dialog()) return;
    this.editingLink = null;
    this.dialog.set(null);
    this.getActiveRoot()?.focus({ preventScroll: true });
  }

  confirmDialog(): void {
    const current = this.dialog();
    if (!current) return;
    this.dialog.set(null);
    current.onConfirm?.();
  }

  /** Link do documento que contém o cursor (permite editar em vez de inserir outro) */
  private linkAtCaret(): HTMLAnchorElement | null {
    const root = this.getActiveRoot();
    const node = window.getSelection()?.anchorNode ?? this.savedRange?.startContainer ?? null;
    const element = node instanceof HTMLElement ? node : (node?.parentElement ?? null);
    const anchor = element?.closest<HTMLAnchorElement>('a[href]') ?? null;
    return anchor && root?.contains(anchor) ? anchor : null;
  }

  openLinkDialog(anchor: HTMLAnchorElement | null = null): void {
    this.hideLinkToolbar();
    this.editingLink = anchor ? this.linkIndex(anchor) : null;
    this.linkNeedsText.set(!!anchor || !this.savedRange || this.savedRange.collapsed);
    this.linkUrl.set(anchor?.getAttribute('href') ?? 'https://');
    this.linkText.set(anchor?.textContent ?? '');
    this.linkError.set('');
    this.dialog.set({
      kind: 'link',
      title: anchor ? 'Editar link' : 'Inserir link',
      message: '',
      confirmLabel: anchor ? 'Salvar' : 'Inserir',
      danger: false
    });
    this.later(() => {
      const input = document.querySelector<HTMLInputElement>('.modal-form input');
      input?.focus();
      input?.select();
    });
  }

  submitLink(): void {
    const raw = this.linkUrl().trim();
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      this.linkError.set('Endereço inválido.');
      return;
    }
    if (!['https:', 'http:'].includes(url.protocol)) {
      this.linkError.set('Use um endereço HTTP ou HTTPS.');
      return;
    }
    this.dialog.set(null);
    if (this.editingLink !== null) {
      this.updateLink(this.editingLink, url.href, this.linkText().trim());
      return;
    }
    if (!this.linkNeedsText()) {
      this.exec('createLink', url.href);
      return;
    }
    const label = this.linkText().trim() || url.href;
    this.insertHtmlAtCursor(`<a href="${escapeHtml(url.href)}">${escapeHtml(label)}</a>`);
  }

  /** A paginação pode recriar o DOM, então o link é localizado pela posição e não pela referência ao elemento */
  private linkIndex(anchor: HTMLAnchorElement): number {
    return this.allLinks().indexOf(anchor);
  }

  private allLinks(): HTMLAnchorElement[] {
    return this.getEditorRoots().flatMap(root => Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]')));
  }

  private updateLink(index: number, href: string, text: string): void {
    this.editingLink = null;
    const anchor = this.allLinks()[index];
    if (!anchor) return;
    anchor.setAttribute('href', href);
    if (text && text !== anchor.textContent) anchor.textContent = text;
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  editLinkAt(index: number): void {
    const anchor = this.allLinks()[index];
    if (anchor) this.openLinkDialog(anchor);
  }

  removeLink(index: number): void {
    this.hideLinkToolbar();
    const anchor = this.allLinks()[index];
    if (!anchor) return;
    anchor.replaceWith(...Array.from(anchor.childNodes));
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  hideLinkToolbar(): void {
    this.linkToolbar.set(null);
  }

  private showLinkToolbar(anchor: HTMLAnchorElement): void {
    const rect = anchor.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.left, window.innerWidth - 320));
    this.linkToolbar.set({ x, y: rect.bottom + 6, index: this.linkIndex(anchor), href: anchor.getAttribute('href') ?? '' });
  }

  private readonly onDocumentKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      if (this.dialog()) {
        this.closeDialog();
        return;
      }
      if (this.headerFooterEdit()) {
        this.finishHeaderFooterEdit();
        return;
      }
      this.hideLinkToolbar();
      if (this.pendingDeleteImage() !== null) {
        this.cancelDeleteImage();
        return;
      }
      if (this.pendingDeleteTable() !== null) {
        this.cancelDeleteTable();
        return;
      }
      this.hideContextMenu();
      this.hideTableToolbar();
      this.hideColumnsToolbar();
      this.clearImageSelection();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      this.savePdf();
      return;
    }

    const active = document.activeElement as HTMLElement | null;
    const roots = this.getEditorRoots();
    const inEditor = !!(active && roots.some(root => root.contains(active)));

    if ((event.key === 'Delete' || event.key === 'Backspace') && this.selectedImageWidget()) {
      const tag = (active?.tagName || '').toLowerCase();
      const typingInRealField = tag === 'input' || tag === 'textarea';
      if (!typingInRealField) {
        event.preventDefault();
        this.deleteSelectedImage();
        return;
      }
    }

    if (!inEditor || active?.matches('input, textarea, select') || event.isComposing || this.viewMode() !== 'edit') return;

    if (this.isUndoRedo(event)) {
      event.preventDefault();
      this.applyHistoryStep(event.shiftKey || event.key.toLowerCase() === 'y' ? 1 : -1);
      return;
    }

    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.insertPageBreak();
      return;
    }

    if ((event.key === 'Backspace' || event.key === 'Delete') && this.removePageBreakNextToCaret(event.key)) {
      event.preventDefault();
      return;
    }

    if (event.key === 'Tab') {
      const cellFromActive = active?.closest?.('td, th') as HTMLElement | null;
      const sel = window.getSelection();
      const anchor = sel?.anchorNode;
      const anchorEl = (anchor instanceof HTMLElement ? anchor : anchor?.parentElement) ?? null;
      const cell = cellFromActive ?? (anchorEl?.closest('td, th') as HTMLElement | null);
      const root = this.getActiveRoot();
      if (cell && root && root.contains(cell)) {
        event.preventDefault();
        this.moveFocus(cell, event.shiftKey ? -1 : 1);
      }
    }
  };

  private readonly onSelectionChange = (): void => {
    const sel = window.getSelection();
    const anchor = sel?.anchorNode;
    if (!anchor || !this.getSelectableRoots().some(root => root.contains(anchor))) return;
    this.saveSelection();
    if (this.viewMode() !== 'edit') return;

    const lineHeight = this.blockAt(anchor)?.style.lineHeight;
    this.formatState.set({
      ...readFormatState(),
      lineHeight1: lineHeight === '1',
      lineHeight15: lineHeight === '1.5'
    });
    this.blockFormat.set(readBlockFormat());
    this.fontName.set(readFontName());
    this.fontSize.set(readFontSize());
    this.canBreakColumn.set(!!this.getColumnContext()?.next);
  };

  ngAfterViewInit(): void {
    this.renderInitialContent();
    // render initial page into DOM, then paginate
    this.later(() => {
      this.applyPagesToDom(this.pages().map(p => p.html));
      this.repaginatePreservingCaret();
      this.captureSnapshot();
      this.pushHistory(this.rawHtml(), true);
    }, 0);

    // Captura Tab em células de tabela e Escape para fechar o menu de contexto
    document.addEventListener('keydown', this.onDocumentKeydown, true);
    document.addEventListener('mousedown', this.onDocumentMouseDown, true);
    document.addEventListener('selectionchange', this.onSelectionChange);
  }

  /** setTimeout rastreado: os pendentes são cancelados ao destruir o componente */
  private later(callback: () => void, delayMs = 0): void {
    const timer = setTimeout(() => {
      this.pendingTimers.delete(timer);
      callback();
    }, delayMs);
    this.pendingTimers.add(timer);
  }

  ngOnDestroy(): void {
    this.pendingTimers.forEach(clearTimeout);
    this.pendingTimers.clear();
    document.removeEventListener('keydown', this.onDocumentKeydown, true);
    document.removeEventListener('mousedown', this.onDocumentMouseDown, true);
    document.removeEventListener('selectionchange', this.onSelectionChange);
    document.removeEventListener('mousemove', this.onImageResizeMove, true);
    document.removeEventListener('mouseup', this.onImageResizeEnd, true);
    if (this.wordCountTimer) {
      clearTimeout(this.wordCountTimer);
      this.wordCountTimer = null;
    }
    if (this.historyDebounce) {
      clearTimeout(this.historyDebounce);
      this.historyDebounce = null;
    }
    if (this.paginationTimer) {
      clearTimeout(this.paginationTimer);
      this.paginationTimer = null;
    }
  }

  /** Salva a posição do cursor para inserir componentes exatamente onde o usuário estava digitando */
  saveSelection(): void {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const roots = this.getSelectableRoots();
      if (roots.some(root => root.contains(range.commonAncestorContainer))) {
        this.savedRange = range.cloneRange();
      }
    }
  }

  /** Comandos nativos de edição contínua (negrito, alinhamento, listas, títulos) */
  exec(command: string, value?: string): void {
    const headerFooter = this.headerFooterEditor();
    if (headerFooter) {
      headerFooter.focus({ preventScroll: true });
      runRichTextCommand(command, value);
      return;
    }
    const root = this.getActiveRoot();
    if (!root) return;
    this.focusEditorWithoutScroll(root);
    this.restoreSelection();
    runRichTextCommand(command, value);
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  private blockAt(node: Node | null | undefined): HTMLElement | null {
    const element = node instanceof HTMLElement ? node : (node?.parentElement ?? null);
    return element?.closest<HTMLElement>(LINE_BLOCKS) ?? null;
  }

  /** Aplica o espaçamento entre linhas a todos os blocos tocados pela seleção */
  applyLineHeight(value: string): void {
    this.applyToSelectedBlocks(blocks => blocks.forEach(block => { block.style.lineHeight = value; }));
  }

  private applyToSelectedBlocks(apply: (blocks: HTMLElement[]) => void): void {
    const root = this.getActiveRoot();
    if (!root) return;
    this.focusEditorWithoutScroll(root);
    this.restoreSelection();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    if (!this.blockAt(selection.anchorNode)) runRichTextCommand('formatBlock', 'P');
    const range = selection.getRangeAt(0);
    const blocks = Array.from(root.querySelectorAll<HTMLElement>(LINE_BLOCKS)).filter(block => range.intersectsNode(block));
    const targets = blocks.length ? blocks : [this.blockAt(selection.anchorNode)].filter((block): block is HTMLElement => !!block);
    apply(targets);
    this.onSelectionChange();
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  // ---- Gerador de peças ----

  readonly pecaRequest = signal<PecaRequest | null>(null);

  private runPecaCommand(name: string): void {
    const direct = PECA_DIRECT_COMMANDS[name];
    if (direct) {
      this.saveSelection();
      this.insertPeca(direct(createId('campo')));
      return;
    }
    this.saveSelection();
    if (name === 'peca:campo') this.pecaRequest.set({ type: 'campo' });
    if (name === 'peca:lista') this.pecaRequest.set({ type: 'lista' });
    if (name === 'peca:gerar') this.generatePeca();
  }

  /** Exporta sempre o modelo: na peça gerada, é o modelo de origem, não o texto já resolvido */
  private exportPecaModelo(): void {
    const modelo = this.pecaModelo() ?? this.rawHtml();
    downloadText(toPpeTemplate(modelo), `${this.docTitle().trim() || 'modelo'}.html`, 'text/html');
  }

  closePecaDialog(): void {
    this.pecaRequest.set(null);
    this.getActiveRoot()?.focus({ preventScroll: true });
  }

  /** Insere a marcação no cursor; áreas (com fechamento) envolvem o texto selecionado */
  insertPeca(insertion: PecaInsertion): void {
    this.pecaRequest.set(null);
    this.insertHtmlAtCursor(buildInsertionHtml(insertion, this.selectedHtml()));
  }

  /** Modelo (com as marcações) de que a peça atual foi gerada; permite voltar a editá-lo; a peça gerada abre só para leitura */
  readonly pecaModelo = signal<string | null>(null);

  /**
   * Gera a peça direto, sem perguntas: campos do sistema e repetições vêm do serviço REST (registro de exemplo do PPE);
   * sem o serviço, áreas condicionais aparecem, repetições valem 1 e campos do sistema ficam vazios
   */
  async generatePeca(): Promise<void> {
    const modelo = this.rawHtml();
    const { params, errors } = analyzeTemplate(modelo);
    if (errors.length) {
      this.showAlert(errors.join('\n'));
      return;
    }
    const geracao = await this.pecaCatalogo.montarGeracao(params).catch((): PecaGeracao | null => null);
    if (!geracao) this.showAlert('Serviço de dados do PPE indisponível (npm start). A peça foi gerada sem os dados do registro.');
    const values: PecaValues = geracao?.values ?? Object.fromEntries(params.map(param => [param.key, param.defaultValue]));
    this.setMode('edit');
    this.loadDocument(this.pecaHtml(resolveTemplate(modelo, values, geracao?.itens)), this.headerHtml(), this.footerHtml());
    // setMode('preview') capturaria o DOM ainda antigo e desfaria a troca; o DOM é atualizado em loadDocument
    this.viewMode.set('preview');
    this.pecaModelo.set(modelo);
  }

  voltarAoModelo(): void {
    const modelo = this.pecaModelo();
    if (modelo === null) return;
    this.setMode('edit');
    this.loadDocument(this.pecaHtml(modelo), this.headerHtml(), this.footerHtml());
    this.pecaModelo.set(null);
  }

  /** HTML da peça sanitizado; peça sem conteúdo vira um parágrafo vazio em vez de erro de importação */
  private pecaHtml(html: string): string {
    return sanitizeImportedHtml(html) || '<p><br></p>';
  }

  private selectedHtml(): string {
    const root = this.getActiveRoot();
    if (!root) return '';
    this.focusEditorWithoutScroll(root);
    this.restoreSelection();
    const range = window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null;
    if (!range || range.collapsed || !root.contains(range.commonAncestorContainer)) return '';
    const holder = document.createElement('div');
    holder.append(range.cloneContents());
    return holder.innerHTML;
  }

  undo(): void {
    this.applyHistoryStep(-1);
  }

  redo(): void {
    this.applyHistoryStep(1);
  }

  clearFormatting(): void {
    const root = this.getActiveRoot();
    if (!root) return;
    this.focusEditorWithoutScroll(root);
    this.restoreSelection();
    runRichTextCommand('removeFormat');
    runRichTextCommand('unlink');
    // normaliza para parágrafo quando possível (sem quebrar listas/tabelas)
    const sel = window.getSelection();
    const node = sel?.anchorNode as Node | null;
    const el = (node instanceof HTMLElement ? node : node?.parentElement) ?? null;
    if (el && !el.closest('table') && !el.closest('li')) {
      runRichTextCommand('formatBlock', 'P');
    }
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  /** Decide se o clique ativa (true), oculta (false) ou não altera (null) a área opcional; clicar no corpo, fora dos campos, alterna e, com a área oculta, qualquer clique reativa */
  private optionalClickAction(target: HTMLElement, widget: HTMLElement): boolean | null {
    if (widget.getAttribute('data-enabled') !== 'true') return true;
    if (target.closest('.optional-hide-btn')) return false;
    if (target.closest('input, textarea, button')) return null;
    return target.closest('.optional-body') ? false : null;
  }

  private setOptionalEnabled(widget: HTMLElement, enabled: boolean): void {
    const block = widget.classList.contains('is-block');
    const body = widget.querySelector<HTMLElement>('.optional-body');
    const toggle = widget.querySelector<HTMLElement>('.optional-toggle-btn');
    widget.setAttribute('data-enabled', String(enabled));
    if (body) body.style.display = enabled ? (block ? 'block' : 'inline-flex') : 'none';
    if (toggle) toggle.style.display = enabled ? 'none' : 'inline-flex';
    const title = widget.querySelector('.optional-header span');
    if (title) title.textContent = `${widget.getAttribute('data-label') ?? ''} (${enabled ? 'Ativo' : 'Oculto: não entra na peça'})`;
    if (enabled) widget.querySelector<HTMLElement>('input, textarea')?.focus();
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  /** Delegação de cliques para expandir/ocultar campos opcionais e interagir com imagens */
  onSurfaceClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    const imageAction = target.closest('[data-img-action]') as HTMLElement | null;
    if (imageAction) {
      event.preventDefault();
      event.stopPropagation();
      const widget = imageAction.closest('.image-widget') as HTMLElement | null;
      if (widget) this.handleImageAction(imageAction.getAttribute('data-img-action') || '', widget);
      return;
    }

    const imageWidget = target.closest('.image-widget') as HTMLElement | null;
    if (imageWidget) {
      event.preventDefault();
      event.stopPropagation();
      this.selectImageWidget(imageWidget);
      this.hideContextMenu();
      this.hideTableToolbar();
      this.hideColumnsToolbar();
      return;
    }

    this.clearImageSelection();
    this.hideLinkToolbar();

    const link = this.viewMode() === 'edit' ? target.closest<HTMLAnchorElement>('a[href]') : null;
    if (link) {
      this.showLinkToolbar(link);
      this.hideTableToolbar();
      this.hideColumnsToolbar();
      this.hideContextMenu();
      return;
    }

    const optional = this.viewMode() === 'edit' ? target.closest<HTMLElement>('.optional-widget') : null;
    const optionalAction = optional ? this.optionalClickAction(target, optional) : null;
    if (optional && optionalAction !== null) this.setOptionalEnabled(optional, optionalAction);

    const cell = target.closest('td, th') as HTMLElement | null;
    const table = target.closest('table') as HTMLTableElement | null;
    if (cell && table) {
      this.showTableToolbar(table, cell);
      this.hideColumnsToolbar();
      this.hideContextMenu();
      return;
    }

    const columnsBlock = target.closest('.columns-block') as HTMLElement | null;
    if (columnsBlock) {
      this.showColumnsToolbar(columnsBlock);
      this.hideTableToolbar();
      this.hideContextMenu();
      return;
    }

    this.hideContextMenu();
    this.hideTableToolbar();
    this.hideColumnsToolbar();
  }

  onSurfaceInput(event?: Event): void {
    if (this.isPaginating) return;
    this.autoGrowTextarea(event?.target);
    const sel = window.getSelection();
    const node = sel?.anchorNode as Node | null;
    const el = (node instanceof HTMLElement ? node : node?.parentElement) ?? null;
    const page = el?.closest('.page-content') as HTMLElement | null;
    if (page?.dataset['pageIndex']) this.activePageIndex = Number(page.dataset['pageIndex']) || 0;
    this.captureSnapshot();
    this.scheduleHistoryPush();
    this.schedulePagination();
  }

  /** Alternativa ao `field-sizing: content` para navegadores sem suporte: a caixa cresce com o texto, sem barra de rolagem */
  private autoGrowTextarea(target: EventTarget | null | undefined): void {
    if (!(target instanceof HTMLTextAreaElement)) return;
    target.style.height = 'auto';
    target.style.height = `${target.scrollHeight}px`;
  }

  onSurfaceFocus(event: FocusEvent): void {
    this.finishHeaderFooterEdit();
    const page = (event.currentTarget as HTMLElement | null);
    if (page?.dataset['pageIndex']) this.activePageIndex = Number(page.dataset['pageIndex']) || 0;
  }

  /** Insere uma tabela em branco (colunas × linhas) */
  insertTable(cols = 3, rows = 3): void {
    const safeCols = Math.min(10, Math.max(1, Math.floor(cols) || 1));
    const safeRows = Math.min(20, Math.max(1, Math.floor(rows) || 1));
    const row = `<tr>${'<td tabindex="0"></td>'.repeat(safeCols)}</tr>`;
    const inserted = this.insertBlockAtCaret(`<table><tbody>${row.repeat(safeRows)}</tbody></table>`);
    if (!inserted) return;
    const firstCell = inserted.nodes[0].querySelector('td') as HTMLElement | null;
    this.finishBlockInsertion(firstCell ?? inserted.after);
  }

  /** Insere um bloco de texto em colunas lado a lado */
  insertColumns(count: number): void {
    const safeCount = Math.min(4, Math.max(2, Math.floor(count) || 2));
    const inserted = this.insertBlockAtCaret(buildColumnsBlockHtml(createId('cols'), safeCount));
    if (!inserted) return;
    this.finishBlockInsertion(inserted.nodes[0].querySelector('.column-cell p') as HTMLElement);
  }

  /** Quebra de coluna: o conteúdo após o cursor passa para o início da próxima coluna */
  insertColumnBreak(): void {
    const context = this.getColumnContext();
    if (!context?.next) return;
    const { root, cell, next, range } = context;
    this.focusEditorWithoutScroll(root);
    if (!range.collapsed) range.deleteContents();

    const tailRange = document.createRange();
    tailRange.selectNodeContents(cell);
    tailRange.setStart(range.startContainer, range.startOffset);
    const tail = tailRange.extractContents();

    this.fillEmptyBlocks(cell);
    if (!cell.firstChild) cell.innerHTML = '<p><br></p>';
    if (this.isBlockEmpty(next)) next.innerHTML = '';
    next.insertBefore(tail, next.firstChild);
    this.fillEmptyBlocks(next);
    if (!next.firstChild) next.innerHTML = '<p><br></p>';

    this.hideColumnsToolbar();
    this.placeCaretAtStart(next.firstElementChild as HTMLElement);
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  /** Cursor atual dentro de uma coluna (sem alterar a seleção do usuário) */
  private getColumnContext(): { root: HTMLElement; cell: HTMLElement; next: HTMLElement | null; range: Range } | null {
    const roots = this.getEditorRoots();
    const sel = window.getSelection();
    const live = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    const range = live && roots.some(r => r.contains(live.startContainer)) ? live : this.savedRange;
    if (!range) return null;
    const anchor = range.startContainer;
    const cell = (anchor instanceof HTMLElement ? anchor : anchor.parentElement)?.closest('.column-cell') as HTMLElement | null;
    const block = cell?.closest('.columns-block') as HTMLElement | null;
    const root = roots.find(r => block && r.contains(block));
    if (!cell || !block || !root) return null;
    const cells = Array.from(block.querySelectorAll(':scope > .column-cell')) as HTMLElement[];
    return { root, cell, next: cells[cells.indexOf(cell) + 1] ?? null, range };
  }

  private isBlockEmpty(el: HTMLElement): boolean {
    return !el.textContent?.replace(/\u200B/g, '').trim() && !el.querySelector('img, table, hr, ul, ol, [data-field-id], .image-widget');
  }

  private fillEmptyBlocks(container: HTMLElement): void {
    Array.from(container.children).forEach(child => {
      if (child instanceof HTMLElement && /^(P|H[1-6]|LI)$/.test(child.tagName) && !child.firstChild) child.innerHTML = '<br>';
    });
  }

  private topLevelBlock(root: HTMLElement, node: Node): HTMLElement | null {
    let current: Node | null = node;
    while (current && current.parentNode !== root) current = current.parentNode;
    return current instanceof HTMLElement ? current : null;
  }

  private canSplitBlock(block: HTMLElement): boolean {
    const isWidget = block.getAttribute('contenteditable') === 'false'
      || ['columns-block', 'image-widget', 'optional-widget', 'page-break'].some(c => block.classList.contains(c));
    return /^(P|H[1-6]|BLOCKQUOTE|PRE|DIV)$/.test(block.tagName) && !isWidget;
  }

  /**
   * Insere blocos no cursor dividindo o parágrafo atual em dois.
   * Retorna os nós inseridos e o parágrafo que fica logo depois deles.
   */
  private insertBlockAtCaret(html: string): { nodes: HTMLElement[]; after: HTMLElement } | null {
    const root = this.getActiveRoot();
    if (!root) return null;
    this.focusEditorWithoutScroll(root);
    this.restoreSelection();

    const holder = document.createElement('template');
    holder.innerHTML = html;
    const nodes = Array.from(holder.content.children) as HTMLElement[];
    const newParagraph = (): HTMLElement => {
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      return p;
    };
    const insertAfterBlock = (reference: HTMLElement | null): { nodes: HTMLElement[]; after: HTMLElement } => {
      const after = newParagraph();
      if (reference) reference.after(...nodes, after);
      else root.append(...nodes, after);
      return { nodes, after };
    };

    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0) : null;
    if (!range) return insertAfterBlock(root.lastElementChild as HTMLElement | null);
    if (!range.collapsed) range.deleteContents();

    const top = this.topLevelBlock(root, range.startContainer);
    if (!top) return insertAfterBlock(root.children[Math.max(0, range.startOffset - 1)] as HTMLElement | null);
    if (!this.canSplitBlock(top)) return insertAfterBlock(top);

    const tailRange = document.createRange();
    tailRange.selectNodeContents(top);
    tailRange.setStart(range.startContainer, range.startOffset);
    const tail = top.cloneNode(false) as HTMLElement;
    tail.appendChild(tailRange.extractContents());
    const headEmpty = this.isBlockEmpty(top);
    const tailEmpty = this.isBlockEmpty(tail);

    if (headEmpty && tailEmpty) {
      top.innerHTML = '<br>';
      top.before(...nodes);
      return { nodes, after: top };
    }
    if (headEmpty) {
      top.replaceWith(...nodes, tail);
      return { nodes, after: tail };
    }
    if (tailEmpty) return insertAfterBlock(top);
    top.after(...nodes, tail);
    return { nodes, after: tail };
  }

  private finishBlockInsertion(caretTarget: HTMLElement): void {
    this.placeCaretAtStart(caretTarget);
    if (this.headerFooterEdit()) return;
    this.captureSnapshot();
    this.scheduleHistoryPush();
    this.repaginatePreservingCaret();
    this.later(() => this.scrollSelectionIntoView(), 150);
  }

  private placeCaretAtStart(target: HTMLElement): void {
    const root = target.closest('.page-content, .hf-editor') as HTMLElement | null;
    if (!root) return;
    this.focusEditorWithoutScroll(root);
    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    this.saveSelection();
  }


  /** Tabela/célula alvo das ações: prefere o alvo do clique direito/toolbar, senão o cursor */
  private tableTarget(): { table: HTMLTableElement; cell: HTMLElement | null } | null {
    const menu = this.contextMenu();
    if (menu) return { table: menu.table, cell: menu.cell };
    const toolbar = this.tableToolbar();
    if (toolbar) return { table: toolbar.table, cell: toolbar.cell };
    const table = this.currentTable();
    if (!table) return null;
    return { table, cell: this.currentCell() };
  }

  /** Tabela ancestra do cursor */
  private currentTable(): HTMLTableElement | null {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const el = (sel.anchorNode as Node | null)?.parentElement ?? null;
    return el?.closest('table') as HTMLTableElement | null;
  }

  /** Célula (td/th) onde o cursor está */
  private currentCell(): HTMLElement | null {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const el = (sel.anchorNode as Node | null)?.parentElement ?? null;
    return el?.closest('td, th') as HTMLElement | null;
  }

  /** Registra a alteração no histórico e reposiciona as barras flutuantes */
  private commitTableChange(changed: boolean): void {
    if (!changed) return;
    this.captureSnapshot();
    this.scheduleHistoryPush();
    this.refreshFloatingToolbars();
  }

  private insertRowRelativeToCell(position: 'before' | 'after'): void {
    const target = this.tableTarget();
    const row = target?.cell?.closest('tr');
    if (!target || !row) return;
    tableDom.insertRow(target.table, row, position);
    this.commitTableChange(true);
  }

  private insertColumnRelativeToCell(offset: 0 | 1): void {
    const target = this.tableTarget();
    const index = target?.cell ? tableDom.cellIndex(target.cell) : -1;
    if (!target || index < 0) return;
    tableDom.insertColumn(target.table, index, offset);
    this.commitTableChange(true);
  }

  /** Adiciona uma linha ao final da tabela alvo */
  addRow(): void {
    const target = this.tableTarget();
    this.commitTableChange(!!target && tableDom.appendRow(target.table));
  }

  /** Remove a linha alvo (mantém ao menos 1 linha) */
  removeRow(): void {
    const target = this.tableTarget();
    const row = target?.cell?.closest('tr');
    this.commitTableChange(!!target && !!row && tableDom.removeRow(target.table, row));
  }

  /** Adiciona uma coluna ao final da tabela alvo */
  addColumn(): void {
    const target = this.tableTarget();
    if (!target) return;
    tableDom.appendColumn(target.table);
    this.commitTableChange(true);
  }

  /** Remove a coluna alvo (mantém ao menos 1 coluna) */
  removeColumn(): void {
    const target = this.tableTarget();
    const index = target?.cell ? tableDom.cellIndex(target.cell) : -1;
    this.commitTableChange(!!target && tableDom.removeColumn(target.table, index));
  }

  /** Coloca o cursor dentro de uma célula */
  private focusCell(cell: HTMLElement): void {
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(cell);
    range.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(range);
    cell.focus();
  }

  /** Move o foco para a próxima/anterior célula. Adiciona linha no final se necessário. */
  private moveFocus(startCell: HTMLElement, step: number): void {
    const table = startCell.closest('table');
    if (!table) return;
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    const currentRow = startCell.parentElement as HTMLElement;
    const currentRowIdx = rows.indexOf(currentRow);
    if (currentRowIdx < 0) {
      const first = rows[0]?.children[0] as HTMLElement | undefined;
      if (first) this.focusCell(first);
      return;
    }
    const currentColIdx = tableDom.cellIndex(startCell);
    const cols = tableDom.columnCount(table);

    let nextRowIdx = currentRowIdx;
    let nextColIdx = currentColIdx + step;

    if (nextColIdx >= cols) {
      nextColIdx = 0;
      nextRowIdx++;
    } else if (nextColIdx < 0) {
      nextColIdx = cols - 1;
      nextRowIdx--;
    }

    if (nextRowIdx < 0) nextRowIdx = 0;
    if (nextRowIdx >= rows.length) {
      this.addRow();
      const newRows = Array.from(table.querySelectorAll('tbody tr'));
      const lastRow = newRows[newRows.length - 1];
      const firstCell = lastRow.children[0] as HTMLElement;
      this.focusCell(firstCell);
      return;
    }

    const targetRow = rows[nextRowIdx];
    const targetCell = targetRow.children[nextColIdx] as HTMLElement;
    if (targetCell) this.focusCell(targetCell);
  }

  /** Abre o menu de contexto da tabela no local do clique direito */
  onTableContextMenu(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const table = target.closest('table') as HTMLTableElement | null;
    if (!table) {
      this.hideContextMenu();
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    // Posiciona o cursor na célula clicada apenas quando a seleção atual
    // não estiver dentro dela, preservando seleção de texto existente.
    const cell = target.closest('td, th') as HTMLElement | null;
    if (cell) {
      const sel = window.getSelection();
      const selectionInCell = !!(sel && sel.rangeCount > 0 && cell.contains(sel.anchorNode));
      if (!selectionInCell) this.focusCell(cell);
    }
    this.saveSelection();

    // Mantém o menu dentro da viewport (largura ~190px, altura ~4 itens * 37px)
    const menuWidth = 190;
    const menuHeight = 160;
    const x = Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth - 8));
    const y = Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight - 8));
    this.contextMenu.set({ x, y, table, cell });
  }

  /** Fecha o menu de contexto */
  hideContextMenu(): void {
    this.contextMenu.set(null);
  }

  hideTableToolbar(): void {
    this.tableToolbar.set(null);
  }

  hideColumnsToolbar(): void {
    this.columnsToolbar.set(null);
  }

  private showTableToolbar(table: HTMLTableElement, cell: HTMLElement): void {
    const rect = table.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.left, window.innerWidth - 360));
    const y = Math.max(8, rect.top - 44);
    this.tableToolbar.set({ x, y, table, cell });
  }

  private showColumnsToolbar(block: HTMLElement): void {
    const rect = block.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.left, window.innerWidth - 320));
    const y = Math.max(8, rect.top - 44);
    this.columnsToolbar.set({ x, y, block, index: this.columnsBlocks().indexOf(block) });
  }

  refreshFloatingToolbars(): void {
    const tableCtx = this.tableToolbar();
    if (tableCtx && document.contains(tableCtx.table)) {
      const cell = (tableCtx.cell && document.contains(tableCtx.cell))
        ? tableCtx.cell
        : (tableCtx.table.querySelector('td,th') as HTMLElement | null);
      if (cell) this.showTableToolbar(tableCtx.table, cell);
    } else if (tableCtx) {
      this.hideTableToolbar();
    }
    const colCtx = this.columnsToolbar();
    if (colCtx && document.contains(colCtx.block)) {
      this.showColumnsToolbar(colCtx.block);
    } else if (colCtx) {
      this.hideColumnsToolbar();
    }
  }

  addRowAbove(): void {
    this.insertRowRelativeToCell('before');
  }

  addRowBelow(): void {
    this.insertRowRelativeToCell('after');
  }

  removeTable(): void {
    const target = this.tableTarget();
    if (!target) return;
    this.pendingDeleteTable.set(this.allTables().indexOf(target.table));
  }

  private allTables(): HTMLTableElement[] {
    return this.getSelectableRoots().flatMap(root => Array.from(root.querySelectorAll<HTMLTableElement>('table')));
  }

  confirmDeleteTable(): void {
    const index = this.pendingDeleteTable();
    this.pendingDeleteTable.set(null);
    const table = index === null ? undefined : this.allTables()[index];
    if (!table) return;
    const next = table.nextElementSibling as HTMLElement | null;
    table.remove();
    this.hideTableToolbar();
    this.hideContextMenu();
    this.captureSnapshot();
    this.scheduleHistoryPush();
    if (next?.tagName === 'P') this.placeCaretInParagraph(next as HTMLParagraphElement);
  }

  cancelDeleteTable(): void {
    this.pendingDeleteTable.set(null);
    this.getActiveRoot()?.focus();
  }

  handleTableToolbarAction(action: TableAction): void {
    switch (action) {
      case 'row-above': this.addRowAbove(); break;
      case 'row-below': this.addRowBelow(); break;
      case 'col-left': this.addColumnLeft(); break;
      case 'col-right': this.addColumnRight(); break;
      case 'remove-row': this.removeRow(); this.refreshFloatingToolbars(); break;
      case 'remove-col': this.removeColumn(); this.refreshFloatingToolbars(); break;
      case 'remove-table': this.removeTable(); break;
    }
  }

  addColumnLeft(): void {
    this.insertColumnRelativeToCell(0);
  }

  addColumnRight(): void {
    this.insertColumnRelativeToCell(1);
  }

  handleColumnsToolbarAction(action: ColumnsAction): void {
    const ctx = this.columnsToolbar();
    if (!ctx) return;
    const block = ctx.block;
    switch (action) {
      case 'add-column': this.addColumnToBlock(block); break;
      case 'remove-column': this.removeColumnFromBlock(block); break;
      case 'remove-block': this.removeColumnsBlock(block); break;
    }
  }

  private columnsBlocks(): HTMLElement[] {
    return this.getEditorRoots().flatMap(root => Array.from(root.querySelectorAll<HTMLElement>('.columns-block')));
  }

  /** A paginação pode recriar o DOM; se o bloco guardado ficou obsoleto, ele é localizado pela posição no documento */
  private liveColumnsBlock(block: HTMLElement): HTMLElement | null {
    if (block.isConnected) return block;
    return this.columnsBlocks()[this.columnsToolbar()?.index ?? -1] ?? null;
  }

  addColumnToBlock(block: HTMLElement): void {
    const live = this.liveColumnsBlock(block);
    if (live) this.commitTableChange(columnsDom.addColumnToBlock(live));
  }

  removeColumnFromBlock(block: HTMLElement): void {
    const live = this.liveColumnsBlock(block);
    if (live) this.commitTableChange(columnsDom.removeColumnFromBlock(live));
  }

  removeColumnsBlock(block: HTMLElement): void {
    this.askConfirm('Remover colunas', 'Remover este bloco de colunas?', 'Remover', () => {
      const target = this.liveColumnsBlock(block);
      if (!target) return;
      const next = target.nextElementSibling as HTMLElement | null;
      target.remove();
      this.hideColumnsToolbar();
      this.captureSnapshot();
      this.scheduleHistoryPush();
      if (next?.tagName === 'P') this.placeCaretInParagraph(next as HTMLParagraphElement);
    }, true);
  }

  /** Recebe arquivo selecionado e insere como data URL */
  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) return;
      this.insertImageByUrl(src, file.name);
      input.value = '';
    };
    reader.readAsDataURL(file);
  }

  /** Insere uma quebra de página: o texto após o cursor passa para a próxima página */
  insertPageBreak(): void {
    const inserted = this.insertBlockAtCaret(PAGE_BREAK_HTML);
    if (!inserted) return;
    this.finishBlockInsertion(inserted.after);
  }

  /** Backspace/Delete ao lado de uma quebra de página remove a quebra */
  private removePageBreakNextToCaret(key: string): boolean {
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return false;
    const range = sel.getRangeAt(0);
    const roots = this.getEditorRoots();
    const root = roots.find(r => r.contains(range.startContainer));
    const top = root ? this.topLevelBlock(root, range.startContainer) : null;
    if (!root || !top) return false;

    const edge = document.createRange();
    edge.selectNodeContents(top);
    let marker: Element | null;
    if (key === 'Backspace') {
      edge.setEnd(range.startContainer, range.startOffset);
      const previousRoot = roots[roots.indexOf(root) - 1];
      marker = top.previousElementSibling ?? (top === root.firstElementChild ? previousRoot?.lastElementChild ?? null : null);
    } else {
      edge.setStart(range.startContainer, range.startOffset);
      marker = top.nextElementSibling;
    }
    if (edge.toString().length > 0 || !marker?.matches('[data-page-break="true"]')) return false;

    marker.remove();
    this.captureSnapshot();
    this.scheduleHistoryPush();
    this.repaginatePreservingCaret();
    return true;
  }

  /** Insere imagem/assinatura no ponto do cursor */
  insertImageByUrl(src: string, alt = 'Imagem'): void {
    const safeSrc = escapeHtml(src);
    const safeAlt = escapeHtml(alt);
    const id = createId('img');
    const html = buildImageWidgetHtml(id, safeSrc, safeAlt);
    this.insertHtmlAtCursor(html);

    // Seleciona a imagem recém-inserida para facilitar redimensionar/remover
    this.later(() => {
      const root = this.getActiveRoot();
      const widget = root?.querySelector(`[data-image-id="${id}"]`) as HTMLElement | null;
      if (widget) this.selectImageWidget(widget);
    });
  }

  onSurfaceMouseDown(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const handle = target.closest('.image-resize-handle') as HTMLElement | null;
    if (!handle) return;

    event.preventDefault();
    event.stopPropagation();

    const widget = handle.closest('.image-widget') as HTMLElement | null;
    const frame = widget?.querySelector('.image-frame') as HTMLElement | null;
    if (!widget || !frame) return;

    this.selectImageWidget(widget);
    this.imageResizeState = {
      widget,
      frame,
      startX: event.clientX,
      startWidth: frame.getBoundingClientRect().width
    };

    document.addEventListener('mousemove', this.onImageResizeMove, true);
    document.addEventListener('mouseup', this.onImageResizeEnd, true);
  }

  private readonly onImageResizeMove = (event: MouseEvent): void => {
    const state = this.imageResizeState;
    if (!state) return;
    const delta = event.clientX - state.startX;
    const parentWidth = state.widget.getBoundingClientRect().width || 1;
    const newWidth = Math.max(80, Math.min(parentWidth, state.startWidth + delta));
    state.frame.style.width = `${Math.round(newWidth)}px`;
  };

  private readonly onImageResizeEnd = (): void => {
    if (!this.imageResizeState) return;
    document.removeEventListener('mousemove', this.onImageResizeMove, true);
    document.removeEventListener('mouseup', this.onImageResizeEnd, true);
    this.imageResizeState = null;
    this.captureSnapshot();
    this.scheduleHistoryPush();
    this.repaginatePreservingCaret();
  };

  private readonly onDocumentMouseDown = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;

    // Evita que clique fora dos editores em áreas "mortas" destrua a seleção
    // antes de ações da toolbar que dependem dela.
    const inEditor = !!target?.closest('.page-content');
    const inToolbar = !!target?.closest('app-document-toolbar, .floating-toolbar, .context-menu, .modal-card, .sidebar');
    if (!inEditor && !inToolbar) {
      // não força foco aqui; apenas não interfere. O conteúdo já é salvo em mouseup/keyup.
    }
  };

  private get editorSurface(): ElementRef<HTMLDivElement> | undefined {
    const first = this.editorSurfaces?.first;
    return first;
  }

  private getEditorRoots(): HTMLElement[] {
    return (this.editorSurfaces?.toArray() ?? []).map(r => r.nativeElement);
  }

  /** Páginas do documento e, durante a edição, o editor de cabeçalho/rodapé */
  private getSelectableRoots(): HTMLElement[] {
    const headerFooter = this.headerFooterEdit() ? this.headerFooterEditor() : null;
    return headerFooter ? [...this.getEditorRoots(), headerFooter] : this.getEditorRoots();
  }

  private getActiveRoot(): HTMLElement | null {
    const headerFooter = this.headerFooterEdit() ? this.headerFooterEditor() : null;
    if (headerFooter) return headerFooter;
    const roots = this.getEditorRoots();
    if (roots.length === 0) return null;
    const sel = window.getSelection();
    const node = sel?.anchorNode ?? null;
    const el = node instanceof HTMLElement ? node : node?.parentElement ?? null;
    const containing = el?.closest('.page-content') as HTMLElement | null;
    if (containing && roots.includes(containing)) {
      this.activePageIndex = roots.indexOf(containing);
      return containing;
    }
    return roots[Math.min(this.activePageIndex, roots.length - 1)] ?? roots[0];
  }

  private getDocumentHtmlFromDom(): string {
    const html = this.getEditorRoots().map(r => r.innerHTML.replace(/ class="image-widget selected"/g, ' class="image-widget"')).join('');
    return mergeContinuedWidgets(html);
  }

  private selectImageWidget(widget: HTMLElement): void {
    this.clearImageSelection();
    widget.classList.add('selected');
    this.selectedImageWidget.set(widget);
  }

  private clearImageSelection(): void {
    const current = this.selectedImageWidget();
    if (current) current.classList.remove('selected');
    this.selectedImageWidget.set(null);
  }

  private handleImageAction(action: string, widget: HTMLElement): void {
    switch (action) {
      case 'align-left':
        widget.style.textAlign = 'left';
        widget.setAttribute('data-align', 'left');
        break;
      case 'align-center':
        widget.style.textAlign = 'center';
        widget.setAttribute('data-align', 'center');
        break;
      case 'align-right':
        widget.style.textAlign = 'right';
        widget.setAttribute('data-align', 'right');
        break;
      case 'line-before':
        this.insertParagraphAroundImage(widget, 'before');
        return;
      case 'line-after':
        this.insertParagraphAroundImage(widget, 'after');
        return;
      case 'delete':
        this.requestDeleteImage(widget);
        return;
      default:
        return;
    }
    this.captureSnapshot();
    this.scheduleHistoryPush();
  }

  private insertParagraphAroundImage(widget: HTMLElement, position: 'before' | 'after'): void {
    const p = document.createElement('p');
    p.innerHTML = '<br>';
    if (position === 'before') {
      widget.parentNode?.insertBefore(p, widget);
    } else {
      widget.parentNode?.insertBefore(p, widget.nextSibling);
    }
    this.clearImageSelection();
    this.captureSnapshot();
    this.scheduleHistoryPush();
    this.placeCaretInParagraph(p);
  }

  private placeCaretInParagraph(p: HTMLParagraphElement): void {
    const root = this.getActiveRoot();
    if (!root) return;
    this.focusEditorWithoutScroll(root);
    const range = document.createRange();
    range.selectNodeContents(p);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    this.saveSelection();
  }

  private requestDeleteImage(widget: HTMLElement): void {
    this.pendingDeleteImage.set(this.allImageWidgets().indexOf(widget));
  }

  confirmDeleteImage(): void {
    const index = this.pendingDeleteImage();
    this.pendingDeleteImage.set(null);
    const widget = index === null ? undefined : this.allImageWidgets()[index];
    if (widget) this.deleteImageWidget(widget);
  }

  private allImageWidgets(): HTMLElement[] {
    return this.getEditorRoots().flatMap(root => Array.from(root.querySelectorAll<HTMLElement>('.image-widget')));
  }

  cancelDeleteImage(): void {
    this.pendingDeleteImage.set(null);
    this.getActiveRoot()?.focus();
  }

  private deleteSelectedImage(): void {
    const widget = this.selectedImageWidget();
    if (widget) this.requestDeleteImage(widget);
  }

  private deleteImageWidget(widget: HTMLElement): void {
    const nextFocusTarget = (widget.nextElementSibling as HTMLElement | null) || (widget.previousElementSibling as HTMLElement | null);
    widget.remove();
    this.selectedImageWidget.set(null);
    this.captureSnapshot();
    this.scheduleHistoryPush();
    if (nextFocusTarget && nextFocusTarget.tagName === 'P') {
      this.placeCaretInParagraph(nextFocusTarget as HTMLParagraphElement);
    } else {
      this.getActiveRoot()?.focus();
    }
  }

  setMode(mode: 'edit' | 'preview' | 'json'): void {
    this.captureSnapshot();
    this.viewMode.set(mode);
    if (mode === 'preview') this.repaginatePreservingCaret();
  }

  printDocument(): void {
    this.setMode('preview');
    this.later(() => window.print(), 100);
  }

  /** Salva como PDF pelo diálogo de impressão do navegador, sugerindo o título como nome do arquivo */
  savePdf(): void {
    setTitleWhilePrinting(this.docTitle());
    this.printDocument();
  }

  exportJson(): void {
    this.captureSnapshot();
    downloadJson(this.documentJson(), `documento-${new Date().toISOString().slice(0, 10)}.json`);
  }

  onJsonFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      this.importJsonText(text);
      input.value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  private importJsonText(text: string): void {
    this.pecaModelo.set(null);
    const result = parseDocumentJson(text);
    if (!result.ok) {
      this.showAlert(result.error);
      return;
    }
    const { html, headerHtml, footerHtml } = result.document;
    this.loadDocument(html, headerHtml, footerHtml);
  }

  /** Troca o conteúdo do documento já sanitizado, sem passar pelo formato JSON de importação */
  private loadDocument(html: string, headerHtml: string, footerHtml: string): void {
    this.headerFooterEdit.set(null);
    this.headerHtml.set(headerHtml);
    this.footerHtml.set(footerHtml);
    this.rawHtml.set(html);
    this.pages.set(splitHtmlIntoPages(html).map((h, i) => ({ index: i, html: h })));
    this.later(() => {
      this.applyPagesToDom(this.pages().map(p => p.html));
      this.savedRange = null;
      this.captureSnapshot();
      this.pushHistory(this.rawHtml(), true);
      this.getActiveRoot()?.focus();
    }, 0);
  }

  private insertHtmlAtCursor(html: string): void {
    const root = this.getActiveRoot();
    if (!root) return;
    this.focusEditorWithoutScroll(root);
    this.restoreSelection();
    insertRichTextHtml(html);
    this.scrollSelectionIntoView();
    this.captureSnapshot();
    this.scheduleHistoryPush();
    this.repaginatePreservingCaret();
  }

  private focusEditorWithoutScroll(root: HTMLElement): void {
    try {
      root.focus({ preventScroll: true });
    } catch {
      root.focus();
    }
  }

  private scrollSelectionIntoView(): void {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const node = range.startContainer;
    const el = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private restoreSelection(): void {
    if (!this.savedRange || !this.savedRange.commonAncestorContainer.isConnected) return;
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(this.savedRange);
    }
  }

  private renderInitialContent(): void {
    const html = '<p><br></p>';
    this.rawHtml.set(html);
    this.pages.set([{ index: 0, html }]);
  }

  onSurfaceBlur(event: FocusEvent): void {
    if (this.pecaRequest()) return;
    const next = event.relatedTarget;
    if (next instanceof Element && next.closest('app-document-toolbar, app-document-status, .toolbar, .sidebar, .page-content')) return;
    this.schedulePagination();
  }

  private schedulePagination(): void {
    if (this.isPaginating) return;
    if (this.paginationTimer) clearTimeout(this.paginationTimer);
    this.paginationTimer = setTimeout(() => {
      this.paginationTimer = null;
      const active = document.activeElement;
      if (this.viewMode() === 'edit' && active && this.getEditorRoots().some(root => root.contains(active))) return;
      this.repaginatePreservingCaret();
    }, 120);
  }

  private repaginatePreservingCaret(domRetries = 0): void {
    if (this.isPaginating) return;
    const roots = this.getEditorRoots();
    if (roots.length === 0) {
      // DOM ainda não renderizado: tenta de novo, com limite para nunca virar laço infinito
      if (domRetries >= MAX_DOM_RETRIES) return;
      this.later(() => this.repaginatePreservingCaret(domRetries + 1), DOM_RETRY_DELAY_MS);
      return;
    }

    this.isPaginating = true;
    try {
      const caret = this.captureCaretMarker();
      const fullHtml = this.getDocumentHtmlFromDom();
      const pageHtmls = splitHtmlIntoPages(fullHtml);

      const same = pageHtmls.length === this.pages().length && pageHtmls.every((h, i) => (this.pages()[i]?.html ?? '') === h);
      if (!same) {
        this.pages.set(pageHtmls.map((html, index) => ({ index, html })));
        // wait for DOM to reflect new page count
        this.later(() => {
          try {
            this.applyPagesToDom(pageHtmls);
            this.restoreCaretMarker(caret);
                  this.captureSnapshot();
          } finally {
            this.isPaginating = false;
          }
        }, 0);
        return;
      }

      // No structural page change, but DOM may need no-op; just restore caret if marker was inserted
      this.restoreCaretMarker(caret);
      this.isPaginating = false;
    } catch {
      this.isPaginating = false;
    }
  }

  private applyPagesToDom(pageHtmls: string[]): void {
    const roots = this.getEditorRoots();
    for (let i = 0; i < roots.length; i++) {
      roots[i].innerHTML = pageHtmls[i] ?? '<p><br></p>';
    }
  }

  private captureCaretMarker(): { startId: string; endId: string; collapsed: boolean } | null {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    const roots = this.getEditorRoots();
    const rootIndex = roots.findIndex(r => r.contains(range.startContainer) && r.contains(range.endContainer));
    if (rootIndex < 0) return null;

    const startId = createId('caret_s');
    const endId = createId('caret_e');
    const collapsed = range.collapsed;

    const makeMarker = (id: string): HTMLSpanElement => {
      const marker = document.createElement('span');
      marker.setAttribute('data-caret-marker', id);
      marker.style.display = 'none';
      marker.textContent = '\u200B';
      return marker;
    };

    if (collapsed) {
      const marker = makeMarker(startId);
      const r = range.cloneRange();
      r.collapse(true);
      r.insertNode(marker);
      return { startId, endId: startId, collapsed: true };
    }

    // Para seleção não colapsada, insere marcador no fim primeiro para não deslocar o início.
    const endMarker = makeMarker(endId);
    const rEnd = range.cloneRange();
    rEnd.collapse(false);
    rEnd.insertNode(endMarker);

    const startMarker = makeMarker(startId);
    const rStart = range.cloneRange();
    rStart.collapse(true);
    rStart.insertNode(startMarker);

    return { startId, endId, collapsed: false };
  }

  private restoreCaretMarker(caret: { startId: string; endId: string; collapsed: boolean } | null): void {
    if (!caret) return;
    const roots = this.getEditorRoots();
    let startMarker: HTMLElement | null = null;
    let endMarker: HTMLElement | null = null;
    let rootForCaret: HTMLElement | null = null;

    for (const root of roots) {
      const s = root.querySelector(`[data-caret-marker="${caret.startId}"]`) as HTMLElement | null;
      const e = caret.collapsed ? s : (root.querySelector(`[data-caret-marker="${caret.endId}"]`) as HTMLElement | null);
      if (s) {
        startMarker = s;
        endMarker = e;
        rootForCaret = root;
        break;
      }
    }

    if (!startMarker || !rootForCaret) return;

    const range = document.createRange();
    range.setStartAfter(startMarker);
    if (!caret.collapsed && endMarker && endMarker !== startMarker) {
      range.setEndBefore(endMarker);
    } else {
      range.collapse(true);
    }

    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);

    startMarker.remove();
    if (endMarker && endMarker !== startMarker) endMarker.remove();

    this.activePageIndex = roots.indexOf(rootForCaret);
    this.saveSelection();
  }

  private captureSnapshot(): void {
    const roots = this.getEditorRoots();
    if (roots.length === 0) return;

    roots.forEach(root => {
      // Sincroniza o atributo value de inputs/textareas para o HTML snapshot
      root.querySelectorAll<HTMLInputElement>('input').forEach(inp => {
        inp.setAttribute('value', inp.value);
      });
      root.querySelectorAll<HTMLTextAreaElement>('textarea').forEach(ta => {
        ta.textContent = ta.value;
      });

      // Remove o menu de contexto do snapshot/JSON, se por acaso for capturado
      root.querySelectorAll('.context-menu, .context-menu-backdrop').forEach(el => el.remove());
      // A selecao visual pertence ao DOM ativo; nao a remova durante o snapshot.
      // A limpeza é feita na extração do HTML (getDocumentHtmlFromDom).
    });

    const fields: ExtractedField[] = [];
    roots.forEach(root => {
      root.querySelectorAll<HTMLElement>('[data-field-id]').forEach(el => {
        const id = el.getAttribute('data-field-id') || '';
        const label = el.getAttribute('data-label') || 'Campo';
        const type = (el.getAttribute('data-type') as ExtractedField['type']) || 'inline-input';
        const enabled = type === 'inline-input' || type.startsWith('ppe-') ? true : el.getAttribute('data-enabled') === 'true';
        const inputEl = el.querySelector('input, textarea') as HTMLInputElement | HTMLTextAreaElement | null;
        const previous = fields[fields.length - 1];
        if (el.getAttribute('data-continued') === 'true' && previous?.id === id) {
          previous.value = `${previous.value}\n${inputEl?.value ?? ''}`;
          return;
        }
        fields.push({
          id,
          label,
          type,
          enabled,
          value: enabled ? (inputEl?.value ?? '') : ''
        });
      });
    });

    this.extractedFields.set(fields);
    this.rawHtml.set(this.getDocumentHtmlFromDom());
    this.scheduleWordCount();
  }

  private isUndoRedo(event: KeyboardEvent): boolean {
    const key = event.key.toLowerCase();
    const ctrlOrMeta = event.ctrlKey || event.metaKey;
    return ctrlOrMeta && !event.altKey && (key === 'z' || key === 'y');
  }

  private scheduleHistoryPush(): void {
    if (this.isApplyingHistory) return;
    if (this.historyDebounce) clearTimeout(this.historyDebounce);
    this.historyDebounce = setTimeout(() => {
      this.historyDebounce = null;
      this.pushHistory(this.rawHtml());
    }, 350);
  }

  private pushHistory(html: string, force = false): void {
    if (this.isApplyingHistory) return;
    this.history.push(html, force);
  }

  private applyHistoryStep(step: -1 | 1): void {
    const html = this.history.move(step);
    if (html === null) return;

    this.isApplyingHistory = true;
    this.rawHtml.set(html);
    this.pages.set(splitHtmlIntoPages(html).map((h, i) => ({ index: i, html: h })));
    this.later(() => {
      this.applyPagesToDom(this.pages().map(p => p.html));
      this.savedRange = null;
      this.captureSnapshot();
      this.isApplyingHistory = false;
      this.getActiveRoot()?.focus();
    }, 0);
  }
}
