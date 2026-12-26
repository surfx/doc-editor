import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { CamposEditorMap } from '../models/campo-editor.model';
import type { ListaPeca } from '../models/lista-peca.model';
import type { DadosMinimosUsuarioComMatricula, Municipio, Uf, Unidade, UsuarioInfo } from '../models/organizacao.model';
import type { EnumTipoEnvolvimento, Pessoa, TipoEnvolvimento } from '../models/pessoa.model';
import type { EnderecoProcedimento, Ocorrencia, Objeto, Peca, Procedimento, RelatoHistorico } from '../models/procedimento.model';

/** Valores dos campos ({{CAMPO:id}}) indexados pelo id do campo */
export type ValoresCampos = Record<string, string>;

const BASE = '/api';

/** Cliente do serviço REST local (src/app/services/server) que serve os dados no formato do PPe */
@Injectable({ providedIn: 'root' })
export class PpeApiService {
  private readonly http = inject(HttpClient);

  camposEditor(): Observable<CamposEditorMap> {
    return this.http.get<CamposEditorMap>(`${BASE}/modelo-peca-procedimento/camposEditor`);
  }

  listasPeca(): Observable<ListaPeca[]> {
    return this.http.get<ListaPeca[]>(`${BASE}/modelo-peca-procedimento/listas`);
  }

  tiposEnvolvimento(): Observable<Record<EnumTipoEnvolvimento, TipoEnvolvimento>> {
    return this.http.get<Record<EnumTipoEnvolvimento, TipoEnvolvimento>>(`${BASE}/tipos-envolvimento`);
  }

  ufs(): Observable<Uf[]> {
    return this.http.get<Uf[]>(`${BASE}/ufs`);
  }

  municipios(filtro: { uf?: string; q?: string } = {}): Observable<Municipio[]> {
    return this.http.get<Municipio[]>(`${BASE}/municipios`, { params: this.params(filtro) });
  }

  unidades(filtro: { uf?: string; ativo?: boolean; q?: string } = {}): Observable<Unidade[]> {
    return this.http.get<Unidade[]>(`${BASE}/unidades`, { params: this.params(filtro) });
  }

  unidade(idOuUuid: number | string): Observable<Unidade> {
    return this.http.get<Unidade>(`${BASE}/unidades/${idOuUuid}`);
  }

  usuarios(filtro: { ativo?: boolean; unidade?: string; q?: string } = {}): Observable<DadosMinimosUsuarioComMatricula[]> {
    return this.http.get<DadosMinimosUsuarioComMatricula[]>(`${BASE}/usuarios`, { params: this.params(filtro) });
  }

  usuario(identificador: string): Observable<DadosMinimosUsuarioComMatricula> {
    return this.http.get<DadosMinimosUsuarioComMatricula>(`${BASE}/usuarios/${identificador}`);
  }

  usuarioLogado(): Observable<UsuarioInfo> {
    return this.http.get<UsuarioInfo>(`${BASE}/usuarios/logado`);
  }

  procedimento(id: number): Observable<Procedimento> {
    return this.http.get<Procedimento>(`${BASE}/procedimentos/${id}`);
  }

  relatoHistorico(idProcedimento: number): Observable<RelatoHistorico[]> {
    return this.http.get<RelatoHistorico[]>(`${BASE}/procedimentos/${idProcedimento}/relato-historico`);
  }

  envolvidos(idProcedimento: number, tipo?: EnumTipoEnvolvimento): Observable<Pessoa[]> {
    return this.http.get<Pessoa[]>(`${BASE}/procedimentos/${idProcedimento}/envolvidos`, { params: this.params({ tipo }) });
  }

  enderecos(idProcedimento: number): Observable<EnderecoProcedimento[]> {
    return this.http.get<EnderecoProcedimento[]>(`${BASE}/procedimentos/${idProcedimento}/enderecos`);
  }

  naturezas(idProcedimento: number): Observable<Ocorrencia[]> {
    return this.http.get<Ocorrencia[]>(`${BASE}/procedimentos/${idProcedimento}/naturezas`);
  }

  objetos(idProcedimento: number): Observable<Objeto[]> {
    return this.http.get<Objeto[]>(`${BASE}/procedimentos/${idProcedimento}/objetos`);
  }

  pecas(idProcedimento: number): Observable<Peca[]> {
    return this.http.get<Peca[]>(`${BASE}/procedimentos/${idProcedimento}/pecas`);
  }

  /** Itens de uma lista de repetição (ids de listasPeca()); usuarios_uf e delegacias_uf devolvem só nomes */
  lista(idProcedimento: number, idLista: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${BASE}/procedimentos/${idProcedimento}/listas/${idLista}`);
  }

  valoresProcedimento(idProcedimento: number): Observable<ValoresCampos> {
    return this.http.get<ValoresCampos>(`${BASE}/procedimentos/${idProcedimento}/valores`);
  }

  valoresEnvolvido(idProcedimento: number, idPessoa: number): Observable<ValoresCampos> {
    return this.http.get<ValoresCampos>(`${BASE}/procedimentos/${idProcedimento}/envolvidos/${idPessoa}/valores`);
  }

  private params(filtro: Record<string, string | boolean | undefined>): HttpParams {
    return Object.entries(filtro)
      .filter(([, valor]) => valor !== undefined)
      .reduce((params, [chave, valor]) => params.set(chave, String(valor)), new HttpParams());
  }
}
