// Which outside servers does Codex contact, with a given configuration?
//
//   node verify/codex.mjs --bin <codex.exe> [key=value ...]
//
//   --bin <path>   the Codex program itself, not codex.cmd (see CHATGPT.md for where it is)
//   key=value      setting for this run only, for example analytics.enabled=false
//
// Nothing leaves the computer. Codex starts with an empty home folder and without an account. A local
// proxy notes the name of each server it asks for, and refuses. The "model" is a local stand-in.
// So the result shows who is contacted, not what would be sent, and not what happens after signing in.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const at = args.indexOf('--bin');
const [, bin] = at < 0 ? [] : args.splice(at, 2);
if (!bin || args.some(a => !a.includes('='))) {
  console.error('usage: node verify/codex.mjs --bin <codex.exe> [key=value ...]');
  process.exit(2);
}

const asked = new Map();
const note = host => asked.set(host, (asked.get(host) ?? 0) + 1);
const proxy = http.createServer((req, res) => { note(new URL(req.url, 'http://direct').host); res.writeHead(502).end(); });
proxy.on('connect', (req, socket) => {
  note(req.url.replace(/:443$/, ''));
  socket.on('error', () => {});
  socket.end('HTTP/1.1 502 Refused\r\n\r\n');
});

let answers = 0;
const model = http.createServer((req, res) => {
  req.resume().on('end', () => {
    if (!req.url.endsWith('/responses')) return void res.writeHead(404).end();
    answers++;
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    send('response.created', { response: { id: 'r1' } });
    send('response.output_item.done', { output_index: 0, item: { type: 'message', role: 'assistant', id: 'm1', content: [{ type: 'output_text', text: 'ok' }] } });
    send('response.completed', { response: { id: 'r1', usage: { input_tokens: 1, input_tokens_details: null, output_tokens: 1, output_tokens_details: null, total_tokens: 2 } } });
    res.end();
  });
});
const listen = server => new Promise(done => server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)));
const proxyUrl = await listen(proxy);
const modelUrl = await listen(model);

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-check-'));
const env = { ...process.env, CODEX_HOME: root };
for (const name of ['HTTPS_PROXY', 'HTTP_PROXY', 'ALL_PROXY']) env[name] = env[name.toLowerCase()] = proxyUrl;
env.NO_PROXY = env.no_proxy = '127.0.0.1,localhost';
delete env.OPENAI_API_KEY;
delete env.CODEX_API_KEY;

const settings = [
  'model="test"', 'model_provider="local"', 'model_providers.local.name="local"',
  `model_providers.local.base_url="${modelUrl}/v1"`, 'model_providers.local.wire_api="responses"', ...args,
].flatMap(s => ['-c', s]);
const child = spawn(bin, ['exec', ...settings, '--skip-git-repo-check', '-s', 'read-only', 'Reply OK'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let output = '';
for (const stream of [child.stdout, child.stderr]) stream.on('data', d => { output += d; });
const timer = setTimeout(() => child.kill(), 60000);
const code = await new Promise(done => { child.on('exit', done); child.on('error', e => { output += e; done('no start'); }); });
clearTimeout(timer);
await new Promise(done => setTimeout(done, 1000)); // requests that are still on their way

console.log(`settings:  ${args.join('  ') || 'default'}`);
console.log(`contacted: ${[...asked].map(([host, n]) => (n > 1 ? `${host} (${n})` : host)).join(', ') || 'nobody'}`);
// Without an answer from the stand-in, Codex stopped early, and an empty list would prove nothing.
if (code !== 0 || !answers) console.log(`INCONCLUSIVE: exit ${code}, ${answers} answers\n${output.slice(-800)}`);
fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
process.exit(code === 0 && answers ? 0 : 1);
