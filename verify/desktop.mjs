// Read-only checks of the Claude Desktop app. Changes nothing, sends nothing, needs no packages.
//
//   node verify/desktop.mjs contacts [--data <folder>]  when did the app last get an answer from each collector?
//   node verify/desktop.mjs code [--app <folder>]       which collectors do the installed files contain?
//   node verify/desktop.mjs netlog <file> [--list]      which collectors does a recording made by the app contain?
//
//   --data <folder>  the app's data folder, or a profile folder of Chrome (the app's is found automatically on Windows)
//   --app <folder>   the folder with app.asar (found automatically on Windows)
//   --list           also print the other requests, with ids masked. They can name sites and
//                    connectors you use: check the output before you share it.
//
// Without --list the output contains no ids, no paths and no addresses other than the ones below.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const [command, ...rest] = process.argv.slice(2);
const option = name => { const i = rest.indexOf(name); return i < 0 ? undefined : rest[i + 1]; };
const fail = message => { console.error(message); process.exit(2); };
const row = (...cells) => console.log('  ' + cells.map(([text, width]) => (width < 0 ? String(text).padStart(-width) : String(text).padEnd(width))).join('  ').trimEnd());

// Collectors: services whose purpose is to report about you, your device or your usage.
const COLLECTORS = [
  ['Sift', ['s-cdn.anthropic.com']],
  ['Sift, other names', ['hexagon-analytics.com', 'cdn.sift.com', 'cdn.siftscience.com']],
  ['Datadog, directly', ['browser-intake-us5-datadoghq.com']],
  ['Sentry, directly', ['o1158394.ingest.us.sentry.io']],
  ['Segment', ['a-api.anthropic.com', 'a-cdn.anthropic.com']],
  ['Advertising frame', ['a.claude.ai']],
  ['Advertising networks', ['www.googletagmanager.com', 'www.googleadservices.com', 'googleads.g.doubleclick.net', 'ad.doubleclick.net', 'connect.facebook.net', 'www.facebook.com', 'analytics.tiktok.com', 'www.redditstatic.com', 'alb.reddit.com', 'bat.bing.com', 'px.ads.linkedin.com', 'snap.licdn.com', 'js.hs-scripts.com']],
];

// contacts: Chromium notes two things about the servers it talks to. "Network Persistent State" lists
// their names. "TransportSecurity" keeps, under a hash of the name, the time of the last answer that
// carried an HSTS header. So we can only ask about names we already know, which is all we need.
function contacts() {
  const { APPDATA, LOCALAPPDATA } = process.env;
  const network = folder => [path.join(folder, 'Network'), folder].find(d => fs.existsSync(path.join(d, 'TransportSecurity')));
  const packages = LOCALAPPDATA ? path.join(LOCALAPPDATA, 'Packages') : '';
  const candidates = option('--data') ? [option('--data')] : [
    APPDATA && path.join(APPDATA, 'Claude'),
    LOCALAPPDATA && path.join(LOCALAPPDATA, 'Claude-Data'),
    ...(fs.existsSync(packages) ? fs.readdirSync(packages).filter(n => n.startsWith('Claude_')).map(n => path.join(packages, n, 'LocalCache', 'Roaming', 'Claude')) : []),
  ].filter(Boolean);
  const written = d => fs.statSync(path.join(d, 'TransportSecurity')).mtimeMs;
  const dir = candidates.map(network).filter(Boolean).sort((a, b) => written(b) - written(a))[0];
  if (!dir) fail('No network files found. Pass the data folder of the app with --data.');

  const json = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  const answers = new Map(json('TransportSecurity').sts.map(e => [e.host, e.sts_observed]));
  const servers = new Set((json('Network Persistent State').net?.http_server_properties?.servers ?? []).map(s => new URL(s.server).hostname));
  const hash = host => createHash('sha256').update(Buffer.concat([...host.split('.').flatMap(p => [Buffer.from([p.length]), Buffer.from(p)]), Buffer.from([0])])).digest('base64');
  const date = seconds => new Date(seconds * 1000).toLocaleString('sv-SE').slice(0, 16);
  const last = host => { const t = answers.get(hash(host)); return t ? date(t) : '-'; };

  console.log(`Network records written on ${date(written(dir) / 1000)}, with a list of ${servers.size} servers\n`);
  row(['Collector', 21], ['Address', 34], ['In the list', 11], ['Last answer', 16]);
  for (const [name, hosts] of COLLECTORS) {
    // Many advertising networks: name only those with a trace, and count the rest.
    const shown = hosts.length > 3 ? hosts.filter(h => servers.has(h) || last(h) !== '-') : hosts;
    for (const h of shown) row([name, 21], [h, 34], [servers.has(h) ? 'yes' : 'no', 11], [last(h), 16]);
    if (shown.length < hosts.length) row([name, 21], [`${hosts.length - shown.length} of ${hosts.length} addresses`, 34], ['no', 11], ['-', 16]);
  }
  row(['(control)', 21], ['claude.ai', 34], [servers.has('claude.ai') ? 'yes' : 'no', 11], [last('claude.ai'), 16]);
  console.log('\nThe list keeps old names for weeks, so the last answer is what shows whether a block works.');
  console.log('"-" means no record. Servers that send no HSTS header never get a time: look at both columns.');
}

// code: count how often known names occur in the files the app ships. The archives are not compressed,
// so a plain search finds every occurrence. A zero only speaks for these files: with a personal account
// the window loads newer code from the website.
const MARKERS = [
  ['Checks that Anthropic has removed', [
    ['Umber Finch', ['umber-finch', 'umber_finch', 'umberFinch', 'UmberFinch', 'Umber Finch']],
    ['Umber Finch: its server flag', ['4002574122']],
    ['Umber Finch: its address', ['device_check_token']],
    ['Glistening Summit', ['glistening-summit', 'glistening_summit', 'glisteningSummit', 'GlisteningSummit']],
    ['Sentry, directly', ['o1158394.ingest']],
  ]],
  ['Collectors and other checks', [
    ['Sift', ['s-cdn.anthropic.com']],
    ['Analytics', ['/api/event_logging/']],
    ['Segment', ['a-api.anthropic.com', 'a-cdn.anthropic.com']],
    ['Datadog, through the site', ['/api/v2/rum']],
    ['Datadog, directly', ['browser-intake-us5-datadoghq.com']],
    ['Mojito', ['/api/mojito/']],
    ['Advertising frame', ['isolated-segment.html']],
    ['Crash and error reports', ['/api/landfill/']],
    ['Address check in the browser', ['url_hash_check']],
  ]],
];
// Windows functions and names that the published analyses of Umber Finch give for its device survey, and
// one name that is still there (the key for a linked computer) to show that the search itself works.
const NATIVE_CONTROL = 'PCP_PLATFORM_TYPE';
const NATIVE = ['Tbsi_GetDeviceInfo', 'PCP_EKPUB', 'GetSystemFirmwareTable', 'WscGetSecurityProviderHealth', 'NetGetAadJoinInformation', 'SLIsGenuineLocal', 'wine_get_version'];

function code() {
  let app = option('--app');
  if (!app && process.platform === 'win32') {
    const root = execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-AppxPackage -Name Claude).InstallLocation'], { encoding: 'utf8' }).trim();
    if (root) app = path.join(root, 'app', 'resources');
  }
  if (!app || !fs.existsSync(path.join(app, 'app.asar'))) fail('app.asar not found. Pass its folder with --app.');

  const count = (data, needle) => { let n = 0; for (let i = data.indexOf(needle); i >= 0; i = data.indexOf(needle, i + needle.length)) n++; return n; };
  const archives = ['app.asar', 'ion-dist.asar'].map(name => {
    const data = fs.existsSync(path.join(app, name)) ? fs.readFileSync(path.join(app, name)) : Buffer.alloc(0);
    return { name, data, sha: createHash('sha256').update(data).digest('hex') };
  });
  const version = archives[0].data.toString('latin1').match(/"name":\s*"@ant\/desktop"[^{}]{0,400}?"version":\s*"([\d.]+)"/)?.[1];
  console.log(`Claude Desktop ${version ?? '(version not found)'}`);
  for (const a of archives) console.log(`  ${a.name.padEnd(14)} ${a.data.length} bytes, SHA-256 ${a.sha}`);

  console.log('\nOccurrences in app.asar (the app) and in ion-dist.asar (its own copy of the website):');
  for (const [title, markers] of MARKERS) {
    console.log(`\n${title}`);
    for (const [name, needles] of markers) row([name, 30], ...archives.map(a => [needles.reduce((n, s) => n + count(a.data, s), 0), -5]));
  }

  const natives = fs.readdirSync(app, { recursive: true }).filter(f => /\.(node|dll|exe)$/i.test(f));
  const found = [];
  let control = false;
  for (const f of natives) {
    const data = fs.readFileSync(path.join(app, f));
    const has = name => data.includes(name) || data.includes(Buffer.from(name, 'utf16le'));
    control ||= has(NATIVE_CONTROL);
    for (const name of NATIVE) if (has(name)) found.push(`${name} in ${path.basename(f)}`);
  }
  console.log(`\nNative files: ${natives.length}`);
  row(['Umber Finch device survey', 30], [`${found.length} of ${NATIVE.length} names${found.length ? ': ' + found.join(', ') : ''}`, 0]);
  row(['(control)', 30], [control ? 'found' : 'NOT FOUND: do not rely on the line above', 0]);
}

// netlog: summarize a recording from the app's menu (Help > Troubleshooting > Record Net Log).
const claude = u => /(^|\.)(claude\.ai|claude\.com|anthropic\.com)$/.test(u.hostname);
const REQUESTS = [
  ...COLLECTORS.map(([name, hosts]) => [name, u => hosts.includes(u.hostname)]),
  ['Analytics', u => claude(u) && u.pathname.includes('/event_logging/')],
  ['Datadog, through the site', u => claude(u) && u.pathname.startsWith('/api/v2/rum')],
  ['Mojito', u => claude(u) && u.pathname.startsWith('/api/mojito/')],
  ['Crash reports', u => claude(u) && u.pathname.startsWith('/api/landfill/')],
];

function netlog() {
  const file = rest.find(a => !a.startsWith('--')) ?? fail('usage: node verify/desktop.mjs netlog <file> [--list]');
  const { constants, events } = JSON.parse(fs.readFileSync(file, 'utf8'));
  const types = constants?.logEventTypes ?? fail(`Not a network recording: ${path.basename(file)}`);
  const requests = new Map(); // one entry per request; a redirect overwrites nothing, it adds an address
  const failed = new Set();
  for (const e of events) {
    if (e.type === types.URL_REQUEST_START_JOB && e.params?.url) requests.set(`${e.source.id} ${e.params.url}`, { id: e.source.id, url: new URL(e.params.url) });
    if (e.params?.net_error < 0 && e.source.type === constants.logSourceType.URL_REQUEST) failed.add(e.source.id);
  }
  const web = [...requests.values()].filter(r => /^(https?|wss?):$/.test(r.url.protocol));
  const times = events.map(e => +e.time);
  console.log(`Recording of ${Math.round((Math.max(...times) - Math.min(...times)) / 1000)} seconds: ${web.length} requests to ${new Set(web.map(r => r.url.hostname)).size} servers\n`);
  row(['Collector', 26], ['Requests', -8], ['Failed', -6]);
  const other = web.filter(r => !REQUESTS.some(([, is]) => is(r.url)));
  for (const [name, is] of REQUESTS) {
    const hits = web.filter(r => is(r.url));
    row([name, 26], [hits.length, -8], [hits.filter(r => failed.has(r.id)).length, -6]);
  }
  row(['Everything else', 26], [other.length, -8], [other.filter(r => failed.has(r.id)).length, -6]);
  console.log('\nA zero means: not in this recording. The app also reports at start-up and on timers.');
  if (!rest.includes('--list')) return;
  const mask = u => u.hostname.replace(/^[0-9a-f-]{36}/, ':id') + u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id').replace(/\b(session|local|mcpsrv|org|user)_[A-Za-z0-9-]+/g, ':$1');
  const seen = {};
  for (const r of other) seen[mask(r.url)] = (seen[mask(r.url)] ?? 0) + 1;
  for (const [address, n] of Object.entries(seen).sort()) console.log(`  ${n}x ${address}`);
}

({ contacts, code, netlog })[command]?.() ?? (command in { contacts, code, netlog } || fail('usage: node verify/desktop.mjs contacts | code | netlog <file>   (see the top of the script)'));
