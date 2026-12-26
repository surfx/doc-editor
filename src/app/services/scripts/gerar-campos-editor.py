#!/usr/bin/env python3
"""Gera data/campos-editor.data.ts a partir do código-fonte Java do SINESP PPe (somente leitura).

Uso: python3 gerar-campos-editor.py [raiz do sinespppe-src]
Fontes: TiposValor + conversores (campos calculados) e entidades com @CampoTemplate("ID") + @NomeCampo("descrição").
"""
import json
import os
import re
import sys

RAIZ = sys.argv[1] if len(sys.argv) > 1 else '/mnt/disco_d/projetos/serpro/ppe/sinespppe-src'
PROC = f'{RAIZ}/01-Aplicacao/ppe-build/ppe-procedimento/src/main/java/br/gov/serpro/sinesp/ppe'
TV = f'{PROC}/template/internal/tipovalor'
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'campos-editor.data.ts')

# enum -> (grupoPai, grupo), conforme PecaTipoValorRepository.gerarMapaTiposCampos: DADOS_GERAIS, RESPONSAVEIS_CIENCIA_CUMPRIMENTO e
# IDENTIFICADORES_PECA têm pai nulo (só tipo deferido), então são grupos de topo; ENVOLVIMENTOS/FILHOS/TELEFONES ficam sob Envolvidos
GRUPOS = {
    'PROCEDIMENTO': ('Dados do Registro', 'Dados do Registro'),
    'DADOS_GERAIS': ('Informações gerais', 'Informações gerais'),
    'RESPONSAVEIS_CIENCIA_CUMPRIMENTO': ('Responsáveis', 'Responsáveis'),
    'IDENTIFICADORES_PECA': ('Identificadores Peça', 'Identificadores Peça'),
    'ENDERECOS': ('Endereços', 'Endereços'),
    'PECAS': ('Peças', 'Peças'),
    'PESSOA': ('Envolvidos', 'Envolvidos'),
    'NATUREZA': ('Naturezas', 'Naturezas'),
    'OBJETO': ('Objetos', 'Objetos'),
    'MEIO_EMPREGADO': ('Naturezas', 'Meios Empregados'),
    'ENVOLVIMENTOS': ('Envolvidos', 'Envolvimentos'),
    'FILHOS': ('Envolvidos', 'Filhos'),
    'TELEFONES': ('Envolvidos', 'Telefones'),
}

# entidade -> enum do grupo (campos aninhados herdam o grupo da raiz; Documento só entra pelo Objeto, a lista de documentos de Pessoa é coleção)
ENTIDADES = {
    'Procedimento': 'PROCEDIMENTO', 'EnderecoProcedimento': 'ENDERECOS', 'Pessoa': 'PESSOA', 'PessoaFisica': 'PESSOA',
    'PessoaJuridica': 'PESSOA', 'Documento': 'OBJETO', 'Filho': 'FILHOS', 'PessoaContato': 'TELEFONES',
    'Ocorrencia': 'NATUREZA', 'OcorrenciaPessoa': 'ENVOLVIMENTOS', 'OcorrenciaMeioEmpregado': 'MEIO_EMPREGADO',
    'Objeto': 'OBJETO', 'Peca': 'PECAS',
}

DESCRICOES_DO_CONTEXTO = {
    'NM_DELEG_AFETO': 'Delegado(a) responsável pelo procedimento (aba Dados do Registro)',
    'DELEGADO_RESPONSAVEL': 'Delegado(a) responsável (aba Documentos)',
}

campos = {}


def adicionar(id_, descricao, enum):
    pai, grupo = GRUPOS[enum]
    campos.setdefault(id_, (pai, grupo, id_, descricao))


tv_src = open(f'{TV}/TiposValor.java', encoding='utf-8').read()
for nome, cls, resto in re.findall(r'^\s{4}([A-Z0-9_]+)\(\s*new\s+(\w+)\(([^\n]*)', tv_src, re.M):
    if cls == 'CampoDocumentoSeTipo':
        bloco = tv_src[tv_src.find(f'    {nome}('):]
        m = re.search(r'"([A-Z0-9_]+)",\s*"((?:[^"\\]|\\.)*)"', bloco)
        adicionar(m.group(1), m.group(2), 'PESSOA')
        continue
    arq = f'{TV}/converter/{cls}.java'
    if not os.path.exists(arq):
        continue
    texto = open(arq, encoding='utf-8').read()
    m = re.search(r'super\(\s*"([A-Z0-9_]+)"\s*,\s*("(?:[^"\\]|\\.)*"|[^,]+)\s*,\s*(?:[^,]*?PecaTemplateTipoValorEnum\.(\w+))?', texto, re.S)
    if not m:
        continue
    id_, desc, enum = m.group(1), m.group(2), m.group(3)
    desc = json.loads(desc) if desc.startswith('"') else DESCRICOES_DO_CONTEXTO[id_]
    enum = enum or (re.search(r'PecaTemplateTipoValorEnum\.(\w+)', resto) or [None, 'DADOS_GERAIS'])[1]
    adicionar(id_, desc, enum)

for entidade, enum in ENTIDADES.items():
    arq = f'{PROC}/entity/{entidade}.java'
    if not os.path.exists(arq):
        continue
    texto = open(arq, encoding='utf-8').read()
    for bloco in re.split(r'\n\s*\n', texto):
        campo = re.search(r'@CampoTemplate\(\s*(?:value\s*=\s*)?"([A-Z0-9_]+)"', bloco)
        if not campo or 'ignorar = true' in bloco:
            continue
        nome = re.search(r'@NomeCampo\("((?:[^"\\]|\\.)*)"', bloco)
        atributo = re.search(r'private\s+[\w<>.]+\s+(\w+)\s*(?:=[^;]*)?;', bloco)
        descricao = nome.group(1) if nome else (atributo.group(1) if atributo else campo.group(1))
        adicionar(campo.group(1), descricao, enum)

# "Informações gerais" (DADOS_GERAIS) mantém trechos prontos do PecaTipoValorRepository
snippets = [
    ('À(s) {{CAMPO:HORA_IMPRESSAO}} horas do dia {{CAMPO:DIA_IMPRESSAO}} do mês de {{CAMPO:MES_IMPRESSAO_EXTENSO}} de {{CAMPO:ANO_IMPRESSAO}}',
     'Início de instauração de procedimentos'),
    ('{{CAMPO:MUNICIPIO_UNIDADE_AFETO}}-{{CAMPO:UF_SIGLA_UNIDADE_AFETO}}, {{CAMPO:DIA_IMPRESSAO}} de {{CAMPO:MES_IMPRESSAO_EXTENSO}} de {{CAMPO:ANO_IMPRESSAO}}',
     'Início ou fim de ofícios, memorandos e outros'),
    ('Ao(s) {{CAMPO:DIA_IMPRESSAO_EXTENSO}} dia(s) do mês de  {{CAMPO:MES_IMPRESSAO_EXTENSO}} do ano de {{CAMPO:ANO_IMPRESSAO}}',
     'Início de vários "TERMOS" e "AUTOS"'),
    ('{{CAMPO:NRO_REGISTRO}}/{{CAMPO:ANO_REGISTRO}}-{{CAMPO:DP_REGISTRO}}', 'Número, Ano e Unidade de Registro'),
]
for id_, desc in snippets:
    campos[id_] = ('Informações gerais', 'Informações gerais', id_, desc)

grupos = {}
for pai, grupo, id_, desc in campos.values():
    grupos.setdefault(pai, []).append({'grupoPai': pai, 'grupo': grupo, 'id': id_, 'descricao': desc})


def chave(c):
    return (c['grupoPai'] != c['grupo'], c['grupo'], c['descricao'])


mapa = {pai: sorted(lista, key=chave) for pai, lista in sorted(grupos.items())}
with open(SAIDA, 'w', encoding='utf-8') as f:
    f.write("import type { CampoEditorDTO } from '../models/campo-editor.model';\n\n")
    f.write('/** Gerado por scripts/gerar-campos-editor.py a partir do código Java do PPe; não editar à mão. */\n')
    f.write('export const CAMPOS_EDITOR: Record<string, CampoEditorDTO[]> = ')
    f.write(json.dumps(mapa, ensure_ascii=False, indent=2).replace('"grupoPai"', 'grupoPai').replace('"grupo"', 'grupo')
            .replace('"id"', 'id').replace('"descricao"', 'descricao'))
    f.write(';\n')
print({k: len(v) for k, v in mapa.items()}, sum(len(v) for v in mapa.values()))
