/** Marcações do gerador de peças ({{CAMPO:id}}, {{OPCIONAL:nome}}...{{FIM_OPCIONAL}} etc.) */
export type PecaTokenKind =
  | 'CAMPO'
  | 'ABERTO'
  | 'ABERTO_PARAGRAFO'
  | 'SELECAO'
  | 'OPCIONAL'
  | 'OPCIONAL_DESMARCADA'
  | 'SECAMPO'
  | 'REPETICAO';

export type PecaParamControl = 'text' | 'textarea' | 'check' | 'count';

/** Informação pedida ao usuário na hora de gerar a peça a partir do modelo */
export interface PecaParam {
  key: string;
  kind: PecaTokenKind;
  label: string;
  hint: string;
  control: PecaParamControl;
  maxLength?: number;
  defaultValue: string;
  /** Campo do sistema, lista de repetição ou campo condicional a que a marcação se refere */
  source: string;
}

export type PecaValues = Record<string, string>;

/** Valores de cada item de uma repetição, pela marcação da repetição */
export type PecaItens = Record<string, PecaValues[]>;

/** Dados usados para gerar a peça: valores por marcação e itens das repetições */
export interface PecaGeracao {
  values: PecaValues;
  itens: PecaItens;
}

export interface PecaAnalysis {
  params: PecaParam[];
  errors: string[];
}

/** Marcação a inserir; áreas (opcionais, condicionais e repetições) envolvem a seleção atual */
export interface PecaInsertion {
  kind: PecaTokenKind;
  args: string[];
}

export type PecaRequest =
  | { type: 'campo' }
  | { type: 'lista' };

/** `subgrupo` é o grupo do campo dentro do grupo de topo (ex.: Filhos, em Envolvidos), quando diferente dele */
export interface PecaCampo { id: string; descricao: string; subgrupo?: string; }
export interface PecaSecaoCampos { titulo: string; campos: PecaCampo[]; }
export interface PecaGrupoCampos { grupo: string; campos: PecaCampo[]; }
export interface PecaLista { id: string; descricao: string; grupo?: string; }
