// tools/google-sheets/test/mock-server.mjs
//
// A real HTTP server that serves the REAL ../Code.gs through ./fake-gas.mjs, so the browser
// client (../sheets-client.js) can be tested against the actual script over a real network
// connection: no Google account, no npm, nothing that leaves this machine.
//
//   import { start } from './mock-server.mjs';
//   const mock = await start({ key: 'demo-key-1234' });
//   mock.url          ->  http://127.0.0.1:<port>/exec   (paste this as the endpoint)
//   await mock.stop();
//
// Or run it by hand and point a browser at it:
//   node tools/google-sheets/test/mock-server.mjs --port 8787 --key demo-key-1234
//
// How it mimics Google
//   - GET  <url>?action=ping          ->  doGet({ parameter })                  200 JSON
//   - POST <url>  (text/plain body)   ->  doPost({ postData, parameter }) and then, like the
//                                        real web app, a 302 to a SECOND address that hands
//                                        the JSON back on a GET. A client that does not follow
//                                        redirects therefore never sees an answer.
//   - Every answer carries  Access-Control-Allow-Origin: *  (Apps Script does the same), so a
//     "simple" cross-origin request works.
//   - OPTIONS is answered with 405 and NO CORS headers, exactly as Apps Script does. A client
//     that sends a content type which triggers a preflight is caught at once.
//
// What a test can make it do (all on the returned object)
//   mock.offline = true          every connection is dropped: fetch fails ("network")
//   mock.dropAnswers = 1         the next request IS executed (the Sheet changes) but the
//                                answer never arrives: a lost answer, the case client_id exists for
//   mock.loginPage = true        answer every request with Google's HTML sign-in page, the way a
//                                deployment that is not open to 所有人 does
//   mock.status = 500            answer with that status instead (text body)
//   mock.setKey('...')           type a team key into 設定!B1
//   mock.requests                [{ method, action, at }] for every request that arrived
//   mock.book / mock.app / mock.clock   the fake spreadsheet behind it

import http from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadScript, getEvent, postEvent } from './fake-gas.mjs';

const WEB_APP_PATH = '/exec';
const ANSWER_PATH = '/answer'; // stands in for script.googleusercontent.com/...

// What Google sends when a web app is deployed as "only myself" and a stranger asks for it.
const LOGIN_PAGE = [
  '<!DOCTYPE html>',
  '<html lang="en"><head><meta charset="utf-8"><title>Sign in - Google Accounts</title></head>',
  '<body><div id="initialView"><h1>Sign in</h1>',
  '<p>to continue to Google Drive</p><form action="/signin" method="post"></form></div></body></html>',
].join('\n');

/**
 * Starts the server. Resolves to the control object described at the top of this file.
 * `port` 0 (the default) lets the operating system pick a free port.
 */
export async function start({ port = 0, key = '', host = '127.0.0.1', codePath, now } = {}) {
  const app = loadScript(codePath || now ? { codePath, now } : undefined);
  const answers = new Map(); // one-shot tokens -> the JSON of a POST answer
  let nextToken = 0;

  const mock = {
    app,
    book: app.book,
    clock: app.clock,
    url: '',
    port: 0,
    origin: '',
    requests: [],
    offline: false,
    dropAnswers: 0,
    loginPage: false,
    status: 0,
    setKey,
    stop,
  };

  // Creates the tabs the way the very first visitor does, then types the key into 設定!B1.
  function setKey(value) {
    app.doGet(getEvent({ action: 'ping' }));
    app.book.type('設定', 'B1', String(value));
    return mock;
  }

  function send(response, status, type, body) {
    response.writeHead(status, {
      'Content-Type': type,
      'Content-Length': Buffer.byteLength(body, 'utf8'),
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    });
    response.end(body);
  }

  function sendJson(response, text) {
    send(response, 200, 'application/json; charset=utf-8', text);
  }

  // The JSON text of one script answer, whatever the script returned.
  function contentOf(output) {
    return output && typeof output.getContent === 'function'
      ? String(output.getContent())
      : JSON.stringify({ ok: false, error: 'server', message: 'the script returned nothing' });
  }

  const server = http.createServer((request, response) => {
    const at = new Date().toISOString();
    const here = new URL(request.url, mock.origin || `http://${host}`);
    const parameter = Object.fromEntries(here.searchParams.entries());
    mock.requests.push({ method: request.method, path: here.pathname, action: parameter.action || '', at });

    // "the server is not there": the connection is cut without an answer.
    if (mock.offline) {
      request.destroy();
      response.destroy();
      return;
    }

    // Apps Script answers OPTIONS with 405 and no CORS headers: a preflighted request fails.
    if (request.method === 'OPTIONS') {
      response.writeHead(405, { Allow: 'GET, POST', 'Content-Length': '0' });
      response.end();
      return;
    }

    if (mock.loginPage) {
      send(response, 200, 'text/html; charset=utf-8', LOGIN_PAGE);
      return;
    }
    if (mock.status) {
      send(response, mock.status, 'text/plain; charset=utf-8', 'Error ' + mock.status);
      return;
    }

    // The second half of a POST: the address the 302 pointed at.
    if (request.method === 'GET' && here.pathname === ANSWER_PATH) {
      const token = parameter.id || '';
      if (!answers.has(token)) {
        send(response, 404, 'text/html; charset=utf-8', '<html><body>Not Found</body></html>');
        return;
      }
      const text = answers.get(token);
      answers.delete(token); // Google's answer address works once
      sendJson(response, text);
      return;
    }

    if (here.pathname !== WEB_APP_PATH) {
      send(response, 404, 'text/html; charset=utf-8', '<html><body><h1>Not Found</h1></body></html>');
      return;
    }

    if (request.method === 'GET') {
      let text;
      try {
        text = contentOf(app.doGet(getEvent(parameter)));
      } catch (error) {
        send(response, 500, 'text/plain; charset=utf-8', 'Script error');
        return;
      }
      if (mock.dropAnswers > 0) {
        mock.dropAnswers -= 1;
        request.destroy();
        response.destroy();
        return;
      }
      sendJson(response, text);
      return;
    }

    if (request.method !== 'POST') {
      send(response, 405, 'text/plain; charset=utf-8', 'Method Not Allowed');
      return;
    }

    const parts = [];
    request.on('data', (chunk) => parts.push(chunk));
    request.on('end', () => {
      const contents = Buffer.concat(parts).toString('utf8');
      const type = String(request.headers['content-type'] || '').split(';')[0].trim() || 'text/plain';
      let text;
      try {
        text = contentOf(app.doPost(postEvent(contents, { type, parameter })));
      } catch (error) {
        send(response, 500, 'text/plain; charset=utf-8', 'Script error');
        return;
      }
      // The request has already changed the spreadsheet. Dropping the answer now is exactly the
      // case a lost connection produces, and the one client_id has to survive.
      if (mock.dropAnswers > 0) {
        mock.dropAnswers -= 1;
        request.destroy();
        response.destroy();
        return;
      }
      nextToken += 1;
      const token = 'a' + nextToken;
      answers.set(token, text);
      response.writeHead(302, {
        Location: mock.origin + ANSWER_PATH + '?id=' + token,
        'Access-Control-Allow-Origin': '*',
        'Content-Length': '0',
      });
      response.end();
    });
  });

  // Keep nothing alive longer than a test needs.
  server.keepAliveTimeout = 1000;

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  server.on('error', () => {}); // a socket cut on purpose must not take the process down

  const address = server.address();
  mock.port = address.port;
  mock.origin = `http://${host}:${address.port}`;
  mock.url = mock.origin + WEB_APP_PATH;
  mock.server = server;

  async function stop() {
    answers.clear();
    await new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    });
  }

  if (key) setKey(key);
  return mock;
}

// ---------------------------------------------------------------------------------------------
// node tools/google-sheets/test/mock-server.mjs --port 8787 --key demo-key-1234
// ---------------------------------------------------------------------------------------------

function argument(name, fallback) {
  const flag = '--' + name;
  const index = process.argv.indexOf(flag);
  if (index !== -1 && index + 1 < process.argv.length) return process.argv[index + 1];
  const joined = process.argv.find((part) => part.startsWith(flag + '='));
  return joined ? joined.slice(flag.length + 1) : fallback;
}

const runDirectly =
  Boolean(process.argv[1]) &&
  resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);

if (runDirectly) {
  const port = Number(argument('port', '8787'));
  const key = argument('key', 'demo-key-1234');
  const host = argument('host', '127.0.0.1');
  const mock = await start({ port, key, host });
  process.stdout.write(
    [
      'Mock Apps Script web app (the real Code.gs over a fake spreadsheet)',
      '  endpoint   ' + mock.url,
      '  team key   ' + key,
      '  try it     ' + mock.url + '?action=ping',
      '  stop        Ctrl+C',
      '',
    ].join('\n')
  );
  const quit = () => {
    mock.stop().then(() => process.exit(0));
  };
  process.on('SIGINT', quit);
  process.on('SIGTERM', quit);
}
