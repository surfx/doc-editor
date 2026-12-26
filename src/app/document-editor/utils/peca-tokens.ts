import { createId, escapeHtml } from './html-utils';
import { buildOpenFieldHtml, buildOptionalHtml } from './widget-html';
import { descricaoDoCampo } from './peca-catalog';
import { PecaAnalysis, PecaInsertion, PecaItens, PecaParam, PecaTokenKind, PecaValues } from '../models/peca.model';

/** Áreas com etiqueta de início e de fim */
const REGION_KINDS: PecaTokenKind[] = ['SECAMPO', 'REPETICAO'];
const CHIP_SELECTOR = '.ppe-token';
/** Widgets existentes do editor (input e opcional); os criados pelo gerador de peças trazem data-ppe-* */
const WIDGET_SELECTOR = '.inline-input-widget, .optional-widget';
const PPE_WIDGET_SELECTOR = '[data-ppe-kind]:not(.ppe-token)';

interface ParsedToken { kind: PecaTokenKind; closing: boolean; args: string[]; region: string; }

/** Forma textual da marcação no padrão do backend do PPE; também serve de chave do valor informado */
export function buildToken(kind: PecaTokenKind, ...args: string[]): string {
  return `{{${[kind, ...args].join(':')}}}`;
}

export function buildCloseToken(kind: PecaTokenKind): string {
  return `{{FIM_${kind}}}`;
}

/** Campos cujo valor é HTML (como o RELATO_HISTORICO, que o backend insere no texto da peça sem escapar) */
const CAMPOS_HTML = new Set(['RELATO_HISTORICO']);

const FRIENDLY_LABELS: Partial<Record<PecaTokenKind, string>> = {
  ABERTO: 'Campo aberto',
  ABERTO_PARAGRAFO: 'Campo aberto (parágrafo)',
  OPCIONAL: 'Área opcional',
  OPCIONAL_DESMARCADA: 'Área opcional (desmarcada)'
};

/** Nome legível para o usuário; os nomes gerados automaticamente ficam só nos argumentos da marcação */
function friendlyLabel(insertion: PecaInsertion): string {
  const { kind, args } = insertion;
  if (kind === 'SELECAO') return args[0] === 'usuarios_uf' ? 'Usuário' : 'Delegacia';
  return FRIENDLY_LABELS[kind] ?? args[0];
}

/** Campo do sistema sem valor aparece como [Descrição do campo] para o usuário saber o que ali será preenchido */
function placeholderFor(parsed: ParsedToken): string {
  if (parsed.kind !== 'CAMPO') return '';
  return `[${descricaoDoCampo(parsed.args[0]) ?? parsed.args[0]}]`;
}

function chipParts(insertion: PecaInsertion, role: 'field' | 'open' | 'close'): { tag: string; name: string } {
  const { kind, args } = insertion;
  if (kind === 'CAMPO') return { tag: 'Campo', name: descricaoDoCampo(args[0]) ?? args[0] };
  const tag = kind === 'REPETICAO' ? 'Repetir' : 'Se preenchido';
  const name = kind === 'REPETICAO' ? args[0] : '';
  return { tag: role === 'close' ? `Fim · ${tag}` : tag, name };
}

function ppeAttrs(insertion: PecaInsertion): string {
  return `data-ppe-kind="${insertion.kind}" data-ppe-args="${escapeHtml(JSON.stringify(insertion.args))}"`;
}

function buildChip(insertion: PecaInsertion, role: 'field' | 'open' | 'close', id: string): string {
  const { tag, name } = chipParts(insertion, role);
  const label = escapeHtml(name ? `${tag}: ${name}` : tag);
  const idAttrs = role === 'close'
    ? `data-ppe-region="${id}"`
    : `data-field-id="${id}" data-type="ppe-${role === 'open' ? 'region' : 'field'}"` + (role === 'open' ? ` data-ppe-region="${id}"` : '');
  const nameHtml = name ? `<span class="ppe-name">${escapeHtml(name)}</span>` : '';
  return `<span class="ppe-token ppe-${role} ppe-k-${insertion.kind.toLowerCase()}" contenteditable="false" ${ppeAttrs(insertion)} `
    + `data-ppe-role="${role}" data-label="${label}" ${idAttrs}><span class="ppe-tag">${escapeHtml(tag)}</span>${nameHtml}</span>`;
}

function plainText(html: string): string {
  const withBreaks = html.replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?>/gi, '\n');
  return (parseDom(withBreaks).textContent ?? '').trim();
}

/**
 * HTML da inserção, seguindo os widgets que o editor já tem: campos abertos viram input/textarea, áreas opcionais viram
 * optional-widget (a seleção atual vira o texto inicial) e campo do sistema/condicional/repetição viram etiquetas.
 * Os metadados ficam em atributos (data-field-id, data-label, data-type e data-ppe-*), sem texto a interpretar.
 */
export function buildInsertionHtml(insertion: PecaInsertion, inner = ''): string {
  const { kind, args } = insertion;
  switch (kind) {
    case 'ABERTO':
    case 'ABERTO_PARAGRAFO':
      return buildOpenFieldHtml(createId('fld'), friendlyLabel(insertion), Number(args[1]) || 0, kind === 'ABERTO_PARAGRAFO', ppeAttrs(insertion));
    case 'SELECAO':
      return buildOpenFieldHtml(createId('fld'), friendlyLabel(insertion), 0, false, ppeAttrs(insertion));
    case 'OPCIONAL':
    case 'OPCIONAL_DESMARCADA':
      return buildOptionalHtml('block', createId('opt'), friendlyLabel(insertion), {
        enabled: kind === 'OPCIONAL', text: plainText(inner), attrs: ppeAttrs(insertion)
      });
    case 'CAMPO':
      return `${buildChip(insertion, 'field', createId('ppe'))}&nbsp;`;
    default: {
      const region = createId('ppe');
      return `${buildChip(insertion, 'open', region)}${inner || '&nbsp;'}${buildChip(insertion, 'close', region)}&nbsp;`;
    }
  }
}

function tokenParam(parsed: ParsedToken): PecaParam {
  const key = buildToken(parsed.kind, ...parsed.args);
  const [first = '', second = ''] = parsed.args;
  const base = { key, kind: parsed.kind, defaultValue: '', source: first };
  switch (parsed.kind) {
    case 'CAMPO':
      return { ...base, label: first, hint: 'Campo do sistema', control: 'text' };
    case 'SECAMPO':
      return { ...base, label: first, hint: 'Exibir área (campo preenchido)', control: 'check', defaultValue: 'true' };
    default:
      return { ...base, label: second, hint: `Repetições da lista "${first}"`, control: 'count', defaultValue: '1' };
  }
}

function parseDom(html: string): HTMLElement {
  return new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;
}

function chipsIn(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(CHIP_SELECTOR));
}

function elementToken(element: HTMLElement): ParsedToken | null {
  const kind = element.getAttribute('data-ppe-kind') as PecaTokenKind | null;
  if (!kind) return null;
  try {
    const args = JSON.parse(element.getAttribute('data-ppe-args') ?? '[]');
    if (!Array.isArray(args) || !args.every(item => typeof item === 'string')) return null;
    return {
      kind, closing: element.getAttribute('data-ppe-role') === 'close', args, region: element.getAttribute('data-ppe-region') ?? ''
    };
  } catch {
    return null;
  }
}

interface RegionPair { open: HTMLElement; close: HTMLElement; kind: PecaTokenKind; }

/** Pareia abertura e fechamento pelo id da região; o aninhamento não importa e etiquetas órfãs viram erro */
function pairRegions(chips: HTMLElement[], errors: string[]): RegionPair[] {
  const opens = new Map<string, HTMLElement>();
  const closes = new Map<string, HTMLElement>();
  for (const chip of chips) {
    const parsed = elementToken(chip);
    if (!parsed || !REGION_KINDS.includes(parsed.kind)) continue;
    (parsed.closing ? closes : opens).set(parsed.region, chip);
  }
  const pairs: RegionPair[] = [];
  for (const [region, open] of opens) {
    const close = closes.get(region);
    const parsed = elementToken(open);
    if (close && parsed) pairs.push({ open, close, kind: parsed.kind });
    else errors.push(`A área "${open.getAttribute('data-label')}" perdeu a etiqueta de fim; apague a etiqueta de início ou insira a área novamente.`);
  }
  for (const [region, close] of closes) {
    if (!opens.has(region)) errors.push(`A etiqueta "${close.getAttribute('data-label')}" perdeu a etiqueta de início; apague-a ou insira a área novamente.`);
  }
  return pairs.sort((a, b) => depthOf(b.open) - depthOf(a.open));
}

function depthOf(node: Node): number {
  let depth = 0;
  for (let current = node.parentNode; current; current = current.parentNode) depth++;
  return depth;
}

/** Lista o que precisa ser informado ao gerar a peça (campos abertos e opcionais já trazem o valor no documento) */
export function analyzeTemplate(html: string): PecaAnalysis {
  const body = parseDom(html);
  const errors: string[] = [];
  const chips = chipsIn(body);
  pairRegions(chips, errors);
  const params = new Map<string, PecaParam>();
  for (const chip of chips) {
    const parsed = elementToken(chip);
    if (!parsed || parsed.closing) continue;
    const param = tokenParam(parsed);
    if (!params.has(param.key)) params.set(param.key, param);
  }
  return { params: [...params.values()], errors };
}

function textWithBreaks(value: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  value.split(/\r?\n/).forEach((line, index) => {
    if (index > 0) fragment.append(document.createElement('br'));
    fragment.append(document.createTextNode(line));
  });
  return fragment;
}

function paragraphs(value: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  // cada Enter do campo vira uma linha, inclusive as vazias, como na caixa de texto
  value.replace(/(\r?\n)+$/, '').split(/\r?\n/).forEach(line => {
    const paragraph = document.createElement('p');
    if (line.length) paragraph.textContent = line;
    else paragraph.append(document.createElement('br'));
    fragment.append(paragraph);
  });
  return fragment;
}

/** Remove o espaço inserido pelo editor depois da marcação para o cursor poder continuar a digitação */
function dropSpacerAfter(element: HTMLElement): void {
  const next = element.nextSibling;
  if (next?.nodeType === Node.TEXT_NODE && next.textContent?.startsWith('\u00a0')) next.textContent = next.textContent.slice(1);
}

/** Widgets em bloco são seguidos de um parágrafo vazio para o cursor poder continuar a digitação */
function dropSpacerParagraphAfter(element: HTMLElement): void {
  const next = element.nextElementSibling;
  if (next?.tagName === 'P' && next.innerHTML === '<br>') next.remove();
}

function dropSpacer(element: HTMLElement): void {
  if (element.classList.contains('is-block')) {
    dropSpacerParagraphAfter(element);
    return;
  }
  dropSpacerAfter(element);
}

function widgetValue(widget: HTMLElement): string {
  const field = widget.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
  return field?.value ?? field?.textContent ?? '';
}

function resolveWidget(widget: HTMLElement): void {
  const isOptional = widget.classList.contains('optional-widget');
  const isBlock = widget.classList.contains('is-block');
  const value = widgetValue(widget);
  dropSpacer(widget);
  if (isOptional && widget.getAttribute('data-enabled') !== 'true') {
    widget.remove();
    return;
  }
  widget.replaceWith(isBlock ? paragraphs(value) : textWithBreaks(value));
}

/** Texto do valor; campos HTML entram como marcação, os demais como texto com quebras de linha */
function valueFragment(parsed: ParsedToken | null, value: string): DocumentFragment {
  if (!parsed || !CAMPOS_HTML.has(parsed.args[0] ?? '') || !value) return textWithBreaks(value);
  const fragment = document.createDocumentFragment();
  fragment.append(...Array.from(parseDom(value).childNodes));
  return fragment;
}

/** Preenche os campos do sistema de uma repetição com os valores do item; os demais seguem para a resolução geral */
function fillItemFields(content: ParentNode, itemValues: PecaValues): void {
  content.querySelectorAll<HTMLElement>(CHIP_SELECTOR).forEach(chip => {
    const parsed = elementToken(chip);
    if (parsed?.kind !== 'CAMPO' || parsed.closing) return;
    const value = itemValues[buildToken(parsed.kind, ...parsed.args)] ?? itemValues[parsed.args[0]];
    if (value !== undefined) chip.replaceWith(valueFragment(parsed, value));
  });
}

function repeatRegion(range: Range, times: number, items: PecaValues[] = []): void {
  const content = range.extractContents();
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < times; i++) {
    const copy = content.cloneNode(true) as DocumentFragment;
    if (items[i]) fillItemFields(copy, items[i]);
    fragment.append(copy);
  }
  range.insertNode(fragment);
}

function applyRegion({ open, close, kind }: RegionPair, values: PecaValues, itens: PecaItens): void {
  const parsed = elementToken(open);
  const value = parsed ? values[buildToken(parsed.kind, ...parsed.args)] : undefined;
  const range = document.createRange();
  range.setStartAfter(open);
  range.setEndBefore(close);
  if (kind === 'REPETICAO') {
    const key = parsed ? buildToken(parsed.kind, ...parsed.args) : '';
    repeatRegion(range, Math.max(0, Math.min(50, Math.floor(Number(value ?? 1)) || 0)), itens[key]);
  } else if (value === 'false') {
    range.deleteContents();
  }
  open.remove();
  close.remove();
}

/** Aplica ao modelo o conteúdo dos widgets e os valores informados (`itens`: valores de cada item das repetições); devolve o HTML da peça, sem etiquetas nem widgets */
export function resolveTemplate(html: string, values: PecaValues, itens: PecaItens = {}): string {
  const body = parseDom(html);
  body.querySelectorAll<HTMLElement>(WIDGET_SELECTOR).forEach(resolveWidget);
  chipsIn(body).forEach(dropSpacerAfter);
  pairRegions(chipsIn(body), []).forEach(pair => applyRegion(pair, values, itens));
  chipsIn(body).forEach(chip => {
    const parsed = elementToken(chip);
    const value = parsed ? (values[buildToken(parsed.kind, ...parsed.args)] ?? '') : '';
    chip.replaceWith(value ? valueFragment(parsed, value) : textWithBreaks(parsed ? placeholderFor(parsed) : ''));
  });
  return body.innerHTML;
}

/** Converte para o texto de marcações do backend do PPE ({{CAMPO:id}}, {{OPCIONAL:x}}...{{FIM_OPCIONAL}}) */
export function toPpeTemplate(html: string): string {
  const body = parseDom(html);
  body.querySelectorAll<HTMLElement>(PPE_WIDGET_SELECTOR).forEach(element => {
    const parsed = elementToken(element);
    if (!parsed) return;
    dropSpacer(element);
    const text = [buildToken(parsed.kind, ...parsed.args)];
    if (element.classList.contains('optional-widget')) text.push(widgetValue(element), buildCloseToken(parsed.kind));
    element.replaceWith(document.createTextNode(text.join('')));
  });
  chipsIn(body).forEach(chip => {
    const parsed = elementToken(chip);
    dropSpacerAfter(chip);
    chip.replaceWith(document.createTextNode(!parsed ? '' : parsed.closing ? buildCloseToken(parsed.kind) : buildToken(parsed.kind, ...parsed.args)));
  });
  return body.innerHTML;
}
