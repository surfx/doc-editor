export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 4;

function columnCells(block: HTMLElement): HTMLElement[] {
  return Array.from(block.querySelectorAll<HTMLElement>(':scope > .column-cell'));
}

function applyColumnCount(block: HTMLElement, count: number): void {
  block.setAttribute('data-columns', String(count));
  block.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;
}

export function addColumnToBlock(block: HTMLElement): boolean {
  const count = columnCells(block).length;
  if (count >= MAX_COLUMNS) return false;
  const cell = document.createElement('div');
  cell.className = 'column-cell';
  cell.setAttribute('data-col-index', String(count));
  cell.innerHTML = '<p><br></p>';
  block.appendChild(cell);
  applyColumnCount(block, count + 1);
  return true;
}

export function removeColumnFromBlock(block: HTMLElement): boolean {
  const cells = columnCells(block);
  if (cells.length <= MIN_COLUMNS) return false;
  cells[cells.length - 1].remove();
  applyColumnCount(block, cells.length - 1);
  return true;
}
