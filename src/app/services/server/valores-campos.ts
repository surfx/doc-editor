import { MUNICIPIOS, UNIDADES, USUARIOS, USUARIO_LOGADO } from '../data/organizacao.data.ts';
import type { Pessoa } from '../models/pessoa.model.ts';
import type { Procedimento } from '../models/procedimento.model.ts';

export type ValoresCampos = Record<string, string>;

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

const doisDigitos = (n: number): string => String(n).padStart(2, '0');
const formatarData = (d: Date): string => `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}/${d.getFullYear()}`;
const formatarHora = (d: Date): string => `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;

/** Mesmo tratamento de RelatoHistoricoConverter: o relato entra no meio do texto da peça, sem parágrafos */
export const converterRelatoParaPeca = (relato: string): string => relato
  .replace(/<p[^>]*>/g, '<p>')
  .replace('<p>', '')
  .replace(/<p>\s?<br\s?\/?>\s?<\/p>/g, '<br/>')
  .replaceAll('<p>', '<br/>')
  .replaceAll('</p>', '');

const unidadePorUuid = (uuid: string) => UNIDADES.find((u) => u.uuid === uuid);
const usuarioPorCpf = (cpf: string) => USUARIOS.find((u) => u.identificador === cpf);

/** Valores dos campos de nível procedimento (Dados do Registro, Informações gerais, Responsáveis, Identificadores) */
export const valoresDoProcedimento = (procedimento: Procedimento, agora = new Date()): ValoresCampos => {
  const registro = new Date(procedimento.dataHoraRegistro);
  const unidadeRegistro = unidadePorUuid(procedimento.idUnidadeRegistro);
  const unidadeAfeto = unidadePorUuid(procedimento.idUnidadeAfeto);
  const unidadeUsuario = USUARIO_LOGADO.unidade;
  const relato = procedimento.relatoHistorico[0]?.relato ?? '';
  return {
    NRO_REGISTRO: String(procedimento.numeroRegistro),
    ANO_REGISTRO: String(procedimento.anoRegistro),
    DP_REGISTRO: unidadeRegistro?.nome ?? '',
    DP_AFETO: unidadeAfeto?.nome ?? '',
    NOME_DP_AFETO: unidadeAfeto?.nome ?? '',
    MUNICIPIO_UNIDADE_REGISTRO: unidadeRegistro?.municipio.nome ?? '',
    MUNICIPIO_UNIDADE_AFETO: unidadeAfeto?.municipio.nome ?? '',
    UF_SIGLA_UNIDADE_REGISTRO: unidadeRegistro?.uf.sigla ?? '',
    UF_SIGLA_UNIDADE_AFETO: unidadeAfeto?.uf.sigla ?? '',
    UF_UNIDADE_REGISTRO: unidadeRegistro?.uf.nome ?? '',
    UF_UNIDADE_AFETO: unidadeAfeto?.uf.nome ?? '',
    DATA_REGISTRO: formatarData(registro),
    HORA_REGISTRO: formatarHora(registro),
    DIA_REGISTRO: doisDigitos(registro.getDate()),
    MES_REGISTRO: doisDigitos(registro.getMonth() + 1),
    MES_REGISTRO_EXTENSO: MESES[registro.getMonth()],
    NM_DELEG_AFETO: usuarioPorCpf(procedimento.delegado)?.nome ?? '',
    DELEGADO_RESPONSAVEL: usuarioPorCpf(procedimento.delegado)?.nome ?? '',
    NM_ESCRIVAO: usuarioPorCpf(procedimento.escrivao)?.nome ?? '',
    SITUACAO_PROCEDIMENTO: procedimento.situacaoAtual,
    PROCEDIMENTO_SIGILOSO: procedimento.sigiloso ? 'Sim' : 'Não',
    RELATO_HISTORICO: converterRelatoParaPeca(relato),
    DATA_IMPRESSAO: formatarData(agora),
    HORA_IMPRESSAO: formatarHora(agora),
    DIA_IMPRESSAO: doisDigitos(agora.getDate()),
    DIA_SEMANA_IMPRESSAO_EXTENSO: DIAS_SEMANA[agora.getDay()],
    MES_IMPRESSAO_EXTENSO: MESES[agora.getMonth()],
    ANO_IMPRESSAO: String(agora.getFullYear()),
    USUARIO_LOGADO: USUARIO_LOGADO.nome,
    DP_USUARIO: unidadeUsuario.nome,
    MUNICIPIO_DP_USUARIO: unidadeUsuario.municipio.nome
  };
};

/** Valores dos campos do grupo Envolvidos para uma pessoa (repetição de lista) */
export const valoresDaPessoa = (pessoa: Pessoa): ValoresCampos => {
  const fisica = pessoa.pessoaFisica;
  const endereco = pessoa.enderecos[0];
  const naturalidade = MUNICIPIOS.find((m) => m.id === fisica?.idMunicipioNaturalidade);
  const nomeCompleto = fisica ? `${fisica.nomePessoa} ${fisica.sobrenome}`.trim() : pessoa.pessoaJuridica?.razaoSocial ?? '';
  return {
    NOME_COMPLETO_PESSOA: nomeCompleto,
    NUMERO_CPF_PES: fisica?.cpf ? String(fisica.cpf) : '',
    DATA_NASCIMENTO_PESSOA: fisica?.dataNascimento ? formatarData(new Date(`${fisica.dataNascimento}T00:00:00`)) : '',
    NOME_MAE_PESSOA: fisica?.nomeMae ?? '',
    NOME_PAI_PESSOA: fisica?.nomePai ?? '',
    SEXO_PESSOA: fisica?.sexo ?? '',
    IDADE_PESSOA: fisica?.idade ? String(fisica.idade) : '',
    EMAIL: pessoa.email ?? '',
    MUNICIPIO_NATURALIDADE_PES: naturalidade?.nome ?? '',
    UF_NATURALIDADE_PES: fisica?.idUfNaturalidade ?? '',
    LOGRADOURO_PESSOA: endereco?.logradouro ?? '',
    MUNICIPIO_ENDERECO_PESSOA: endereco?.municipio.nome ?? '',
    UF_SIGLA_ENDERECO_PESSOA: endereco?.uf.sigla ?? '',
    CEP_PESSOA: endereco?.cep ?? '',
    DOC_NUMERO: pessoa.listaDocumento[0]?.numero ?? '',
    TELEFONE_NUMERO_PES: pessoa.listaContatos[0]?.telefone ?? ''
  };
};
