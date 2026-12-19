import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

const LETTER = 'fill="currentColor" stroke="none" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif"';

function columnsIcon(count: number): string {
  const width = 18 / count;
  const dividers = Array.from({ length: count - 1 }, (_, i) => `M${3 + width * (i + 1)} 4v16`).join('');
  const lines = Array.from({ length: count }, (_, i) => {
    const x = 3 + width * i + 2;
    const end = x + width - 4;
    return `M${x} 9h${end - x}M${x} 12.5h${end - x}M${x} 16h${end - x}`;
  }).join('');
  return `<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="${dividers}"/><path d="${lines}"/>`;
}

function tableBadge(badge: string, grid: string): string {
  return `${grid}<circle cx="17.5" cy="17.5" r="5" fill="#fff" stroke="none"/><path d="${badge}"/>`;
}

const GRID = '<rect x="3" y="4" width="16" height="14" rx="1.5"/><path d="M3 9h16M3 13.5h16M8.5 4v14M13.5 4v14"/>';

const ICONS: Record<string, string> = {
  new: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M12.5 12v6M9.5 15h6"/>',
  sample: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 16h7M9 19h4"/>',
  open: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H7l-4 8z"/><path d="M3 18 7 10h15l-3.5 8a1 1 0 0 1-1 .6H4a1 1 0 0 1-1-.6z"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',
  pdf: `<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><text x="12" y="17" font-size="6" font-weight="700" ${LETTER}>PDF</text>`,
  print: '<path d="M7 9V3h10v6"/><rect x="3.5" y="9" width="17" height="8" rx="1.5"/><path d="M7 14h10v7H7z"/>',
  json: `<text x="12" y="17" font-size="14" font-weight="600" ${LETTER}>{ }</text>`,
  undo: '<path d="M9 5 4 10l5 5"/><path d="M4 10h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 5 5 5-5 5"/><path d="M20 10H10a6 6 0 0 0 0 12h3"/>',
  bold: `<text x="12" y="18" font-size="18" font-weight="800" ${LETTER}>B</text>`,
  italic:
    '<text x="12" y="18" font-size="18" font-style="italic" font-family="Georgia, serif" fill="currentColor" stroke="none" ' +
    'text-anchor="middle">I</text>',
  underline: `<text x="12" y="16" font-size="16" font-weight="500" ${LETTER}>U</text><path d="M6 20.5h12"/>`,
  strike: `<text x="12" y="16" font-size="12" font-weight="500" ${LETTER}>abc</text><path d="M4 12.5h16"/>`,
  superscript: `<text x="8" y="19" font-size="15" ${LETTER}>x</text><text x="18" y="10" font-size="10" font-weight="600" ${LETTER}>2</text>`,
  subscript: `<text x="8" y="14" font-size="15" ${LETTER}>x</text><text x="18" y="21" font-size="10" font-weight="600" ${LETTER}>2</text>`,
  highlight: '<path d="m14.5 4.5 5 5L10 19l-5.5.5.5-5.5z"/><path d="m12 7 5 5"/>',
  fontColor: `<text x="12" y="17" font-size="17" font-weight="600" ${LETTER}>A</text>`,
  clear: `<text x="9" y="16" font-size="14" font-weight="600" ${LETTER}>A</text><path d="m13 21 2-2.5 5.5-6 3 2.5-5.5 6z" fill="#fff"/>`,
  alignLeft: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  alignCenter: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  alignRight: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  alignJustify: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
  bullets:
    '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="4.8" cy="7" r="1.2" fill="currentColor"/>' +
    '<circle cx="4.8" cy="12" r="1.2" fill="currentColor"/><circle cx="4.8" cy="17" r="1.2" fill="currentColor"/>',
  numbering:
    `<path d="M10 7h10M10 12h10M10 17h10"/><text x="5" y="9" font-size="6.5" font-weight="600" ${LETTER}>1</text>` +
    `<text x="5" y="14" font-size="6.5" font-weight="600" ${LETTER}>2</text>` +
    `<text x="5" y="19" font-size="6.5" font-weight="600" ${LETTER}>3</text>`,
  lineHeight1: `<path d="M3 6v12M1.5 7.5 3 6M1.5 16.5 3 18"/><path d="M9 7h12M9 12h12M9 17h12"/>`,
  lineHeight15: `<path d="M3 6v12M1.5 7.5 3 6M1.5 16.5 3 18"/><path d="M9 5h12M9 12h12M9 19h12"/>`,
  indent: '<path d="M12 6h8M12 10h8M12 14h8M4 18h16"/><path d="m4 8.5 3.5 2.5L4 13.5z" fill="currentColor"/>',
  outdent: '<path d="M12 6h8M12 10h8M12 14h8M4 18h16"/><path d="M8 8.5 4.5 11 8 13.5z" fill="currentColor"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M3 14.5h18M9 4v16M15 4v16"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m3.5 18 5.5-5 4 3.5 3-3 4.5 4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  rule: '<path d="M3 12h18" stroke-width="2.4"/><path d="M5 6h14M5 18h14" opacity=".35"/>',
  pageBreak: '<path d="M7 11V3h10v8"/><path d="M3 12h3M9 12h2M13 12h2M18 12h3" stroke-dasharray="0"/><path d="M7 13v8h10v-8"/>',
  columns: columnsIcon(2),
  columns2: columnsIcon(2),
  columns3: columnsIcon(3),
  columns4: columnsIcon(4),
  columnBreak: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M12 4v3M12 10v4M12 17v3"/><path d="M6 9h3M6 12.5h3M15 9h3M15 12.5h3"/>',
  breaks: '<path d="M7 3h10v6H7z"/><path d="M3 13h3M9 13h2M13 13h2M18 13h3"/><path d="M7 17h10v4H7z"/>',
  find: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M15 4v16"/>',
  unlink: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/>'
    + '<path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/><path d="M4 4l16 16"/>',
  edit: '<path d="m4 20 1-4.5L16.5 4a2 2 0 0 1 3 3L8 18.5z"/><path d="m14.5 6 3.5 3.5"/>',
  read: '<path d="M12 6.5C9.5 4.8 6.5 4.5 3.5 5v13c3-.5 6-.2 8.5 1.5 2.5-1.7 5.5-2 8.5-1.5V5c-3-.5-6-.2-8.5 1.5z"/><path d="M12 6.5v13"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  rowAbove: `<rect x="3" y="11" width="18" height="9" rx="1.5"/><path d="M3 15.5h18M9 11v9M15 11v9"/><path d="M12 3v5M9.5 5.5h5"/>`,
  rowBelow: `<rect x="3" y="4" width="18" height="9" rx="1.5"/><path d="M3 8.5h18M9 4v9M15 4v9"/><path d="M12 16v5M9.5 18.5h5"/>`,
  columnLeft: `<rect x="11" y="3" width="10" height="18" rx="1.5"/><path d="M11 9h10M11 15h10M16 3v18"/><path d="M5.5 9v6M2.5 12h6"/>`,
  columnRight: `<rect x="3" y="3" width="10" height="18" rx="1.5"/><path d="M3 9h10M3 15h10M8 3v18"/><path d="M18.5 9v6M15.5 12h6"/>`,
  rowDelete: tableBadge('m15.2 15.2 4.6 4.6m0-4.6-4.6 4.6', `${GRID}<path d="M3 11.2h16" stroke-width="4" opacity=".35"/>`),
  columnDelete: tableBadge('m15.2 15.2 4.6 4.6m0-4.6-4.6 4.6', `${GRID}<path d="M11 4v14" stroke-width="4" opacity=".35"/>`),
  tableDelete: tableBadge('m15.2 15.2 4.6 4.6m0-4.6-4.6 4.6', GRID),
  caret: '<path d="m7 10 5 5 5-5"/>'
};

const SVG_TEMPLATE = `
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    [attr.width]="size()"
    [attr.height]="size()"
    [innerHTML]="markup()"></svg>`;

// O markup vem apenas das constantes acima; o resultado confiável é reaproveitado entre instâncias
const trustedCache = new Map<string, SafeHtml>();

@Component({
  selector: 'app-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: SVG_TEMPLATE,
  styles: [':host { display: inline-flex; align-items: center; justify-content: center; line-height: 0; }']
})
export class AppIcon {
  private readonly sanitizer = inject(DomSanitizer);
  readonly name = input.required<string>();
  readonly size = input(18);
  readonly markup = computed<SafeHtml>(() => {
    const name = this.name();
    const cached = trustedCache.get(name);
    if (cached) return cached;
    const trusted = this.sanitizer.bypassSecurityTrustHtml(ICONS[name] ?? '');
    trustedCache.set(name, trusted);
    return trusted;
  });
}
