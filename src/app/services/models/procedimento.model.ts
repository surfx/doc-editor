import type { Municipio, Uf } from './organizacao.model';
import type { Pessoa } from './pessoa.model';

/** Espelha pojo.enumeration.EnumTipoProcedimento (código, sigla, descrição) */
export type EnumTipoProcedimento = 'TCO' | 'BOC' | 'IP' | 'APF' | 'AIAI' | 'AAFAI' | 'BO';

/** Espelha entity.RelatoHistorico; o relato é HTML gerado pelo editor de relato */
export interface RelatoHistorico {
  id: number;
  relato: string;
}

/** Espelha entity.EnderecoProcedimento (local da ocorrência) */
export interface EnderecoProcedimento {
  id: number;
  dataOcorrencia: string;
  horaOcorrencia: number;
  dataOcorrenciaFim: string | null;
  horaOcorrenciaFim: number | null;
  periodoOcorrencia: string | null;
  pontoReferenciaOcorrencia: string | null;
  tipoLocal: string;
  subgrupoLocal: string | null;
  descricaoLocalOcorrencia: string | null;
  logradouro: string;
  numero: string | null;
  complemento: string | null;
  nomeBairro: string | null;
  cep: string | null;
  municipio: Municipio;
  uf: Uf;
}

/** Espelha entity.Ocorrencia (natureza) */
export interface Ocorrencia {
  id: number;
  idNaturezaOcorrencia: number;
  naturezaOcorrencia: string;
  tentativa: boolean;
  mariaDaPenha: boolean;
  traficoPessoa: boolean;
  hediondo: boolean;
  evento: boolean;
  descricaoEvento: string | null;
  meiosEmpregados: string[];
}

/** Espelha entity.Objeto (resumo) */
export interface Objeto {
  id: number;
  subgrupo: 'ARMAS' | 'ARMAS_DIVERSAS' | 'CELULAR' | 'DOCUMENTOS' | 'EMBARCACAO' | 'DROGAS' | 'MOEDA' | 'MUNICAO' | 'VEICULOS';
  descricao: string;
  quantidade: number;
  valorEstimado: number | null;
}

/** Espelha entity.Peca (resumo) */
export interface Peca {
  id: number;
  numeroSequencial: number;
  tipo: string;
  titulo: string;
}

/** Espelha entity.Procedimento (registro) com as coleções usadas pelo gerador de peças */
export interface Procedimento {
  id: number;
  tipoProcedimento: EnumTipoProcedimento;
  numeroRegistro: number;
  anoRegistro: number;
  idUnidadeRegistro: string;
  idUnidadeAfeto: string;
  delegado: string;
  escrivao: string;
  situacaoAtual: string;
  dataHoraRegistro: string;
  sigiloso: boolean;
  orgaoOrigem: string | null;
  relatoHistorico: RelatoHistorico[];
  listaEnderecoProcedimento: EnderecoProcedimento[];
  listaOcorrencia: Ocorrencia[];
  listaPessoa: Pessoa[];
  listaObjeto: Objeto[];
  listaPeca: Peca[];
}
