import type { CamposEditorMap } from '../../services/models/campo-editor.model';
import { PecaGrupoCampos, PecaLista } from '../models/peca.model';

const GRUPO_PRIMEIRO = 'Informações gerais';

/** Catálogo de campos por grupo; "Informações gerais" vem sempre primeiro, os demais em ordem alfabética */
const GRUPOS: PecaGrupoCampos[] = [
  {
    grupo: 'Informações gerais',
    campos: [
      { id: 'DP_REGISTRO', descricao: 'Delegacia do registro' },
      { id: 'NUMERO_REGISTRO', descricao: 'Número do registro' },
      { id: 'DATA_REGISTRO', descricao: 'Data do registro' },
      { id: 'DATA_ATUAL', descricao: 'Data atual' },
      { id: 'CIDADE_UF', descricao: 'Cidade/UF' }
    ]
  },
  {
    grupo: 'Responsáveis',
    campos: [
      { id: 'RESPONSAVEL_NOME', descricao: 'Nome do responsável' },
      { id: 'RESPONSAVEL_MATRICULA', descricao: 'Matrícula do responsável' },
      { id: 'RESPONSAVEL_CARGO', descricao: 'Cargo do responsável' }
    ]
  },
  {
    grupo: 'Identificadores Peça',
    campos: [
      { id: 'PECA_NUMERO', descricao: 'Número da peça' },
      { id: 'PECA_TIPO', descricao: 'Tipo da peça' }
    ]
  }
];

/** "Informações gerais" vem sempre primeiro, os demais em ordem alfabética */
export function ordenarGrupos(grupos: PecaGrupoCampos[]): PecaGrupoCampos[] {
  return [...grupos].sort((a, b) => {
    if (a.grupo === GRUPO_PRIMEIRO) return -1;
    if (b.grupo === GRUPO_PRIMEIRO) return 1;
    return a.grupo.localeCompare(b.grupo);
  });
}

/**
 * Resposta de camposEditor (grupo pai -> campos): cada grupo pai vira uma seção do seletor e os campos de outro grupo
 * (ex.: Filhos em Envolvidos) ficam sob o título dele, na ordem do servidor, como nos combos do editor do PPE
 */
export function gruposDoServico(mapa: CamposEditorMap): PecaGrupoCampos[] {
  return ordenarGrupos(Object.entries(mapa).map(([grupo, campos]) => ({
    grupo,
    campos: campos.map(campo => ({ id: campo.id, descricao: campo.descricao, subgrupo: campo.grupo === grupo ? undefined : campo.grupo }))
  })));
}

export const PECA_GRUPOS: PecaGrupoCampos[] = ordenarGrupos(GRUPOS);

const DESCRICOES = new Map<string, string>();

/** Registra as descrições dos campos do catálogo em uso, para as etiquetas e os marcadores da peça */
export function registrarCampos(grupos: PecaGrupoCampos[]): void {
  DESCRICOES.clear();
  grupos.forEach(grupo => grupo.campos.forEach(campo => DESCRICOES.set(campo.id, campo.descricao)));
}

export function descricaoDoCampo(id: string): string | undefined {
  return DESCRICOES.get(id);
}

registrarCampos(PECA_GRUPOS);

/** Listas disponíveis para a marcação de repetição quando o serviço de dados está indisponível */
export const PECA_LISTAS: PecaLista[] = [
  { id: 'enderecos', descricao: 'Lista de Endereços' },
  { id: 'pessoas', descricao: 'Lista de Envolvidos' },
  { id: 'vitimas', descricao: 'Lista de Vítimas' },
  { id: 'comunicantes', descricao: 'Lista de Comunicantes' },
  { id: 'autores', descricao: 'Lista de Supostos Autores/infratores' },
  { id: 'testemunhas', descricao: 'Lista de Testemunhas' },
  { id: 'condutores', descricao: 'Lista de Condutores' },
  { id: 'advogados', descricao: 'Lista de Advogados' },
  { id: 'defensores', descricao: 'Lista de Defensores Públicos' },
  { id: 'promotores', descricao: 'Lista de Promotores de Justiça' },
  { id: 'tradutores', descricao: 'Lista de Tradutores' },
  { id: 'interpretes', descricao: 'Lista de Intérpretes' },
  { id: 'conselheiros', descricao: 'Lista de Conselheiros tutelares' },
  { id: 'prepostos', descricao: 'Lista de Prepostos' },
  { id: 'representantes', descricao: 'Lista de Representantes Legais' },
  { id: 'procuradores', descricao: 'Lista de Procuradores' },
  { id: 'envolvimentos', descricao: 'Lista de Envolvimentos (Vítima, etc)' },
  { id: 'meiosEmpregados', descricao: 'Lista de Meios Empregados' },
  { id: 'naturezas', descricao: 'Lista de Naturezas' },
  { id: 'objetos', descricao: 'Lista de Objetos' },
  { id: 'armas', descricao: 'Lista de Armas' },
  { id: 'drogas', descricao: 'Lista de Drogas' },
  { id: 'veiculos', descricao: 'Lista de Veículos' },
  { id: 'municoes', descricao: 'Lista de Munições' },
  { id: 'moedas', descricao: 'Lista de Moedas' },
  { id: 'embarcacoes', descricao: 'Lista de Embarcações' },
  { id: 'documentos', descricao: 'Lista de Documentos' },
  { id: 'celulares', descricao: 'Lista de Celulares' },
  { id: 'filhos', descricao: 'Lista de Filhos' },
  { id: 'telefones', descricao: 'Lista de Telefones' },
  { id: 'pecas', descricao: 'Lista de Peças' }
];
