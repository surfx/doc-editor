import { CAMPOS_EDITOR } from '../data/campos-editor.data.ts';
import { ENVOLVIMENTO_DA_LISTA, LISTAS_PECA, TIPOS_ENVOLVIMENTO } from '../data/listas.data.ts';
import { MUNICIPIOS, UFS, UNIDADES, USUARIOS, USUARIO_LOGADO } from '../data/organizacao.data.ts';
import { PROCEDIMENTO_EXEMPLO } from '../data/procedimento.data.ts';
import type { Procedimento } from '../models/procedimento.model.ts';
import { valoresDaPessoa, valoresDoProcedimento } from './valores-campos.ts';

export interface RespostaApi {
  status: number;
  corpo: unknown;
}

const ok = (corpo: unknown): RespostaApi => ({ status: 200, corpo });
const naoEncontrado = (mensagem: string): RespostaApi => ({ status: 404, corpo: { mensagem } });

const normalizar = (texto: string): string => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const contem = (texto: string, busca: string | null): boolean => !busca || normalizar(texto).includes(normalizar(busca));

const procedimentoPorId = (id: string): Procedimento | undefined => (Number(id) === PROCEDIMENTO_EXEMPLO.id ? PROCEDIMENTO_EXEMPLO : undefined);

const pessoasPorEnvolvimento = (procedimento: Procedimento, idLista: string) => {
  const envolvimento = ENVOLVIMENTO_DA_LISTA[idLista];
  return procedimento.listaPessoa.filter((p) => p.listaOcorrencias.some((o) => o.envolvimento === envolvimento));
};

/** Equivalente ao PecaListBindingResolver: o que cada lista de repetição devolve para o procedimento */
export const resolverLista = (idLista: string, procedimento: Procedimento): unknown[] | undefined => {
  if (ENVOLVIMENTO_DA_LISTA[idLista]) {
    return pessoasPorEnvolvimento(procedimento, idLista);
  }
  const listas: Record<string, () => unknown[]> = {
    // usuarios_uf e delegacias_uf devolvem só os nomes, como o backend
    usuarios_uf: () => USUARIOS.filter((u) => u.ativo).map((u) => u.nome).sort((a, b) => a.localeCompare(b)),
    delegacias_uf: () => UNIDADES.filter((u) => u.ativo).map((u) => u.nome),
    pessoas: () => procedimento.listaPessoa,
    envolvidos: () => procedimento.listaPessoa,
    enderecos: () => procedimento.listaEnderecoProcedimento,
    naturezas: () => procedimento.listaOcorrencia,
    meiosEmpregados: () => procedimento.listaOcorrencia.flatMap((o) => o.meiosEmpregados),
    envolvimentos: () => procedimento.listaPessoa.flatMap((p) => p.listaOcorrencias),
    filhos: () => procedimento.listaPessoa.flatMap((p) => p.listaFilhos),
    telefones: () => procedimento.listaPessoa.flatMap((p) => p.listaContatos),
    objetos: () => procedimento.listaObjeto,
    pecas: () => procedimento.listaPeca,
    armas: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'ARMAS'),
    armasdiversas: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'ARMAS_DIVERSAS'),
    celulares: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'CELULAR'),
    documentos: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'DOCUMENTOS'),
    embarcacoes: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'EMBARCACAO'),
    drogas: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'DROGAS'),
    moedas: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'MOEDA'),
    municoes: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'MUNICAO'),
    veiculos: () => procedimento.listaObjeto.filter((o) => o.subgrupo === 'VEICULOS')
  };
  return listas[idLista]?.();
};

type Rota = (params: string[], consulta: URLSearchParams) => RespostaApi;

const INDICE_ROTAS = [
  'health',
  'modelo-peca-procedimento/camposEditor',
  'modelo-peca-procedimento/listas',
  'tipos-envolvimento',
  'ufs',
  'ufs/{sigla}/municipios',
  'municipios?uf=&q=',
  'unidades?uf=&ativo=&q=',
  'unidades/{id|uuid}',
  'usuarios?ativo=&unidade=&q=',
  'usuarios/logado',
  'usuarios/{cpf}',
  'procedimentos/1',
  'procedimentos/1/relato-historico',
  'procedimentos/1/envolvidos?tipo=',
  'procedimentos/1/enderecos',
  'procedimentos/1/naturezas',
  'procedimentos/1/objetos',
  'procedimentos/1/pecas',
  'procedimentos/1/listas/{idLista}',
  'procedimentos/1/valores',
  'procedimentos/1/envolvidos/{id}/valores'
];

const ROTAS: Array<[RegExp, Rota]> = [
  [/^\/api\/?$/, () => ok({ servico: 'PPE mock', rotas: INDICE_ROTAS.map((rota) => `/api/${rota}`) })],
  [/^\/api\/health$/, () => ok({ status: 'UP' })],

  // campos e listas do gerador de peças (mesmo caminho do ModeloPecaProcedimentoREST)
  [/^\/api\/modelo-peca-procedimento\/camposEditor$/, () => ok(CAMPOS_EDITOR)],
  [/^\/api\/modelo-peca-procedimento\/listas$/, () => ok(LISTAS_PECA)],
  [/^\/api\/tipos-envolvimento$/, () => ok(TIPOS_ENVOLVIMENTO)],

  // organização
  [/^\/api\/ufs$/, () => ok(UFS)],
  [/^\/api\/ufs\/([A-Za-z]{2})\/municipios$/, ([sigla], c) =>
    ok(MUNICIPIOS.filter((m) => m.uf.sigla === sigla.toUpperCase() && contem(m.nome, c.get('q'))))],
  [/^\/api\/municipios$/, (_, c) =>
    ok(MUNICIPIOS.filter((m) => (!c.get('uf') || m.uf.sigla === c.get('uf')!.toUpperCase()) && contem(m.nome, c.get('q'))))],
  [/^\/api\/unidades$/, (_, c) => ok(UNIDADES.filter((u) =>
    (!c.get('uf') || u.uf.sigla === c.get('uf')!.toUpperCase()) && (!c.get('ativo') || String(u.ativo) === c.get('ativo'))
    && contem(`${u.nome} ${u.sigla}`, c.get('q'))))],
  [/^\/api\/unidades\/([^/]+)$/, ([id]) => {
    const unidade = UNIDADES.find((u) => String(u.id) === id || u.uuid === id);
    return unidade ? ok(unidade) : naoEncontrado(`Unidade ${id} não encontrada`);
  }],
  [/^\/api\/usuarios$/, (_, c) => ok(USUARIOS.filter((u) =>
    (!c.get('ativo') || String(u.ativo) === c.get('ativo')) && (!c.get('unidade') || u.uuidVinculos.includes(c.get('unidade')!))
    && contem(u.nome, c.get('q'))))],
  [/^\/api\/usuarios\/logado$/, () => ok(USUARIO_LOGADO)],
  [/^\/api\/usuarios\/([^/]+)$/, ([id]) => {
    const usuario = USUARIOS.find((u) => u.identificador === id);
    return usuario ? ok(usuario) : naoEncontrado(`Usuário ${id} não encontrado`);
  }],

  // procedimento (registro)
  [/^\/api\/procedimentos\/([^/]+)$/, ([id]) => {
    const procedimento = procedimentoPorId(id);
    return procedimento ? ok(procedimento) : naoEncontrado(`Procedimento ${id} não encontrado`);
  }],
  [/^\/api\/procedimentos\/([^/]+)\/relato-historico$/, ([id]) => {
    const procedimento = procedimentoPorId(id);
    return procedimento ? ok(procedimento.relatoHistorico) : naoEncontrado(`Procedimento ${id} não encontrado`);
  }],
  [/^\/api\/procedimentos\/([^/]+)\/valores$/, ([id]) => {
    const procedimento = procedimentoPorId(id);
    return procedimento ? ok(valoresDoProcedimento(procedimento)) : naoEncontrado(`Procedimento ${id} não encontrado`);
  }],
  [/^\/api\/procedimentos\/([^/]+)\/envolvidos\/(\d+)\/valores$/, ([id, idPessoa]) => {
    const pessoa = procedimentoPorId(id)?.listaPessoa.find((p) => p.id === Number(idPessoa));
    return pessoa ? ok(valoresDaPessoa(pessoa)) : naoEncontrado(`Envolvido ${idPessoa} não encontrado`);
  }],
  [/^\/api\/procedimentos\/([^/]+)\/listas\/([A-Za-z_]+)$/, ([id, idLista]) => {
    const procedimento = procedimentoPorId(id);
    const itens = procedimento && resolverLista(idLista, procedimento);
    return itens ? ok(itens) : naoEncontrado(`Lista ${idLista} não encontrada`);
  }]
];

const COLECOES: Record<string, (p: Procedimento) => unknown> = {
  envolvidos: (p) => p.listaPessoa,
  enderecos: (p) => p.listaEnderecoProcedimento,
  naturezas: (p) => p.listaOcorrencia,
  objetos: (p) => p.listaObjeto,
  pecas: (p) => p.listaPeca
};

export const tratarRequisicao = (caminho: string, consulta: URLSearchParams): RespostaApi => {
  const colecao = caminho.match(/^\/api\/procedimentos\/([^/]+)\/(envolvidos|enderecos|naturezas|objetos|pecas)$/);
  if (colecao) {
    const procedimento = procedimentoPorId(colecao[1]);
    if (!procedimento) {
      return naoEncontrado(`Procedimento ${colecao[1]} não encontrado`);
    }
    const itens = COLECOES[colecao[2]](procedimento) as Array<{ listaOcorrencias?: Array<{ envolvimento: string }> }>;
    const tipo = consulta.get('tipo');
    return ok(tipo && colecao[2] === 'envolvidos' ? itens.filter((p) => p.listaOcorrencias?.some((o) => o.envolvimento === tipo)) : itens);
  }
  for (const [padrao, rota] of ROTAS) {
    const encontrado = caminho.match(padrao);
    if (encontrado) {
      return rota(encontrado.slice(1), consulta);
    }
  }
  return naoEncontrado(`Rota ${caminho} não encontrada`);
};
