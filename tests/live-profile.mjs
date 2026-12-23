import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const server = spawn(process.execPath, ['server.mjs'], {
  cwd: fileURLToPath(root), env: { ...process.env, PORT: '0' }, windowsHide: true
});
const lifetime = new AbortController();
try {
  const base = await new Promise((resolve, reject) => {
    server.stdout.once('data', data => {
      const url = String(data).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      url ? resolve(url) : reject(Error('Server address unavailable'));
    });
    server.once('error', reject);
    server.once('exit', code => reject(Error('Server exited: ' + code)));
  });
  const elements = new Map();
  function element(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      innerHTML: '', textContent: '', value: '', dataset: {}, hidden: false,
      classList: { toggle() {} }, setAttribute() {}, addEventListener() {},
      querySelector: child => element(selector + ' ' + child),
      showModal() { this.open = true; }, close() { this.open = false; }
    });
    return elements.get(selector);
  }
  const storage = new Map();
  const context = vm.createContext({
    document: { querySelector: element, querySelectorAll: () => [], addEventListener() {}, documentElement: {} },
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    location: { protocol: 'http:' }, window: {}, URL, AbortController, AbortSignal, console,
    fetch: async (url, options = {}) => {
      try {
        const response = await fetch(String(url).startsWith('/') ? base + url : url, {
          ...options, signal: options.signal ? AbortSignal.any([options.signal, lifetime.signal]) : lifetime.signal
        });
        if (!response.ok) console.error('HTTP failure:', url, response.status);
        return response;
      } catch (error) {
        if (!lifetime.signal.aborted) console.error('Request failed:', url, error.message);
        throw error;
      }
    }
  });
  vm.runInContext(await readFile(new URL('app.js', root), 'utf8'), context);
  const run = expression => vm.runInContext(expression, context);
  await run("loadProfile('https://steamcommunity.com/id/boriska24/')");
  assert.equal(run('state.profile.account_id'), '188496558');
  assert.ok(run('state.matches.length') > 0, 'No matches loaded');
  assert.ok(run('state.heroStats.length') > 0, 'No heroes loaded');
  assert.match(element('#content').innerHTML, /Wolverine/);
  console.log('Profile:', run('state.profile.name'), 'matches:', run('state.matches.length'), 'heroes:', run('state.heroStats.length'));
  await run("openMatch(String(state.matches[0].match_id))");
  assert.match(element('#dialog-content #detail-body').outerHTML || '', /team-title/, 'Match details unavailable');
  console.log('Match details passed');
  run("state.tab='matches'; state.filters={outcome:'win'}; render()");
  assert.ok(run('filtered().every(isWin)'));
  run("state.tab='heroes'; render()");
  assert.match(element('#content').innerHTML, /<table>/);
  console.log('Match and hero views passed');
} finally {
  lifetime.abort();
  server.kill();
}
