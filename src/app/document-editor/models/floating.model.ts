export interface TableTarget {
  x: number;
  y: number;
  table: HTMLTableElement;
  cell: HTMLElement | null;
}

export interface ColumnsToolbarState {
  x: number;
  y: number;
  block: HTMLElement;
  index: number;
}

export interface LinkToolbarState {
  x: number;
  y: number;
  index: number;
  href: string;
}

export type TableAction = 'row-above' | 'row-below' | 'col-left' | 'col-right' | 'remove-row' | 'remove-col' | 'remove-table';

export type ColumnsAction = 'add-column' | 'remove-column' | 'remove-block';
