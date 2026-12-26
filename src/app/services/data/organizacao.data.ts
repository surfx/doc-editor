import type { DadosMinimosUsuarioComMatricula, Municipio, Uf, Unidade, UsuarioInfo } from '../models/organizacao.model.ts';

const UFS_BRASIL: Array<[string, string, string]> = [
  ['12', 'AC', 'Acre'], ['27', 'AL', 'Alagoas'], ['16', 'AP', 'Amapá'], ['13', 'AM', 'Amazonas'], ['29', 'BA', 'Bahia'],
  ['23', 'CE', 'Ceará'], ['53', 'DF', 'Distrito Federal'], ['32', 'ES', 'Espírito Santo'], ['52', 'GO', 'Goiás'],
  ['21', 'MA', 'Maranhão'], ['51', 'MT', 'Mato Grosso'], ['50', 'MS', 'Mato Grosso do Sul'], ['31', 'MG', 'Minas Gerais'],
  ['15', 'PA', 'Pará'], ['25', 'PB', 'Paraíba'], ['41', 'PR', 'Paraná'], ['26', 'PE', 'Pernambuco'], ['22', 'PI', 'Piauí'],
  ['33', 'RJ', 'Rio de Janeiro'], ['24', 'RN', 'Rio Grande do Norte'], ['43', 'RS', 'Rio Grande do Sul'],
  ['11', 'RO', 'Rondônia'], ['14', 'RR', 'Roraima'], ['42', 'SC', 'Santa Catarina'], ['35', 'SP', 'São Paulo'],
  ['28', 'SE', 'Sergipe'], ['17', 'TO', 'Tocantins']
];

export const UFS: Uf[] = UFS_BRASIL.map(([id, sigla, nome]) => ({ id, sigla, nome }));

const ufPorSigla = (sigla: string): Uf => UFS.find((uf) => uf.sigla === sigla)!;

const MUNICIPIOS_BASE: Array<[number, string, string]> = [
  [5300108, 'Brasília', 'DF'], [5208707, 'Goiânia', 'GO'], [5201405, 'Aparecida de Goiânia', 'GO'],
  [3550308, 'São Paulo', 'SP'], [3509502, 'Campinas', 'SP'], [3304557, 'Rio de Janeiro', 'RJ'],
  [3106200, 'Belo Horizonte', 'MG'], [4106902, 'Curitiba', 'PR'], [4314902, 'Porto Alegre', 'RS'],
  [2927408, 'Salvador', 'BA'], [2304400, 'Fortaleza', 'CE'], [2611606, 'Recife', 'PE']
];

export const MUNICIPIOS: Municipio[] = MUNICIPIOS_BASE.map(([id, nome, sigla]) => ({
  id, nome, uf: ufPorSigla(sigla), label: `${nome} - ${sigla}`
}));

const municipio = (id: number): Municipio => MUNICIPIOS.find((m) => m.id === id)!;

const novaUnidade = (id: number, sigla: string, nome: string, idMunicipio: number, extra: Partial<Unidade> = {}): Unidade => {
  const mun = municipio(idMunicipio);
  return {
    id, uuid: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`, sigla, nome, municipio: mun, uf: mun.uf,
    nomeComMunicipio: `${mun.nome} - ${nome}`, ativo: true, unidadePPe: true, idInstituicao: 1, idOrgao: 1, delegaciaVirtual: null,
    ...extra
  };
};

export const UNIDADES: Unidade[] = [
  novaUnidade(1, '1ª DP', '1ª Delegacia de Polícia', 5300108),
  novaUnidade(2, '2ª DP', '2ª Delegacia de Polícia', 5300108),
  novaUnidade(3, 'DEAM', 'Delegacia Especial de Atendimento à Mulher', 5300108),
  novaUnidade(4, 'DV-DF', 'Delegacia Virtual', 5300108, { delegaciaVirtual: true }),
  novaUnidade(5, '1ª DP GO', '1ª Delegacia de Polícia de Goiânia', 5208707),
  novaUnidade(6, 'DEIC', 'Delegacia Estadual de Investigações Criminais', 5208707),
  novaUnidade(7, '10º DP SP', '10º Distrito Policial', 3550308),
  novaUnidade(8, 'DP Extinta', 'Delegacia Desativada', 5300108, { ativo: false })
];

const novoUsuario = (identificador: string, nome: string, cargo: string, funcao: string, matricula: string, unidade: Unidade,
  ativo = true): DadosMinimosUsuarioComMatricula => ({
  identificador, nome, nomeComposto: `${nome} (${matricula})`, nomeCargo: cargo, nomeFuncao: funcao, matricula,
  uuidVinculos: [unidade.uuid], ativo, vinculo: unidade
});

export const USUARIOS: DadosMinimosUsuarioComMatricula[] = [
  novoUsuario('11111111111', 'Ana Paula Ribeiro', 'Delegado de Polícia', 'Delegado Titular', '100001', UNIDADES[0]),
  novoUsuario('22222222222', 'Carlos Eduardo Lima', 'Escrivão de Polícia', 'Escrivão', '100002', UNIDADES[0]),
  novoUsuario('33333333333', 'Marina Souza Alves', 'Agente de Polícia', 'Agente', '100003', UNIDADES[1]),
  novoUsuario('44444444444', 'Roberto Nunes Prado', 'Delegado de Polícia', 'Delegado Adjunto', '100004', UNIDADES[2]),
  novoUsuario('55555555555', 'Juliana Mendes Costa', 'Escrivão de Polícia', 'Escrivão', '100005', UNIDADES[4]),
  novoUsuario('66666666666', 'Paulo Henrique Matos', 'Agente de Polícia', 'Agente', '100006', UNIDADES[0], false)
];

export const USUARIO_LOGADO: UsuarioInfo = {
  identificacao: USUARIOS[0].identificador,
  nome: USUARIOS[0].nome,
  email: 'ana.ribeiro@exemplo.gov.br',
  foto: null,
  matricula: USUARIOS[0].matricula,
  estrangeiro: false,
  nomeCargo: USUARIOS[0].nomeCargo,
  nomeFuncao: USUARIOS[0].nomeFuncao,
  externo: false,
  unidade: UNIDADES[0]
};
