// Sobe o serviço REST local (dados do PPe) e o ng serve juntos; encerrar um derruba o outro.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../../../', import.meta.url));
const servidor = fileURLToPath(new URL('./server/servidor.ts', import.meta.url));
const argumentosNg = process.argv.slice(2);

const processos = [
  spawn(process.execPath, [servidor], { cwd: raiz, stdio: 'inherit' }),
  spawn('npx', ['ng', 'serve', '--proxy-config', 'proxy.conf.json', ...argumentosNg], { cwd: raiz, stdio: 'inherit' })
];

const encerrar = (codigo) => {
  processos.forEach((p) => p.kill());
  process.exit(codigo ?? 0);
};

processos.forEach((p) => p.on('exit', encerrar));
process.on('SIGINT', () => encerrar(0));
process.on('SIGTERM', () => encerrar(0));
