/** Entrada de PecaTemplateTipoValorEnum: tipo de lista usada na marcação de repetição ({{REPETICAO:id}}) */
export interface ListaPeca {
  id: string;
  descricao: string;
  grupo: string;
  subgrupo: boolean;
  preSelecionavel: boolean;
}
