/** Espelha pojo.seguranca.Uf */
export interface Uf {
  id: string;
  sigla: string;
  nome: string;
}

/** Espelha pojo.seguranca.Municipio */
export interface Municipio {
  id: number;
  nome: string;
  uf: Uf;
  label?: string;
}

/** Espelha pojo.seguranca.Unidade (delegacia/estrutura organizacional) */
export interface Unidade {
  id: number;
  uuid: string;
  sigla: string;
  nome: string;
  nomeComMunicipio?: string;
  municipio: Municipio;
  uf: Uf;
  ativo: boolean;
  unidadePPe: boolean;
  idInstituicao: number | null;
  idOrgao: number | null;
  delegaciaVirtual: boolean | null;
}

/** Espelha pojo.seguranca.DadosMinimosUsuarioComMatricula */
export interface DadosMinimosUsuarioComMatricula {
  identificador: string;
  nome: string;
  nomeComposto: string;
  nomeCargo: string;
  nomeFuncao: string;
  matricula: string;
  uuidVinculos: string[];
  ativo: boolean;
  vinculo: Unidade;
}

/** Espelha pojo.seguranca.UsuarioInfo (usuário logado) */
export interface UsuarioInfo {
  identificacao: string;
  nome: string;
  email: string;
  foto: string | null;
  matricula: string;
  estrangeiro: boolean;
  nomeCargo: string;
  nomeFuncao: string;
  externo: boolean;
  unidade: Unidade;
}
