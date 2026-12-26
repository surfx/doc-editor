import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PpeApiService } from '../../services/client/ppe-api.service';
import type { ListaPeca } from '../../services/models/lista-peca.model';
import { PecaGeracao, PecaGrupoCampos, PecaLista, PecaParam, PecaValues } from '../models/peca.model';
import { PECA_GRUPOS, PECA_LISTAS, gruposDoServico, registrarCampos } from './peca-catalog';

/** Registro do serviço REST local usado como fonte dos dados da peça */
const ID_PROCEDIMENTO = 1;

export interface PecaListaGrupo { grupo: string; listas: PecaLista[]; }

/** Catálogo de campos e listas do gerador de peças, lido do serviço REST (formato do PPE); sem o serviço, usa o catálogo local */
@Injectable({ providedIn: 'root' })
export class PecaCatalogService {
  private readonly api = inject(PpeApiService);

  readonly grupos = signal<PecaGrupoCampos[]>(PECA_GRUPOS);
  readonly listas = signal<PecaLista[]>(PECA_LISTAS);
  /** Verdadeiro quando o catálogo veio do serviço REST */
  readonly doServico = signal(false);

  readonly listasPorGrupo = computed<PecaListaGrupo[]>(() => {
    const grupos = new Map<string, PecaLista[]>();
    this.listas().forEach(lista => grupos.set(lista.grupo ?? '', [...(grupos.get(lista.grupo ?? '') ?? []), lista]));
    return [...grupos].map(([grupo, listas]) => ({ grupo, listas }));
  });

  constructor() {
    void this.carregar();
  }

  async carregar(): Promise<void> {
    try {
      const [campos, listas] = await Promise.all([firstValueFrom(this.api.camposEditor()), firstValueFrom(this.api.listasPeca())]);
      const grupos = gruposDoServico(campos);
      registrarCampos(grupos);
      this.grupos.set(grupos);
      this.listas.set(listas.filter(lista => !this.ehSelecaoDeNomes(lista)).map(lista => this.paraLista(lista)));
      this.doServico.set(true);
    } catch {
      this.doServico.set(false);
    }
  }

  /** Valores do registro para os campos e itens das repetições usados no modelo; falha se o serviço estiver indisponível */
  async montarGeracao(params: PecaParam[]): Promise<PecaGeracao> {
    const valores = await firstValueFrom(this.api.valoresProcedimento(ID_PROCEDIMENTO));
    const values: PecaValues = {};
    const itens: PecaGeracao['itens'] = {};
    await Promise.all(params.map(async param => {
      if (param.kind === 'CAMPO') values[param.key] = valores[param.source] ?? param.defaultValue;
      else if (param.kind === 'SECAMPO') values[param.key] = valores[param.source] === '' ? 'false' : param.defaultValue;
      else if (param.kind === 'REPETICAO') {
        itens[param.key] = await this.itensDaLista(param.source);
        values[param.key] = String(itens[param.key].length);
      } else values[param.key] = param.defaultValue;
    }));
    return { values, itens };
  }

  /** Itens da lista; os envolvidos trazem os valores dos seus campos, os demais itens só contam para a repetição */
  private async itensDaLista(idLista: string): Promise<PecaValues[]> {
    const itens = (await firstValueFrom(this.api.lista(ID_PROCEDIMENTO, idLista))) as Array<{ id?: number; tipoPessoa?: string }>;
    return Promise.all(itens.map(item => item.tipoPessoa && item.id !== undefined
      ? firstValueFrom(this.api.valoresEnvolvido(ID_PROCEDIMENTO, item.id))
      : Promise.resolve({})));
  }

  /** usuarios_uf e delegacias_uf são listas de seleção (SELECAO), não de repetição */
  private ehSelecaoDeNomes(lista: ListaPeca): boolean {
    return lista.id === 'usuarios_uf' || lista.id === 'delegacias_uf';
  }

  private paraLista(lista: ListaPeca): PecaLista {
    return { id: lista.id, descricao: lista.descricao, grupo: lista.grupo };
  }
}
