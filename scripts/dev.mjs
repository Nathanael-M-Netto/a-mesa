import { spawn } from 'node:child_process';

const applications = [
  { name: 'cassino', directory: 'cassino', args: ['run', 'dev', '--', '--port', '3000'] },
  { name: 'fdp', directory: 'FDP', args: ['run', 'dev', '--', '--port', '3001'] },
  { name: 'sem-perdao', directory: 'SEM-PERDAO', args: ['run', 'dev', '--', '--port', '3002'] },
  { name: 'la-corte', directory: 'coup-game', args: ['run', 'dev', '--', '--port', '3003'] },
  { name: 'a-mesa', directory: 'hub', args: ['run', 'dev', '--', '--port', '3100'] },
];

const children = applications.map((application) => {
  const child = spawn('npm', application.args, {
    cwd: new URL(`../${application.directory}/`, import.meta.url),
    env: process.env,
    stdio: 'inherit',
  });
  child.on('exit', (code, signal) => {
    if (code && !signal) console.error(`[${application.name}] encerrou com código ${code}`);
  });
  return child;
});

const stop = () => {
  for (const child of children) if (!child.killed) child.kill('SIGTERM');
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
await Promise.all(children.map((child) => new Promise((resolve) => child.once('exit', resolve))));
