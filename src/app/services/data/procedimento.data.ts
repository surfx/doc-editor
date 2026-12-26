import type { Endereco, EnumTipoEnvolvimento, Pessoa, PessoaFisica } from '../models/pessoa.model.ts';
import type { Procedimento } from '../models/procedimento.model.ts';
import { MUNICIPIOS, UNIDADES, USUARIOS } from './organizacao.data.ts';

const brasilia = MUNICIPIOS[0];

const novoEndereco = (id: number, logradouro: string, numero: string, bairro: string, cep: string): Endereco => ({
  id, logradouro, numero, complemento: null, nomeBairro: bairro, cep, latitudeLongitude: null, tipo: 'RESIDENCIAL', principal: true,
  municipio: brasilia, uf: brasilia.uf, idPais: 1
});

const pessoaFisica = (id: number, nome: string, sobrenome: string, cpf: number, nascimento: string, sexo: string,
  extra: Partial<PessoaFisica> = {}): PessoaFisica => ({
  id, cpf, nomePessoa: nome, sobrenome, nomeSocial: null, alcunha: null, nomeMae: 'Maria das Dores', nomePai: 'José Carlos',
  dataNascimento: nascimento, idade: new Date().getFullYear() - Number(nascimento.slice(0, 4)), idadeAproximada: false, sexo,
  estadoCivil: 'SOLTEIRO', escolaridade: 'MEDIO_COMPLETO', racaCor: 'PARDA', idMunicipioNaturalidade: brasilia.id,
  idUfNaturalidade: 'DF', idPaisNacionalidade: 1, idProfissao: null, profissaoOutra: 'Autônomo', situacaoRua: false,
  desconhecido: false, ausente: false, ...extra
});

const novaPessoa = (id: number, envolvimento: EnumTipoEnvolvimento, fisica: PessoaFisica, endereco: Endereco): Pessoa => ({
  id, tipoPessoa: 'F', email: `${fisica.nomePessoa.toLowerCase()}@exemplo.com`, autorizaContato: true, pessoaFisica: fisica,
  pessoaJuridica: null, enderecos: [endereco],
  listaDocumento: [{
    id: id * 10, idTipoDocumento: 1, tipoDocumento: 'RG - Carteira de Identidade', numero: `${id}234567`, orgaoExpedidor: 'SSP/DF',
    dataExpedicao: '2010-05-12', dataValidade: null
  }],
  listaContatos: [{
    id: id * 10, telefone: `6199999${String(id).padStart(4, '0')}`, tipo: 'CELULAR', whatsapp: true, nomeContato: null, email: null
  }],
  listaFilhos: id === 1 ? [{ id: 1, nomeFilho: 'Pedro Santos', dataNascimento: '2015-03-10', idade: 11, sexo: 'M' }] : [],
  listaOcorrencias: [{ id: id * 10, envolvimento, idPessoa: id }]
});

export const PROCEDIMENTO_EXEMPLO: Procedimento = {
  id: 1,
  tipoProcedimento: 'BOC',
  numeroRegistro: 1234,
  anoRegistro: 2026,
  idUnidadeRegistro: UNIDADES[0].uuid,
  idUnidadeAfeto: UNIDADES[0].uuid,
  delegado: USUARIOS[0].identificador,
  escrivao: USUARIOS[1].identificador,
  situacaoAtual: 'EM_ANDAMENTO',
  dataHoraRegistro: '2026-03-15T14:30:00-03:00',
  sigiloso: false,
  orgaoOrigem: null,
  relatoHistorico: [{
    id: 1,
    relato: '<p>Segundo relato do comunicante, por volta das 14h do dia 15/03/2026, o veículo da vítima foi subtraído na via pública.</p>'
      + '<p><br/></p><p>O autor evadiu-se em direção desconhecida.</p>'
  }],
  listaEnderecoProcedimento: [{
    id: 1, dataOcorrencia: '2026-03-15', horaOcorrencia: 1400, dataOcorrenciaFim: null, horaOcorrenciaFim: null,
    periodoOcorrencia: 'TARDE', pontoReferenciaOcorrencia: 'Próximo ao metrô', tipoLocal: 'Via pública', subgrupoLocal: 'Rua',
    descricaoLocalOcorrencia: null, logradouro: 'SQS 308 Bloco A', numero: 'S/N', complemento: null, nomeBairro: 'Asa Sul',
    cep: '70747010', municipio: brasilia, uf: brasilia.uf
  }],
  listaOcorrencia: [{
    id: 1, idNaturezaOcorrencia: 101, naturezaOcorrencia: 'Roubo de veículo', tentativa: false, mariaDaPenha: false,
    traficoPessoa: false, hediondo: false, evento: false, descricaoEvento: null, meiosEmpregados: ['Arma de fogo']
  }],
  listaPessoa: [
    novaPessoa(
        1, 'VITIMA',
        pessoaFisica(1, 'Marcos', 'Santos', 12345678909, '1985-07-20', 'M'),
        novoEndereco(1, 'SQN 112 Bloco B', '201', 'Asa Norte', '70763020')
    ),
    novaPessoa(
        2, 'COMUNICANTE',
        pessoaFisica(2, 'Luciana', 'Oliveira', 98765432100, '1990-01-05', 'F'),
        novoEndereco(2, 'QI 15', '12', 'Lago Sul', '71630150')
    ),
    novaPessoa(
        3, 'SUPOSTO_AUTOR_INFRATOR',
        pessoaFisica(3, 'Desconhecido', 'N/I', 0, '1995-01-01', 'M', { desconhecido: true }),
        novoEndereco(3, 'Não informado', 'S/N', '-', '00000000')
    ),
    novaPessoa(
        4, 'TESTEMUNHA',
        pessoaFisica(4, 'Fernanda', 'Rocha', 45678912355, '1978-11-30', 'F'),
        novoEndereco(4, 'CLN 205 Bloco C', '5', 'Asa Norte', '70843530')
    ),
    novaPessoa(
        5, 'ADVOGADO',
        pessoaFisica(5, 'Ricardo', 'Barros', 32165498700, '1972-04-18', 'M'),
        novoEndereco(5, 'SHIS QL 10', '8', 'Lago Sul', '71630100')
    )
  ],
  listaObjeto: [
    { id: 1, subgrupo: 'VEICULOS', descricao: 'Honda Civic 2020 prata - placa ABC1D23', quantidade: 1, valorEstimado: 95000 },
    { id: 2, subgrupo: 'CELULAR', descricao: 'Smartphone Samsung Galaxy S21', quantidade: 1, valorEstimado: 2500 },
    { id: 3, subgrupo: 'ARMAS', descricao: 'Revólver calibre .38', quantidade: 1, valorEstimado: null }
  ],
  listaPeca: [
    { id: 1, numeroSequencial: 1, tipo: 'OFICIO', titulo: 'Ofício ao Detran' },
    { id: 2, numeroSequencial: 2, tipo: 'TERMO', titulo: 'Termo de declaração' }
  ]
};
