import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AppIcon } from '../icons/app-icon';
import { ColumnsAction, ColumnsToolbarState, LinkToolbarState, TableAction, TableTarget } from '../models/floating.model';

interface TableMenuItem {
  action: TableAction;
  icon: string;
  label: string;
  danger?: boolean;
  separatorBefore?: boolean;
}

interface ColumnsMenuItem {
  action: ColumnsAction;
  icon: string;
  label: string;
  danger?: boolean;
}

const TABLE_ITEMS: TableMenuItem[] = [
  { action: 'row-above', icon: 'rowAbove', label: 'Inserir linha acima' },
  { action: 'row-below', icon: 'rowBelow', label: 'Inserir linha abaixo' },
  { action: 'col-left', icon: 'columnLeft', label: 'Inserir coluna à esquerda' },
  { action: 'col-right', icon: 'columnRight', label: 'Inserir coluna à direita' },
  { action: 'remove-row', icon: 'rowDelete', label: 'Excluir linha', separatorBefore: true },
  { action: 'remove-col', icon: 'columnDelete', label: 'Excluir coluna' },
  { action: 'remove-table', icon: 'tableDelete', label: 'Excluir tabela', danger: true }
];

const COLUMNS_ITEMS: ColumnsMenuItem[] = [
  { action: 'add-column', icon: 'columnRight', label: 'Adicionar coluna' },
  { action: 'remove-column', icon: 'columnDelete', label: 'Remover coluna' },
  { action: 'remove-block', icon: 'trash', label: 'Remover colunas', danger: true }
];

/** Menu de contexto e barras flutuantes (tabela, colunas e link): só exibem o estado e emitem a ação escolhida */
@Component({
  selector: 'app-floating-toolbars',
  standalone: true,
  imports: [AppIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './floating-toolbars.html',
  styleUrl: './floating-toolbars.css'
})
export class FloatingToolbars {
  readonly contextMenu = input<TableTarget | null>(null);
  readonly tableToolbar = input<TableTarget | null>(null);
  readonly columnsToolbar = input<ColumnsToolbarState | null>(null);
  readonly linkToolbar = input<LinkToolbarState | null>(null);

  readonly tableAction = output<TableAction>();
  readonly columnsAction = output<ColumnsAction>();
  readonly linkEdit = output<number>();
  readonly linkRemove = output<number>();
  readonly menuClose = output<void>();

  protected readonly tableItems = TABLE_ITEMS;
  protected readonly columnsItems = COLUMNS_ITEMS;

  protected chooseFromMenu(action: TableAction): void {
    this.tableAction.emit(action);
    this.menuClose.emit();
  }
}
