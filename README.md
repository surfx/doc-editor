# DocEditor (Angular v22)

Editor de **documento contínuo (fluxo de texto corrido)** construído em **Angular v22** (Signals, Zoneless, Standalone).

![doc editor](/assets/doc_editor.png)

Diferente de um editor em blocos separados, aqui você digita livremente em uma folha A4 contínua e pode inserir **no meio de qualquer frase**:
- **Campos preenchíveis inline (`input`)** — ex.: *"O representante legal, `[Nome]`, inscrito no CPF `[CPF]`..."*
- **Campos/trechos opcionais inline ou em bloco** — aparecem como botões discretos (`+ Fiador`, `+ Cláusula de Multa`). Ao clicar, expandem para preenchimento; quando ocultos ou vazios, **somem automaticamente** no modo *Visualização Limpa* e na impressão/PDF.
- **Listas (`UL`, `OL`), Tabelas editáveis, Imagens** inseridos diretamente no fluxo do documento.

## Requisitos
- **Node.js**: `^22.22.3 || ^24.15.0 || ^26.0.0`
- **npm**: `>= 10`

## Como rodar
```bash
npm install
npm start
```
Acesse `http://localhost:4200`.

## Edição e formatos

A paginação aguarda a saída do campo editável ou a visualização/impressão. Use Enter para novo parágrafo, Shift+Enter para quebra de linha e o botão de quebra de página para um salto explícito.

O arquivo pode ser salvo como PDF (diálogo de impressão do navegador) ou como JSON, que preserva os campos editáveis.

Para validar, rode `npm ci`, `npm run build` e `npm start`. Clique no meio de textos, espere um segundo e digite; teste Enter e Shift+Enter no meio e no fim de um parágrafo. Salve um PDF e um JSON e reabra o JSON para conferir o resultado.

## Interface em faixa de opções

- **Arquivo:** documento em branco, contrato de exemplo, salvar como PDF (pelo diálogo de impressão do navegador), abrir/salvar JSON e imprimir.
- **Página Inicial:** estilos, fontes, cores, realce, alinhamento, listas, recuos e localizar texto.
- **Inserir / Layout:** tabelas, imagens, links, colunas e quebras de página.
- **Gerador de peças (botões no painel lateral):** campos (do catálogo, abertos, com parágrafo, delegacia/usuário) e áreas (opcional, opcional desmarcada, condicional "se preenchido" e repetição de lista) entram no texto como etiquetas não editáveis. Os metadados ficam em atributos `data-ppe-*` (tipo, argumentos e, nas áreas, um id que liga a etiqueta de início à de fim), sem texto a interpretar; as áreas envolvem o texto selecionado e podem ser aninhadas. Os botões inserem direto no cursor, com nome gerado automaticamente; só campo do sistema (escolha no catálogo) e repetição (escolha da lista) abrem janela. **Gerar Peça** pede os valores e substitui o modelo pela peça pronta (Ctrl+Z volta ao modelo); **Exportar modelo** baixa o HTML com as marcações de texto do backend do PPE (`{{CAMPO:id}}`, `{{OPCIONAL:x}}…{{FIM_OPCIONAL}}` etc.). Catálogo em `utils/peca-catalog.ts`, motor em `utils/peca-tokens.ts`, janelas em `peca-dialogs/`.
- **Exibir:** leitura, JSON, painel do projeto e zoom de 50% a 150% pela barra inferior.
- **Painel lateral:** inserção de campos inline e opcionais e, abaixo, o gerador de peças (sempre visível, exceto na visualização JSON).
- **Cabeçalho e rodapé:** clique duas vezes na área para editar, com botões para inserir número da página e total de páginas (valem para todas as folhas e vão no PDF e no JSON).

Os componentes visuais são Angular e CSS do projeto, sem pacote de interface pago ou dependência nova. O Angular tem licença MIT; preserve os avisos das dependências ao distribuir. Os documentos são processados no navegador, sem coautoria, armazenamento em nuvem ou integração com Microsoft 365.

Para customização, altere as guias e comandos em `src/app/document-editor/toolbar/document-toolbar.ts`/`.html`, os ícones em `icons/app-icon.ts`, a barra inferior em `status/document-status.ts`, os menus/barras flutuantes em `floating-toolbars/`, os modais em `modal-dialog/`, os utilitários em `utils/` (comandos de edição isolados em `utils/rich-text.ts`) e a integração em `document-editor/document-editor.ts`. O template do editor está em `document-editor/document-editor.html`; `app.component.ts` é apenas a página que hospeda o componente `<app-document-editor>`.

Para testar, execute `npm ci`, `npm run build` e `npm start`. Confira o cursor, Enter, Shift+Enter, formatação com seleção, busca, zoom, PDF/JSON e impressão.

## Serviço REST local (dados do PPe)

`npm start` sobe, junto com o `ng serve`, um serviço REST (`src/app/services/server`, Node sem dependências extras, porta `3000`, ajustável por `PPE_MOCK_PORT` — se mudar, ajuste também o `proxy.conf.json`). O `ng serve` repassa `/api/*` a ele pelo proxy. Os modelos (`services/models/*.model.ts`) espelham as entidades/POJOs Java do `sinespppe-src` e o cliente Angular é o `PpeApiService` (`services/client`).

| Rota (`GET /api/...`) | Retorno |
| --- | --- |
| `modelo-peca-procedimento/camposEditor` | Catálogo de campos por grupo (`CampoEditorDTO`), gerado do Java por `npm run gerar:campos` |
| `modelo-peca-procedimento/listas` | Listas de repetição (`PecaTemplateTipoValorEnum`) |
| `ufs`, `ufs/{sigla}/municipios`, `municipios?uf=&q=` | UF e municípios |
| `unidades?uf=&ativo=&q=`, `unidades/{id\|uuid}` | Delegacias/unidades (`Unidade`) |
| `usuarios?ativo=&unidade=&q=`, `usuarios/{cpf}`, `usuarios/logado` | Usuários (`DadosMinimosUsuarioComMatricula`, `UsuarioInfo`) |
| `tipos-envolvimento` | `EnumTipoEnvolvimento` |
| `procedimentos/1` (+ `/relato-historico`, `/envolvidos?tipo=`, `/enderecos`, `/naturezas`, `/objetos`, `/pecas`) | Registro de exemplo e suas coleções |
| `procedimentos/1/listas/{idLista}` | Itens de cada lista como no `PecaListBindingResolver` (`usuarios_uf`/`delegacias_uf` devolvem só nomes) |
| `procedimentos/1/valores`, `procedimentos/1/envolvidos/{id}/valores` | Valores dos campos `{{CAMPO:id}}` (inclui `RELATO_HISTORICO` tratado como no backend) |

Os dados de exemplo ficam em `services/data`. `npm run start:api` sobe só o serviço e `npm run check:services` confere os tipos.

O gerador de peças consome esse serviço (`document-editor/utils/peca-catalog.service.ts`): os diálogos "Inserir campo" e "Repetição de lista" usam `camposEditor` e `listas`, e "Gerar peça" preenche os campos `{{CAMPO:id}}` com `procedimentos/1/valores` e repete cada lista (`REPETICAO`) pelos itens de `procedimentos/1/listas/{id}`, com os valores de cada envolvido. Sem o serviço, o editor usa o catálogo local e gera a peça sem dados.
