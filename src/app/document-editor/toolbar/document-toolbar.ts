import { ChangeDetectionStrategy, Component, HostListener, input, output, signal } from '@angular/core';
import { AppIcon } from '../icons/app-icon';

export type ToolbarTab = 'file' | 'home' | 'insert' | 'layout' | 'view';
export type ToolbarMenu = 'table' | 'columns' | 'breaks';
export interface ToolbarCommand { name: string; value?: string; }

interface StyleOption { value: string; label: string; }

@Component({
  selector: 'app-document-toolbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppIcon],
  templateUrl: './document-toolbar.html',
  styleUrl: './document-toolbar.css'
})
export class DocumentToolbar {
  readonly mode = input.required<'edit' | 'preview' | 'json'>();
  readonly title = input.required<string>();
  readonly status = input('');
  readonly state = input<Record<string, boolean>>({});
  readonly blockFormat = input('P');
  readonly fontName = input('');
  readonly fontSize = input('');
  readonly canBreakColumn = input(false);
  readonly sidebarOpen = input(false);
  readonly titleChange = output<string>();
  readonly tool = output<ToolbarCommand>();
  readonly search = output<string>();

  readonly tab = signal<ToolbarTab>('home');
  readonly menu = signal<ToolbarMenu | null>(null);
  readonly tableHover = signal({ cols: 0, rows: 0 });

  readonly tabs: { key: ToolbarTab; label: string }[] = [
    { key: 'file', label: 'Arquivo' },
    { key: 'home', label: 'Página Inicial' },
    { key: 'insert', label: 'Inserir' },
    { key: 'layout', label: 'Layout' },
    { key: 'view', label: 'Exibir' }
  ];
  readonly styles: StyleOption[] = [
    { value: 'P', label: 'Normal' },
    { value: 'H1', label: 'Título 1' },
    { value: 'H2', label: 'Título 2' },
    { value: 'H3', label: 'Título 3' }
  ];
  readonly fonts = ['Arial', 'Calibri', 'Courier New', 'Georgia', 'Tahoma', 'Times New Roman', 'Verdana'];
  readonly sizes = [
    { value: '1', label: '8' }, { value: '2', label: '10' }, { value: '3', label: '12' }, { value: '4', label: '14' },
    { value: '5', label: '18' }, { value: '6', label: '24' }, { value: '7', label: '36' }
  ];
  readonly tableCols = Array.from({ length: 10 }, (_, i) => i + 1);
  readonly tableRows = Array.from({ length: 8 }, (_, i) => i + 1);
  readonly columnPresets = [2, 3, 4];

  select(tab: ToolbarTab): void {
    this.menu.set(null);
    // trocar de guia fora do modo edição (leitura ou JSON) devolve o documento ao modo edição
    if (tab !== this.tab() && this.mode() !== 'edit') this.tool.emit({ name: 'edit' });
    this.tab.set(tab);
  }

  /** Navegação por setas/Home/End entre as guias (padrão WAI-ARIA de tablist) */
  onTabKeydown(event: KeyboardEvent): void {
    const keys = this.tabs.map(t => t.key);
    const current = keys.indexOf(this.tab());
    const target = {
      ArrowRight: (current + 1) % keys.length,
      ArrowLeft: (current - 1 + keys.length) % keys.length,
      Home: 0,
      End: keys.length - 1
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    this.select(keys[target]);
    (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus();
  }

  command(name: string, value?: string): void {
    this.menu.set(null);
    this.tool.emit({ name, value });
  }

  toggleMenu(menu: ToolbarMenu, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.tableHover.set({ cols: 0, rows: 0 });
    this.menu.update(current => (current === menu ? null : menu));
  }

  @HostListener('document:mousedown', ['$event'])
  closeMenuOnOutsideClick(event: MouseEvent): void {
    if (!this.menu()) return;
    if ((event.target as HTMLElement | null)?.closest('.drop')) return;
    this.menu.set(null);
  }

  @HostListener('document:keydown.escape')
  closeMenuOnEscape(): void {
    this.menu.set(null);
  }
}
