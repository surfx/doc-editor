export type CellTag = 'td' | 'th';

/** Índice da célula dentro da linha */
export function cellIndex(cell: HTMLElement): number {
  return cell.parentElement ? Array.from(cell.parentElement.children).indexOf(cell) : -1;
}

/** Número de colunas da tabela (maior quantidade de células em uma linha) */
export function columnCount(table: HTMLTableElement): number {
  return Math.max(0, ...Array.from(table.rows, row => row.cells.length));
}

export function createCell(tag: CellTag = 'td'): HTMLTableCellElement {
  const cell = document.createElement(tag);
  cell.tabIndex = 0;
  cell.innerHTML = '<br>';
  return cell;
}

export function createTableRow(cols: number, tag: CellTag = 'td'): HTMLTableRowElement {
  const tr = document.createElement('tr');
  for (let i = 0; i < cols; i++) tr.appendChild(createCell(tag));
  return tr;
}

/** Insere uma linha antes/depois da linha dada; abaixo do cabeçalho a nova linha vai para o tbody */
export function insertRow(table: HTMLTableElement, row: HTMLTableRowElement, position: 'before' | 'after'): void {
  const isHeaderRow = row.cells[0]?.tagName === 'TH';
  const tr = createTableRow(columnCount(table), isHeaderRow && position === 'before' ? 'th' : 'td');
  const tbody = table.tBodies[0];
  if (position === 'before') {
    row.before(tr);
    return;
  }
  if (row.parentElement?.tagName === 'THEAD' && tbody) {
    tbody.insertBefore(tr, tbody.firstChild);
    return;
  }
  row.after(tr);
}

export function appendRow(table: HTMLTableElement): boolean {
  const lastRow = table.rows[table.rows.length - 1];
  if (!lastRow) return false;
  lastRow.after(createTableRow(columnCount(table)));
  return true;
}

/** Insere uma coluna na posição `index + offset` de cada linha */
export function insertColumn(table: HTMLTableElement, index: number, offset: 0 | 1): void {
  Array.from(table.rows).forEach(row => {
    const tag: CellTag = row.cells[index]?.tagName === 'TH' ? 'th' : 'td';
    row.insertBefore(createCell(tag), row.cells[index + offset] ?? null);
  });
}

export function appendColumn(table: HTMLTableElement): void {
  Array.from(table.rows).forEach(row => {
    row.appendChild(createCell(row.cells[0]?.tagName === 'TH' ? 'th' : 'td'));
  });
}

/** Remove a linha, mantendo ao menos uma */
export function removeRow(table: HTMLTableElement, row: HTMLTableRowElement): boolean {
  if (table.rows.length <= 1) return false;
  row.remove();
  return true;
}

/** Remove a coluna, mantendo ao menos uma */
export function removeColumn(table: HTMLTableElement, index: number): boolean {
  if (index < 0 || columnCount(table) <= 1) return false;
  Array.from(table.rows).forEach(row => row.cells[index]?.remove());
  return true;
}
