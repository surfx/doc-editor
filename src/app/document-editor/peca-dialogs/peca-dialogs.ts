import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalDialog } from '../modal-dialog/modal-dialog';
import {
  PecaCampo, PecaGrupoCampos, PecaInsertion, PecaRequest, PecaSecaoCampos
} from '../models/peca.model';
import { PecaCatalogService } from '../utils/peca-catalog.service';
import { createId } from '../utils/html-utils';

const LAST_GROUP_KEY = 'doc-editor.peca.ultimo-grupo';

/** Última seção usada; vazio é "Todos os grupos". Sem valor válido guardado, usa o primeiro grupo */
function loadLastGroup(grupos: PecaGrupoCampos[]): string {
  const stored = localStorage.getItem(LAST_GROUP_KEY);
  const valid = stored !== null && (stored === '' || grupos.some(group => group.grupo === stored));
  return valid ? stored : (grupos[0]?.grupo ?? '');
}

/** Janelas do gerador de peças: escolha de campo do sistema e de lista de repetição */
@Component({
  selector: 'app-peca-dialogs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ModalDialog],
  templateUrl: './peca-dialogs.html',
  styleUrl: './peca-dialogs.css'
})
export class PecaDialogs {
  readonly request = input.required<PecaRequest>();
  readonly insert = output<PecaInsertion>();
  readonly dismissed = output<void>();

  private readonly catalogo = inject(PecaCatalogService);

  readonly search = signal('');
  readonly activeGroup = signal(this.catalogo.grupos()[0]?.grupo ?? '');
  private readonly list = signal('');
  readonly listas = this.catalogo.listasPorGrupo;
  readonly selectedList = computed(() => this.list() || this.catalogo.listas()[0]?.id || '');

  readonly groups = computed<PecaGrupoCampos[]>(() => {
    const term = this.search().trim().toLowerCase();
    const grupos = this.catalogo.grupos();
    if (!term) return grupos;
    return grupos
      .map(group => ({
        grupo: group.grupo,
        campos: group.campos.filter(c => `${c.id} ${c.descricao}`.toLowerCase().includes(term))
      }))
      .filter(group => group.campos.length > 0);
  });

  readonly total = computed(() => this.groups().reduce((sum, group) => sum + group.campos.length, 0));

  /** Mostra só o grupo escolhido; se ele não tiver resultado na busca (ou "Todos"), mostra todos os que tiverem */
  readonly visibleGroups = computed(() => {
    const active = this.activeGroup();
    const selected = this.groups().filter(group => group.grupo === active);
    return selected.length ? selected : this.groups();
  });

  /** Campos do grupo divididos pelos subgrupos (títulos intermediários), mantendo a ordem */
  readonly sections = computed(() => this.visibleGroups().map(group => ({ grupo: group.grupo, secoes: this.toSections(group.campos) })));

  constructor() {
    effect(() => {
      this.request();
      this.search.set('');
      this.activeGroup.set(untracked(() => loadLastGroup(this.catalogo.grupos())));
    });
  }

  private toSections(campos: PecaCampo[]): PecaSecaoCampos[] {
    const secoes: PecaSecaoCampos[] = [];
    for (const campo of campos) {
      const titulo = campo.subgrupo ?? '';
      if (secoes.at(-1)?.titulo !== titulo) secoes.push({ titulo, campos: [] });
      secoes.at(-1)!.campos.push(campo);
    }
    return secoes;
  }

  selectList(id: string): void {
    this.list.set(id);
  }

  selectGroup(group: string): void {
    this.activeGroup.set(group);
    localStorage.setItem(LAST_GROUP_KEY, group);
  }

  pickCampo(id: string): void {
    this.insert.emit({ kind: 'CAMPO', args: [id] });
  }

  submitLista(): void {
    this.insert.emit({ kind: 'REPETICAO', args: [this.selectedList(), createId('lista')] });
  }
}
