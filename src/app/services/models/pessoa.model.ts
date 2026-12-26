import type { Municipio, Uf } from './organizacao.model';

/** Espelha pojo.enumeration.EnumTipoEnvolvimento (código, descrição) */
export type EnumTipoEnvolvimento =
  | 'VITIMA' | 'COMUNICANTE' | 'SUPOSTO_AUTOR_INFRATOR' | 'TESTEMUNHA' | 'CONDUTOR' | 'ADVOGADO' | 'DEFENSOR_PUBLICO'
  | 'PROMOTOR_JUSTICA' | 'TRADUTOR' | 'INTERPRETE' | 'CONSELHO' | 'PREPOSTO' | 'REPRESENTANTE_LEGAL' | 'PROCURADOR'
  | 'SEM_PARTICIPACAO' | 'DESAPARECIDO' | 'LOCALIZADO' | 'ENVOLVIDO' | 'LOCAL_VISTORIA' | 'LOCAL_SINISTRO';

export interface TipoEnvolvimento {
  codigo: string;
  descricao: string;
}

/** Espelha entity.PessoaFisica (campos usados nos templates de peça) */
export interface PessoaFisica {
  id: number;
  cpf: number | null;
  nomePessoa: string;
  sobrenome: string;
  nomeSocial: string | null;
  alcunha: string | null;
  nomeMae: string | null;
  nomePai: string | null;
  dataNascimento: string | null;
  idade: number | null;
  idadeAproximada: boolean;
  sexo: string | null;
  estadoCivil: string | null;
  escolaridade: string | null;
  racaCor: string | null;
  idMunicipioNaturalidade: number | null;
  idUfNaturalidade: string | null;
  idPaisNacionalidade: number | null;
  idProfissao: number | null;
  profissaoOutra: string | null;
  situacaoRua: boolean;
  desconhecido: boolean;
  ausente: boolean;
}

/** Espelha entity.PessoaJuridica */
export interface PessoaJuridica {
  id: number;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string;
  nomeRepresentante: string | null;
  ramoAtuacao: string | null;
  estado: boolean;
}

/** Espelha entity.Endereco */
export interface Endereco {
  id: number;
  logradouro: string;
  numero: string | null;
  complemento: string | null;
  nomeBairro: string | null;
  cep: string | null;
  latitudeLongitude: string | null;
  tipo: string;
  principal: boolean;
  municipio: Municipio;
  uf: Uf;
  idPais: number;
}

/** Espelha entity.Documento */
export interface Documento {
  id: number;
  idTipoDocumento: number;
  tipoDocumento: string;
  numero: string;
  orgaoExpedidor: string | null;
  dataExpedicao: string | null;
  dataValidade: string | null;
}

/** Espelha entity.PessoaContato */
export interface PessoaContato {
  id: number;
  telefone: string;
  tipo: string;
  whatsapp: boolean;
  nomeContato: string | null;
  email: string | null;
}

/** Espelha entity.Filho */
export interface Filho {
  id: number;
  nomeFilho: string;
  dataNascimento: string | null;
  idade: number | null;
  sexo: string;
}

/** Espelha entity.OcorrenciaPessoa (vínculo da pessoa com o procedimento) */
export interface OcorrenciaPessoa {
  id: number;
  envolvimento: EnumTipoEnvolvimento;
  idPessoa: number;
}

/** Espelha entity.Pessoa (envolvido) */
export interface Pessoa {
  id: number;
  tipoPessoa: 'F' | 'J';
  email: string | null;
  autorizaContato: boolean;
  pessoaFisica: PessoaFisica | null;
  pessoaJuridica: PessoaJuridica | null;
  enderecos: Endereco[];
  listaDocumento: Documento[];
  listaContatos: PessoaContato[];
  listaFilhos: Filho[];
  listaOcorrencias: OcorrenciaPessoa[];
}
