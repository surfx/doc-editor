import { createServer } from 'node:http';
import { tratarRequisicao } from './rotas.ts';

const PORTA = Number(process.env['PPE_MOCK_PORT'] ?? 3000);

const CABECALHOS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

const servidor = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CABECALHOS).end();
    return;
  }
  if (req.method !== 'GET') {
    res.writeHead(405, CABECALHOS).end(JSON.stringify({ mensagem: 'Somente GET é suportado pelo serviço de dados local' }));
    return;
  }
  const { status, corpo } = tratarRequisicao(url.pathname.replace(/\/+$/, '') || '/', url.searchParams);
  res.writeHead(status, CABECALHOS).end(JSON.stringify(corpo));
});

servidor.listen(PORTA, () => {
  console.log(`--------------------------`);
  console.log(`Serviço REST local (dados do PPe) em http://localhost:${PORTA}/api`);
  console.log(`--------------------------`);
});
