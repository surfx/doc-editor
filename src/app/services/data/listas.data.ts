import type { ListaPeca } from '../models/lista-peca.model.ts';
import type { EnumTipoEnvolvimento, TipoEnvolvimento } from '../models/pessoa.model.ts';

export const TIPOS_ENVOLVIMENTO: Record<EnumTipoEnvolvimento, TipoEnvolvimento> = {
  VITIMA: { codigo: 'VIT', descricao: 'Vítima' },
  COMUNICANTE: { codigo: 'COM', descricao: 'Comunicante' },
  SUPOSTO_AUTOR_INFRATOR: { codigo: 'SAI', descricao: 'Autor' },
  TESTEMUNHA: { codigo: 'TES', descricao: 'Testemunha' },
  CONDUTOR: { codigo: 'CON', descricao: 'Condutor' },
  ADVOGADO: { codigo: 'ADV', descricao: 'Advogado' },
  DEFENSOR_PUBLICO: { codigo: 'DEF', descricao: 'Defensor Público' },
  PROMOTOR_JUSTICA: { codigo: 'PJU', descricao: 'Promotor de Justiça' },
  TRADUTOR: { codigo: 'TRA', descricao: 'Tradutor' },
  INTERPRETE: { codigo: 'INT', descricao: 'Intérprete' },
  CONSELHO: { codigo: 'CTU', descricao: 'Conselheiro tutelar' },
  PREPOSTO: { codigo: 'PRE', descricao: 'Preposto' },
  REPRESENTANTE_LEGAL: { codigo: 'REL', descricao: 'Representante Legal' },
  PROCURADOR: { codigo: 'PRO', descricao: 'Procurador' },
  SEM_PARTICIPACAO: { codigo: 'SEM', descricao: 'Sem Participação' },
  DESAPARECIDO: { codigo: 'DES', descricao: 'Desaparecido' },
  LOCALIZADO: { codigo: 'LOC', descricao: 'Localizado' },
  ENVOLVIDO: { codigo: 'ENV', descricao: 'Envolvido' },
  LOCAL_VISTORIA: { codigo: 'LOV', descricao: 'Local da Vistoria' },
  LOCAL_SINISTRO: { codigo: 'LOS', descricao: 'Local do Sinistro' }
};

/** Participação (envolvimento) associada a cada lista por participação de PecaListBindingResolver */
export const ENVOLVIMENTO_DA_LISTA: Record<string, EnumTipoEnvolvimento> = {
  vitimas: 'VITIMA', comunicantes: 'COMUNICANTE', autores: 'SUPOSTO_AUTOR_INFRATOR', testemunhas: 'TESTEMUNHA',
  condutores: 'CONDUTOR', advogados: 'ADVOGADO', defensores: 'DEFENSOR_PUBLICO', promotores: 'PROMOTOR_JUSTICA',
  tradutores: 'TRADUTOR', interpretes: 'INTERPRETE', conselheiros: 'CONSELHO', prepostos: 'PREPOSTO',
  representantes: 'REPRESENTANTE_LEGAL', procuradores: 'PROCURADOR'
};

const lista = (id: string, descricao: string, grupo: string, subgrupo = false, preSelecionavel = false): ListaPeca =>
  ({ id, descricao, grupo, subgrupo, preSelecionavel });

/** Listas de PecaTemplateTipoValorEnum (mesmos ids e descrições do backend) */
export const LISTAS_PECA: ListaPeca[] = [
  lista('enderecos', 'Endereços', 'Endereços'),
  lista('pecas', 'Peças', 'Peças'),
  lista('pessoas', 'Envolvidos', 'Envolvidos', false, true),
  lista('envolvidos', 'Envolvidos', 'Envolvidos', true, true),
  lista('naturezas', 'Naturezas', 'Naturezas'),
  lista('objetos', 'Objetos', 'Objetos', false, true),
  lista('meiosEmpregados', 'Meios Empregados', 'Naturezas'),
  lista('envolvimentos', 'Envolvimentos', 'Envolvidos'),
  lista('filhos', 'Filhos', 'Envolvidos'),
  lista('telefones', 'Telefones', 'Envolvidos'),
  lista('usuarios_uf', 'Usuários da UF', 'Usuários da UF'),
  lista('delegacias_uf', 'Delegacias da UF', 'Delegacias da UF'),
  lista('vitimas', 'Vítimas', 'Envolvidos', true, true),
  lista('comunicantes', 'Comunicante', 'Envolvidos', true, true),
  lista('autores', 'Suposto Autor/infrator', 'Envolvidos', true, true),
  lista('testemunhas', 'Testemunha', 'Envolvidos', true, true),
  lista('condutores', 'Condutor', 'Envolvidos', true, true),
  lista('advogados', 'Advogado', 'Envolvidos', true, true),
  lista('defensores', 'Defensor Público', 'Envolvidos', true, true),
  lista('promotores', 'Promotor de Justiça', 'Envolvidos', true, true),
  lista('tradutores', 'Tradutor', 'Envolvidos', true, true),
  lista('interpretes', 'Intérprete', 'Envolvidos', true, true),
  lista('conselheiros', 'Conselheiro tutelar', 'Envolvidos', true, true),
  lista('prepostos', 'Preposto', 'Envolvidos', true, true),
  lista('representantes', 'Representante Legal', 'Envolvidos', true, true),
  lista('procuradores', 'Procurador', 'Envolvidos', true, true),
  lista('armas', 'Armas', 'Objetos', true, true),
  lista('armasdiversas', 'Armas Diversas', 'Objetos', true, true),
  lista('celulares', 'Celulares', 'Objetos', true, true),
  lista('documentos', 'Documentos', 'Objetos', true, true),
  lista('embarcacoes', 'Embarcações', 'Objetos', true, true),
  lista('drogas', 'Drogas e Produtos Químicos', 'Objetos', true, true),
  lista('moedas', 'Moedas', 'Objetos', true, true),
  lista('municoes', 'Munições', 'Objetos', true, true),
  lista('veiculos', 'Veículos', 'Objetos', true, true)
];
