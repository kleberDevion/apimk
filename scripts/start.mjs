#!/usr/bin/env node
/**
 * API Central MK Solutions — um único script para desenvolvimento, build e produção.
 *
 *   node scripts/start.mjs build           compila o TypeScript para dist/
 *   node scripts/start.mjs build -p 3001   compila e sobe a API na porta escolhida
 *   node scripts/start.mjs dev -p 3001     desenvolvimento com reload na porta escolhida
 *   node scripts/start.mjs start -p 3001   produção a partir de dist/ na porta escolhida
 *
 * A porta fica definida direto nos scripts do package.json (3001). Para rodar, use:
 *   npm run dev     desenvolvimento com reload na porta 3001
 *   npm run build   compila e sobe a API na porta 3001
 *   npm start       produção a partir de dist/ na porta 3001
 *   npm run compile apenas compila para dist/, sem subir o servidor
 *
 * Também dá para sobrescrever a porta pelo terminal, se precisar:
 *   npm run dev -- -p 3002
 *   npm start -- -p 3002
 *
 * Sem -p, usa a variável PORT do ambiente; se ela não existir, usa 3001.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [command, ...args] = process.argv.slice(2);
const commands = new Set(['dev', 'build', 'start']);
const DEFAULT_PORT = 3001;

function usage() {
  console.error('Uso: node scripts/start.mjs <dev|build|start> [-p PORTA]');
  console.error('Exemplos:');
  console.error('  npm run dev -- -p 3001');
  console.error('  npm run build -- -p 3001');
  console.error('  npm start -- -p 3001');
}

if (!commands.has(command)) {
  usage();
  process.exit(1);
}

// -p / --port <número>: escolhe a porta na hora de subir (tem prioridade sobre PORT).
let cliPort = null;
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  let value;

  if (arg === '-p' || arg === '--port') {
    value = args[i + 1];
    i += 1;
  } else if (arg.startsWith('--port=')) {
    value = arg.slice('--port='.length);
  } else if (arg.startsWith('-p=')) {
    value = arg.slice('-p='.length);
  } else if (/^\d+$/.test(arg)) {
    // `npm run dev -p 3001` pode chegar aqui só com o número.
    value = arg;
  } else {
    console.error(`✖ Opção desconhecida: "${arg}".`);
    usage();
    process.exit(1);
  }

  if (!/^\d+$/.test(String(value ?? ''))) {
    console.error(`✖ Porta inválida: "${value ?? ''}". Use um número entre 1 e 65535.`);
    process.exit(1);
  }

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`✖ Porta inválida: "${value}". Use um número entre 1 e 65535.`);
    process.exit(1);
  }

  cliPort = port;
}

function resolvePort() {
  if (cliPort !== null) {
    return cliPort;
  }

  const envPort = process.env.PORT?.trim();
  if (!envPort) {
    return DEFAULT_PORT;
  }

  if (!/^\d+$/.test(envPort) || Number(envPort) < 1 || Number(envPort) > 65535) {
    console.error(`✖ PORT inválida: "${envPort}". Use um número entre 1 e 65535.`);
    process.exit(1);
  }

  return Number(envPort);
}

const tsconfigBin = path.join(root, 'node_modules/typescript/bin/tsc');
const tsNodeDevBin = path.join(root, 'node_modules/ts-node-dev/lib/bin.js');
const serverDist = path.join(root, 'dist/server.js');
const serverSource = path.join(root, 'src/server.ts');

function compile() {
  console.log('▶ Compilando a API (tsc)…');
  const result = spawnSync(process.execPath, [tsconfigBin], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });

  if (result.error) {
    console.error(`✖ Não foi possível executar o TypeScript: ${result.error.message}`);
    process.exit(1);
  }

  if (result.status !== 0) {
    console.error('✖ Falha na compilação. Corrija os erros acima e tente novamente.');
    process.exit(result.status ?? 1);
  }
}

function runServer(entry, entryArgs, port) {
  console.log(`▶ Subindo a API em http://localhost:${port}`);
  const child = spawn(process.execPath, [entry, ...entryArgs], {
    cwd: root,
    stdio: 'inherit',
    env: {...process.env, PORT: String(port)},
  });

  const forward = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };

  process.on('SIGINT', () => forward('SIGINT'));
  process.on('SIGTERM', () => forward('SIGTERM'));
  child.on('exit', (code, signal) => {
    process.exit(signal ? 0 : (code ?? 1));
  });
}

if (command === 'dev') {
  if (!existsSync(serverSource)) {
    console.error('✖ Arquivo src/server.ts não encontrado.');
    process.exit(1);
  }

  const port = resolvePort();
  console.log(`▶ Modo desenvolvimento na porta ${port} (reload automático)`);
  runServer(
    tsNodeDevBin,
    ['--exit-child', '--transpile-only', '--ignore-watch', 'node_modules', 'src/server.ts'],
    port,
  );
} else if (command === 'build') {
  compile();

  // `npm run build` apenas compila. Com `-p`, compila e já sobe a API na porta pedida.
  if (cliPort !== null) {
    const port = resolvePort();
    runServer(serverDist, [], port);
  } else {
    console.log('✔ Build concluído em dist/.');
  }
} else {
  if (!existsSync(serverDist)) {
    console.error('✖ Build não encontrado em dist/server.js. Rode primeiro: npm run build');
    process.exit(1);
  }

  const port = resolvePort();
  runServer(serverDist, [], port);
}
