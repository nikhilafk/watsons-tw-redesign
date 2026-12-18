// tools/google-sheets/test/endpoint.test.mjs
//
// The protocol of ../Code.gs, exercised the only way the website can reach it: through
// doGet / doPost (plus the two spreadsheet-menu functions). Nothing here calls an internal
// helper of Code.gs; everything goes in as a request and comes back as a JSON answer.
//
//   node --test tools/google-sheets/test/endpoint.test.mjs
//
// Every test starts from a brand-new fake spreadsheet, so no test can depend on another.
// Two things are checked over and over, because they are the ones that would hurt in real
// life: the script must never write a formula (book.formulaWrites), and it must never misuse
// the spreadsheet service (book.problems: a write without the lock, a lock released before
// the flush, a member the fake does not have).

import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { loadScript, getEvent, postEvent, PLAIN_TEXT, AUTOMATIC } from './fake-gas.mjs';

// ---------------------------------------------------------------------------------------------
// Names and values the tests share
// ---------------------------------------------------------------------------------------------

// Long enough (>= 8 characters) and distinctive, so a search for it in the log tab or in a
// response body is meaningful. It must not begin with = + - @ or an apostrophe.
const TEAM_KEY = 'watsons-team-key-2026';

const SETTINGS = '設定';
const RESPONSES = 'responses';
const INTERVIEWS = 'interviews';
const CONTENT = 'content';
const PUBLISHED = 'published';
const LOG = 'log';
const ALL_TABS = [SETTINGS, RESPONSES, INTERVIEWS, CONTENT, PUBLISHED, LOG];

const RECORD_HEADER = ['submitted_at', 'client_id', 'participant_id'];
const CONTENT_HEADER = ['id', 'zh', 'en', 'updated_at'];
const LOG_HEADER = ['timestamp', 'action', 'result', 'note'];
const KEY_LABEL = '團隊金鑰（team key）';
const HELP_LABEL = '說明';

const POST_ACTIONS = ['check', 'append', 'rows', 'publish', 'unpublish', 'content'];
const CHUNK_LENGTH = 40000;
const MAX_LOG_ROWS = 500;

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ISO_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** The JSON body of an answer, as an object. */
function parse(output) {
  assert.equal(output.getMimeType(), 'JSON', 'every answer is served as JSON');
  return JSON.parse(output.getContent());
}

/** GET <web app url>?action=... */
function get(app, parameter) {
  return parse(app.doGet(getEvent(parameter)));
}

/** POST <web app url> with a JSON body (or with any text, when `body` is a string). */
function post(app, body, options) {
  return parse(app.doPost(postEvent(body, options)));
}

/**
 * A script with all its tabs in place: one ping creates them, then the team types a key into
 * 設定!B1. Pass null for "the team has not typed a key yet", or a short string to test the
 * "too short to count" case.
 */
function setup(key = TEAM_KEY) {
  const app = loadScript();
  const first = get(app, { action: 'ping' });
  assert.equal(first.ok, true, 'the first request must create the tabs');
  if (key !== null) app.book.type(SETTINGS, 'B1', key);
  return app;
}

/** One "append" to the responses tab with the right key. */
function appendTo(app, record, extra = {}) {
  return post(app, { action: 'append', key: TEAM_KEY, tab: RESPONSES, record, ...extra });
}

/** The used cells of one tab, as a 2-D array read without going through the service. */
function values(app, tab) {
  return app.book.sheet(tab).values();
}

/** Everything a tab holds, as one searchable piece of text. */
function tabText(app, tab) {
  return JSON.stringify(values(app, tab));
}

/** The two rules that must hold after every request. */
function assertClean(app, what = '') {
  assert.deepEqual(app.book.formulaWrites, [], `the script wrote a formula ${what}`);
  assert.deepEqual(app.book.problems, [], `the script misused the spreadsheet service ${what}`);
}

// ---------------------------------------------------------------------------------------------
// 1. First-run setup
// ---------------------------------------------------------------------------------------------

describe('first-run setup', () => {
  it('creates every tab, with the right headers, from one bare ping', () => {
    const app = loadScript();
    const answer = get(app, { action: 'ping' });

    assert.equal(answer.ok, true);
    for (const tab of ALL_TABS) {
      assert.ok(app.book.sheetNames().includes(tab), `the ${tab} tab must exist`);
    }

    // 設定: the label, an empty key cell, and the help line underneath.
    assert.deepEqual(values(app, SETTINGS)[0][0], KEY_LABEL);
    assert.equal(values(app, SETTINGS)[0][1], '', 'the key cell starts empty');
    assert.equal(values(app, SETTINGS)[1][0], HELP_LABEL);
    assert.match(String(values(app, SETTINGS)[1][1]), /B1/, 'the help line says where the key goes');

    // 設定!B1 must be plain text, or a key such as "007-2026" would turn into a number or a date.
    assert.equal(app.book.sheet(SETTINGS).peek(1, 2).format, PLAIN_TEXT, '設定!B1 must be plain text');

    // The record tabs, the content tab and the log tab start with their header row.
    assert.deepEqual(values(app, RESPONSES), [RECORD_HEADER]);
    assert.deepEqual(values(app, INTERVIEWS), [RECORD_HEADER]);
    assert.deepEqual(values(app, CONTENT), [CONTENT_HEADER]);
    assert.deepEqual(values(app, LOG)[0], LOG_HEADER);

    // Frozen rows: the header of a tab that grows stays visible; 設定 and published do not grow.
    for (const tab of [RESPONSES, INTERVIEWS, CONTENT, LOG]) {
      assert.equal(app.book.sheet(tab).getFrozenRows(), 1, `${tab} must have a frozen header row`);
    }
    assert.equal(app.book.sheet(SETTINGS).getFrozenRows(), 0);
    assert.equal(app.book.sheet(PUBLISHED).getFrozenRows(), 0);

    // published starts completely empty: no header, no cells.
    assert.deepEqual(values(app, PUBLISHED), []);
    assert.equal(app.book.sheet(PUBLISHED).getLastRow(), 0);

    // Setup leaves exactly one line in the log, and it names the tabs it created.
    assert.equal(values(app, LOG).length, 2);
    assert.deepEqual(values(app, LOG)[1].slice(1, 3), ['setup', 'ok']);
    assert.match(String(values(app, LOG)[1][3]), /建立工作表/);

    assertClean(app, 'during first-run setup');
  });

  it('creates nothing and changes nothing when setup runs again', () => {
    const app = setup(null);
    const before = app.book.dump();

    get(app, { action: 'ping' });
    get(app, { action: 'published' });
    get(app, { action: 'content' });
    app.run('menuSetup'); // the menu item runs ensureSetup_ too

    assert.deepEqual(app.book.dump(), before, 'a second setup must not touch a single cell');
    assert.match(app.book.alerts.at(-1).prompt, /所有工作表都已經建立好了/);
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 2. ping
// ---------------------------------------------------------------------------------------------

describe('ping', () => {
  it('reports the service, the protocol and "no key" before a key is typed', () => {
    const app = setup(null);
    assert.deepEqual(get(app, { action: 'ping' }), {
      ok: true,
      service: 'watsons-ux-sheets',
      protocol: 1,
      keySet: false,
      counts: { responses: 0, interviews: 0 },
      publishedAt: null,
    });
    assertClean(app);
  });

  it('reports keySet and the counts once a key and records exist', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1' });
    appendTo(app, { participant_id: 'p2' });
    post(app, { action: 'append', key: TEAM_KEY, tab: INTERVIEWS, record: { participant_id: 'p1' } });

    assert.deepEqual(get(app, { action: 'ping' }), {
      ok: true,
      service: 'watsons-ux-sheets',
      protocol: 1,
      keySet: true,
      counts: { responses: 2, interviews: 1 },
      publishedAt: null,
    });
    assertClean(app);
  });

  it('counts a key shorter than 8 characters as no key at all', () => {
    const app = setup('short12'); // 7 characters
    assert.equal(get(app, { action: 'ping' }).keySet, false);

    // And it really is "no key set", not "wrong key": writing is refused for that reason.
    assert.equal(post(app, { action: 'check', key: 'short12' }).error, 'no-key-set');

    // One more character is enough.
    app.book.type(SETTINGS, 'B1', 'short123');
    assert.equal(get(app, { action: 'ping' }).keySet, true);
    assert.equal(post(app, { action: 'check', key: 'short123' }).ok, true);
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 3. + 4. The team key
// ---------------------------------------------------------------------------------------------

describe('the team key', () => {
  it('refuses every POST while 設定!B1 is empty', () => {
    const app = setup(null);
    for (const action of [...POST_ACTIONS, 'something-else']) {
      const answer = post(app, {
        action,
        key: 'anything-at-all',
        tab: RESPONSES,
        record: { participant_id: 'p1' },
        items: [],
        snapshot: {},
      });
      assert.equal(answer.ok, false, action);
      assert.equal(answer.error, 'no-key-set', action);
      assert.match(answer.message, /設定/, 'the message says where to type the key');
    }
    // Nothing was written: the record tabs still hold nothing but their header.
    assert.deepEqual(values(app, RESPONSES), [RECORD_HEADER]);
    assertClean(app);
  });

  it('refuses a wrong key, an empty key, a missing key and a key of the wrong type', () => {
    const app = setup();
    const cases = [
      ['a wrong key', { action: 'check', key: 'not-the-team-key' }],
      ['an empty key', { action: 'check', key: '' }],
      ['a missing key', { action: 'check' }],
      ['a null key', { action: 'check', key: null }],
      ['a number', { action: 'check', key: 20261210 }],
      ['an object', { action: 'check', key: { key: TEAM_KEY } }],
      ['an array', { action: 'check', key: [TEAM_KEY] }],
      ['the key with something added', { action: 'check', key: TEAM_KEY + 'x' }],
      ['the key in the wrong case', { action: 'check', key: TEAM_KEY.toUpperCase() }],
    ];
    for (const [what, body] of cases) {
      const answer = post(app, body);
      assert.equal(answer.ok, false, what);
      assert.equal(answer.error, 'bad-key', what);
    }
    assertClean(app);
  });

  it('accepts a key that differs only by surrounding whitespace, on either side', () => {
    // checkKey_ trims what the website sent AND what the team typed, so stray spaces or a
    // line break pasted along with the key still let the team in.
    const app = setup();
    assert.equal(post(app, { action: 'check', key: '  ' + TEAM_KEY + '  ' }).ok, true);
    assert.equal(post(app, { action: 'check', key: TEAM_KEY + '\n' }).ok, true);
    assert.equal(post(app, { action: 'check', key: '\t' + TEAM_KEY }).ok, true);

    // The same the other way round: the team typed the key with spaces around it.
    const spaced = setup('   ' + TEAM_KEY + '   ');
    assert.equal(get(spaced, { action: 'ping' }).keySet, true);
    assert.equal(post(spaced, { action: 'check', key: TEAM_KEY }).ok, true);

    // Whitespace INSIDE the key is still part of it.
    assert.equal(post(spaced, { action: 'check', key: TEAM_KEY.replace('-', ' ') }).error, 'bad-key');
    assertClean(app);
    assertClean(spaced);
  });
});

// ---------------------------------------------------------------------------------------------
// 5. + 6. append
// ---------------------------------------------------------------------------------------------

describe('append', () => {
  it('creates the row and stamps submitted_at from the script clock', () => {
    const app = setup();
    app.clock.set('2026-12-11T09:30:00.000Z');

    const answer = appendTo(app, { participant_id: 'p1' });
    assert.deepEqual(answer, { ok: true, row: 2, replaced: false, duplicateOfClientId: false });

    const rows = values(app, RESPONSES);
    assert.deepEqual(rows[0], RECORD_HEADER);
    assert.equal(rows.length, 2);
    assert.equal(rows[1][0], '2026-12-11T09:30:00.000Z', 'submitted_at comes from the script');
    assert.equal(rows[1][2], 'p1');
    assertClean(app);
  });

  it('overwrites a submitted_at the website sent', () => {
    const app = setup();
    app.clock.set('2026-12-11T09:30:00.000Z');
    appendTo(app, { participant_id: 'p1', submitted_at: '1999-01-01T00:00:00.000Z' });

    const row = values(app, RESPONSES)[1];
    assert.equal(row[0], '2026-12-11T09:30:00.000Z');
    assert.ok(!tabText(app, RESPONSES).includes('1999'), 'the time the client sent must be gone');
    assertClean(app);
  });

  it('extends the header on the right and leaves older rows where they are', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1', notes: 'first' });
    assert.deepEqual(values(app, RESPONSES)[0], [...RECORD_HEADER, 'notes']);

    appendTo(app, { participant_id: 'p2', score: 5, notes: 'second' });
    assert.deepEqual(values(app, RESPONSES)[0], [...RECORD_HEADER, 'notes', 'score']);

    const rows = values(app, RESPONSES);
    assert.equal(rows.length, 3);
    // Row 2 keeps notes in column 4 and has nothing in the column that was added later.
    assert.equal(rows[1][2], 'p1');
    assert.equal(rows[1][3], 'first');
    assert.equal(rows[1][4], '');
    // Row 3 fills both of them.
    assert.equal(rows[2][2], 'p2');
    assert.equal(rows[2][3], 'second');
    assert.equal(rows[2][4], 5);

    // A third record that only uses the original columns adds nothing and reorders nothing.
    appendTo(app, { participant_id: 'p3' });
    assert.deepEqual(values(app, RESPONSES)[0], [...RECORD_HEADER, 'notes', 'score']);
    assert.deepEqual(values(app, RESPONSES)[3].slice(3), ['', '']);
    assertClean(app);
  });

  it('generates a client_id when the website sends none', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1' });
    const generated = values(app, RESPONSES)[1][1];
    assert.match(String(generated), UUID_SHAPE, 'a generated client_id is a UUID');

    // An empty one counts as "none sent" too.
    appendTo(app, { participant_id: 'p2', client_id: '' });
    assert.match(String(values(app, RESPONSES)[2][1]), UUID_SHAPE);
    assert.notEqual(values(app, RESPONSES)[2][1], generated, 'each record gets its own');
    assertClean(app);
  });

  it('keeps a client_id the website sent', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1', client_id: 'visit-2026-12-11.001' });
    assert.equal(values(app, RESPONSES)[1][1], 'visit-2026-12-11.001');
    assertClean(app);
  });

  it('stores the same client_id only once and answers that it was a repeat', () => {
    const app = setup();
    const record = { participant_id: 'p1', client_id: 'retry-001', notes: 'hello' };
    const first = appendTo(app, record);
    assert.deepEqual(first, { ok: true, row: 2, replaced: false, duplicateOfClientId: false });

    const before = values(app, RESPONSES);
    app.clock.advance(60000); // a retry arrives a minute later

    const second = appendTo(app, { ...record, notes: 'changed in the retry' });
    assert.deepEqual(second, { ok: true, row: 2, replaced: false, duplicateOfClientId: true });
    assert.deepEqual(values(app, RESPONSES), before, 'a repeat must change nothing at all');
    assert.equal(values(app, RESPONSES).length, 2, 'exactly one row');
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 7. unique / mode
// ---------------------------------------------------------------------------------------------

describe('unique and mode', () => {
  it('refuses a repeated participant_id by default', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1', notes: 'first' }, { unique: 'participant_id' });
    const before = values(app, RESPONSES);

    const answer = appendTo(app, { participant_id: 'p1', notes: 'second' }, { unique: 'participant_id' });
    assert.equal(answer.ok, false);
    assert.equal(answer.error, 'duplicate');
    assert.equal(answer.existingRow, 2, 'the answer says which row already has it');
    assert.deepEqual(values(app, RESPONSES), before, 'no new row, nothing changed');

    // The same check with mode spelled out explicitly.
    const explicit = appendTo(app, { participant_id: 'p1' }, { unique: 'participant_id', mode: 'reject' });
    assert.equal(explicit.error, 'duplicate');
    assert.equal(values(app, RESPONSES).length, 2);
    assertClean(app);
  });

  it('overwrites the existing row in place with mode replace', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1', notes: 'first' });
    appendTo(app, { participant_id: 'p2', notes: 'other' });
    assert.equal(values(app, RESPONSES).length, 3);

    app.clock.set('2026-12-12T10:00:00.000Z');
    const answer = appendTo(
      app,
      { participant_id: 'p1', notes: 'rewritten' },
      { unique: 'participant_id', mode: 'replace' },
    );
    assert.deepEqual(answer, { ok: true, row: 2, replaced: true, duplicateOfClientId: false });

    const rows = values(app, RESPONSES);
    assert.equal(rows.length, 3, 'the row count did not change');
    assert.equal(rows[1][2], 'p1');
    assert.equal(rows[1][3], 'rewritten');
    assert.equal(rows[1][0], '2026-12-12T10:00:00.000Z', 'the replacement carries the new time');
    assert.equal(rows[2][3], 'other', 'the other participant was not touched');
    assertClean(app);
  });

  it('matches a unique value with the case and the spaces folded away', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p001' });

    const rejected = appendTo(app, { participant_id: '  P001  ' }, { unique: 'participant_id' });
    assert.equal(rejected.error, 'duplicate', 'P001 is the same participant as p001');

    const replaced = appendTo(
      app,
      { participant_id: ' P001 ', notes: 'folded' },
      { unique: 'participant_id', mode: 'replace' },
    );
    assert.equal(replaced.row, 2);
    assert.equal(replaced.replaced, true);
    assert.equal(values(app, RESPONSES).length, 2);
    // The value is stored exactly as it was sent: only the comparison folds.
    assert.equal(values(app, RESPONSES)[1][2], ' P001 ');
    assertClean(app);
  });

  it('refuses a unique rule the record cannot answer', () => {
    const app = setup();
    // A column the record leaves blank, does not have at all, or fills with a non-value.
    const blanks = [
      { participant_id: 'p1' }, // no "email" at all
      { participant_id: 'p1', email: '' },
      { participant_id: 'p1', email: '   ' },
      { participant_id: 'p1', email: null },
      { participant_id: 'p1', email: true }, // not text and not a number
    ];
    for (const record of blanks) {
      const answer = appendTo(app, record, { unique: 'email' });
      assert.equal(answer.ok, false, JSON.stringify(record));
      assert.equal(answer.error, 'bad-request', JSON.stringify(record));
    }
    assert.deepEqual(values(app, RESPONSES), [RECORD_HEADER], 'nothing was written');
    assertClean(app);
  });

  it('refuses a mode it does not know and a unique that is not a column name', () => {
    const app = setup();
    for (const mode of ['overwrite', 'REPLACE', '', 1, true, {}]) {
      const answer = appendTo(app, { participant_id: 'p1' }, { unique: 'participant_id', mode });
      assert.equal(answer.error, 'bad-request', `mode ${JSON.stringify(mode)}`);
    }
    for (const unique of ['participant id', '受測者', 'a'.repeat(61), 1, true, ['participant_id']]) {
      const answer = appendTo(app, { participant_id: 'p1' }, { unique });
      assert.equal(answer.error, 'bad-request', `unique ${JSON.stringify(unique)}`);
    }
    // No rule at all is fine, and so is an explicit null.
    assert.equal(appendTo(app, { participant_id: 'p1' }, { unique: null }).ok, true);
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 8. Formula injection
// ---------------------------------------------------------------------------------------------

describe('formula injection', () => {
  // The important one. A participant can type anything into a free-text answer; none of it may
  // ever become a formula in the team's spreadsheet, and all of it must read back unchanged.
  const RISKY = {
    equals: '=1+1',
    plus: '+1',
    minus: '-1',
    at: '@x',
    spacedFormula: '   =SUM(A1:A9)',
    quoted: "'quoted",
    spacedPlus: ' +1',
    spacedMinus: '  -1',
    spacedAt: '\t@everyone',
    fullWidth: '＝1+1',
    hyperlink: '=HYPERLINK("https://example.invalid","click")',
    importrange: '=IMPORTRANGE("abc","A1")',
    cmd: '=cmd|\' /C calc\'!A0',
    doubleQuote: "''still text",
    lineBreak: '=1+1\nsecond line',
  };

  it('stores risky text as text and reads it back byte-identical', () => {
    const app = setup();
    const answer = appendTo(app, { participant_id: 'p1', ...RISKY });
    assert.equal(answer.ok, true);

    // Not one cell became a formula.
    assert.deepEqual(app.book.formulaWrites, [], 'no formula may ever be written');

    // Every cell still holds a string, not a number and not a date.
    const header = values(app, RESPONSES)[0];
    const row = values(app, RESPONSES)[1];
    for (const [name, sent] of Object.entries(RISKY)) {
      const column = header.indexOf(name);
      assert.notEqual(column, -1, `${name} must have a column`);
      assert.equal(row[column], sent, `${name} must read back byte-identical`);
      assert.equal(app.book.sheet(RESPONSES).peek(2, column + 1).formula, '', `${name} is not a formula`);
      assert.equal(typeof row[column], 'string', `${name} is still text`);
    }

    // And the same through the protocol: "rows" gives back exactly what went in.
    const back = post(app, { action: 'rows', key: TEAM_KEY, tab: RESPONSES });
    for (const [name, sent] of Object.entries(RISKY)) {
      assert.equal(back.rows[0][back.header.indexOf(name)], sent, `${name} through "rows"`);
    }
    assertClean(app);
  });

  it('keeps risky text safe in a replaced row, in content and in a snapshot', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1', notes: 'plain' });
    appendTo(app, { participant_id: 'p1', notes: '=1+1' }, { unique: 'participant_id', mode: 'replace' });
    assert.equal(values(app, RESPONSES)[1][3], '=1+1');

    post(app, { action: 'content', key: TEAM_KEY, items: [{ id: 'risky', zh: '=1+1', en: '-x' }] });
    const items = get(app, { action: 'content' }).items;
    assert.deepEqual(items, [{ id: 'risky', zh: '=1+1', en: '-x', updatedAt: app.clock.iso() }]);

    post(app, { action: 'publish', key: TEAM_KEY, snapshot: { note: '=1+1' } });
    assert.deepEqual(get(app, { action: 'published' }).snapshot, { note: '=1+1' });

    // Risky text may even arrive as a column name's value for the key column of the log line.
    assert.deepEqual(app.book.formulaWrites, [], 'no formula anywhere');
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 9. Value types
// ---------------------------------------------------------------------------------------------

describe('value types', () => {
  it('keeps numbers numbers and text text', () => {
    const app = setup();
    const record = {
      participant_id: 'p1',
      score: 7,
      ratio: 3.5,
      negative: -4,
      zero: 0,
      yes: true,
      no: false,
      date_text: '2026-12-10',
      padded: '007',
      phone: '0912345678',
      percent: '50%',
      nothing: null,
      object_value: { a: 1, b: [2, 3] },
      array_value: [1, 'two', null],
      empty_text: '',
    };
    assert.equal(appendTo(app, record).ok, true);

    const header = values(app, RESPONSES)[0];
    const row = values(app, RESPONSES)[1];
    const cell = (name) => row[header.indexOf(name)];
    const peek = (name) => app.book.sheet(RESPONSES).peek(2, header.indexOf(name) + 1);

    // Numbers stay numbers the team can average.
    assert.equal(cell('score'), 7);
    assert.equal(peek('score').type, 'number');
    assert.equal(peek('score').format, AUTOMATIC);
    assert.equal(cell('ratio'), 3.5);
    assert.equal(cell('negative'), -4);
    assert.equal(cell('zero'), 0);
    assert.equal(peek('zero').type, 'number');

    // Booleans stay booleans.
    assert.equal(cell('yes'), true);
    assert.equal(cell('no'), false);
    assert.equal(peek('yes').type, 'boolean');

    // Text that looks like a date, a padded number or a phone number stays text, character for
    // character, because the cell is formatted as plain text before the value arrives.
    for (const name of ['date_text', 'padded', 'phone', 'percent']) {
      assert.equal(cell(name), record[name], name);
      assert.equal(peek(name).type, 'string', name);
      assert.equal(peek(name).format, PLAIN_TEXT, name);
    }

    // null and a column the record does not have become an empty cell.
    assert.equal(cell('nothing'), '');
    assert.equal(cell('empty_text'), '');

    // Objects and arrays are kept as JSON text.
    assert.equal(cell('object_value'), '{"a":1,"b":[2,3]}');
    assert.equal(cell('array_value'), '[1,"two",null]');

    // "rows" gives the same values back with the same JavaScript types.
    const back = post(app, { action: 'rows', key: TEAM_KEY, tab: RESPONSES });
    const value = (name) => back.rows[0][back.header.indexOf(name)];
    assert.equal(value('score'), 7);
    assert.equal(typeof value('score'), 'number');
    assert.equal(value('yes'), true);
    assert.equal(typeof value('yes'), 'boolean');
    assert.equal(value('date_text'), '2026-12-10');
    assert.equal(value('padded'), '007');
    assert.equal(value('phone'), '0912345678');
    assert.equal(value('nothing'), '');
    assertClean(app);
  });

  it('writes an empty cell for a column a later record does not have (undefined)', () => {
    // JSON cannot carry "undefined", so the way a field goes missing is simply not being there.
    const app = setup();
    appendTo(app, { participant_id: 'p1', notes: 'here' });
    appendTo(app, { participant_id: 'p2' });
    const rows = values(app, RESPONSES);
    assert.equal(rows[2][3], '');
    assert.equal(app.book.sheet(RESPONSES).peek(3, 4).value, '');
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 10. rows
// ---------------------------------------------------------------------------------------------

describe('rows', () => {
  it('gives the header and every row of either record tab', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1', notes: 'a' });
    appendTo(app, { participant_id: 'p2', notes: 'b' });
    post(app, { action: 'append', key: TEAM_KEY, tab: INTERVIEWS, record: { participant_id: 'p1', quote: 'q' } });

    const responses = post(app, { action: 'rows', key: TEAM_KEY, tab: RESPONSES });
    assert.equal(responses.ok, true);
    assert.deepEqual(responses.header, [...RECORD_HEADER, 'notes']);
    assert.equal(responses.rows.length, 2);
    assert.deepEqual(responses.rows.map((row) => row[2]), ['p1', 'p2']);
    assert.ok(responses.rows.every((row) => row.length === responses.header.length));

    const interviews = post(app, { action: 'rows', key: TEAM_KEY, tab: INTERVIEWS });
    assert.deepEqual(interviews.header, [...RECORD_HEADER, 'quote']);
    assert.equal(interviews.rows.length, 1);
    assert.equal(interviews.rows[0][3], 'q');
    assertClean(app);
  });

  it('gives the header and no rows for an empty tab', () => {
    const app = setup();
    for (const tab of [RESPONSES, INTERVIEWS]) {
      assert.deepEqual(post(app, { action: 'rows', key: TEAM_KEY, tab }), {
        ok: true,
        header: RECORD_HEADER,
        rows: [],
      });
    }
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 11. + 12. publish, published, unpublish
// ---------------------------------------------------------------------------------------------

describe('publish', () => {
  it('says there is nothing published before the team publishes', () => {
    const app = setup();
    assert.deepEqual(get(app, { action: 'published' }), { ok: true, publishedAt: null, snapshot: null });
    assertClean(app);
  });

  it('cuts a long snapshot into cells and reads it back deep-equal', () => {
    const app = setup();
    app.clock.set('2026-12-13T07:00:00.000Z');

    // Comfortably over 120,000 characters, and pure ASCII so the chunk count is exact.
    const snapshot = {
      title: '任務完成率',
      items: Array.from({ length: 1300 }, (_, i) => ({
        id: 'item-' + i, text: 'x'.repeat(80), score: i % 5, done: i % 2 === 0,
      })),
    };
    const text = JSON.stringify(snapshot);
    assert.ok(text.length > 120000, `the snapshot must be long: ${text.length}`);
    const expectedChunks = Math.ceil(text.length / CHUNK_LENGTH);
    assert.ok(expectedChunks >= 4);

    const answer = post(app, { action: 'publish', key: TEAM_KEY, snapshot });
    assert.deepEqual(answer, {
      ok: true,
      publishedAt: '2026-12-13T07:00:00.000Z',
      chunks: expectedChunks,
    });
    assert.match(answer.publishedAt, ISO_SHAPE);

    // A1 is the time, A2... are the pieces, nothing else.
    const cells = values(app, PUBLISHED);
    assert.equal(cells.length, expectedChunks + 1);
    assert.equal(cells[0][0], answer.publishedAt);
    assert.equal(cells.slice(1).map((row) => row[0]).join('').length, text.length);
    for (const row of cells.slice(1)) {
      assert.ok(String(row[0]).length <= CHUNK_LENGTH, 'no piece is bigger than one chunk');
    }

    // And back out again, byte for byte.
    const published = get(app, { action: 'published' });
    assert.equal(published.ok, true);
    assert.equal(published.publishedAt, answer.publishedAt);
    assert.deepEqual(published.snapshot, snapshot);

    // The time shows up in ping too.
    assert.equal(get(app, { action: 'ping' }).publishedAt, answer.publishedAt);
    assertClean(app);
  });

  it('wipes what is left of a longer snapshot when a shorter one is published', () => {
    const app = setup();
    const long = { pad: 'y'.repeat(130000) };
    const longAnswer = post(app, { action: 'publish', key: TEAM_KEY, snapshot: long });
    assert.ok(longAnswer.chunks >= 4);
    assert.equal(values(app, PUBLISHED).length, longAnswer.chunks + 1);

    app.clock.advance(3600000);
    const short = { ok: 'short' };
    const shortAnswer = post(app, { action: 'publish', key: TEAM_KEY, snapshot: short });
    assert.equal(shortAnswer.chunks, 1);

    // Only the time and the one piece are left; the old pieces are gone, not merely hidden.
    const cells = values(app, PUBLISHED);
    assert.equal(cells.length, 2, 'the leftover cells must be empty');
    assert.equal(app.book.sheet(PUBLISHED).getLastRow(), 2);
    assert.ok(!tabText(app, PUBLISHED).includes('yyyy'), 'none of the old snapshot survives');

    const published = get(app, { action: 'published' });
    assert.deepEqual(published.snapshot, short);
    assert.equal(published.publishedAt, shortAnswer.publishedAt);
    assertClean(app);
  });

  it('never splits an astral character across two cells', () => {
    const app = setup();

    // Build the snapshot so that the two halves of one emoji sit exactly on the 40,000-character
    // boundary of the JSON text: `{"a":"` is six characters, so body character 39,993 lands on
    // text index 39,999, the last unit of the first chunk.
    const head = 'a'.repeat(CHUNK_LENGTH - '{"a":"'.length - 1);
    const snapshot = { a: head + '😀' + '吉'.repeat(2000) + '𠮷' + 'z'.repeat(2000) };
    const text = JSON.stringify(snapshot);
    const unit = text.charCodeAt(CHUNK_LENGTH - 1);
    assert.ok(unit >= 0xd800 && unit <= 0xdbff, 'the test needs a high surrogate on the boundary');

    const answer = post(app, { action: 'publish', key: TEAM_KEY, snapshot });
    assert.equal(answer.ok, true);
    assert.equal(answer.chunks, 2);

    // The first piece stops one unit early so the pair stays together.
    const first = String(app.book.sheet(PUBLISHED).peek(2, 1).value);
    const second = String(app.book.sheet(PUBLISHED).peek(3, 1).value);
    assert.equal(first.length, CHUNK_LENGTH - 1);
    assert.ok(first.isWellFormed(), 'the first piece must not end on half an emoji');
    assert.ok(second.isWellFormed(), 'the second piece must not start on half an emoji');
    assert.ok(second.startsWith('😀'), 'the whole emoji moved to the next cell');
    assert.ok(!first.includes('�') && !second.includes('�'), 'nothing was damaged');

    // The proof: the snapshot comes back exactly as it went in.
    assert.deepEqual(get(app, { action: 'published' }).snapshot, snapshot);
    assertClean(app);
  });

  it('refuses a snapshot that is missing or is not an object', () => {
    const app = setup();
    for (const snapshot of [undefined, null, 'text', 42, true, [1, 2]]) {
      const answer = post(app, { action: 'publish', key: TEAM_KEY, snapshot });
      assert.equal(answer.error, 'bad-request', JSON.stringify(snapshot ?? null));
    }
    assert.deepEqual(values(app, PUBLISHED), []);
    assertClean(app);
  });
});

describe('unpublish', () => {
  it('leaves nothing behind', () => {
    const app = setup();
    post(app, { action: 'publish', key: TEAM_KEY, snapshot: { pad: 'y'.repeat(90000) } });
    assert.notEqual(get(app, { action: 'published' }).snapshot, null);

    assert.deepEqual(post(app, { action: 'unpublish', key: TEAM_KEY }), { ok: true });
    assert.deepEqual(get(app, { action: 'published' }), { ok: true, publishedAt: null, snapshot: null });
    assert.deepEqual(values(app, PUBLISHED), []);
    assert.equal(get(app, { action: 'ping' }).publishedAt, null);

    // Unpublishing twice is fine, and publishing afterwards works again.
    assert.deepEqual(post(app, { action: 'unpublish', key: TEAM_KEY }), { ok: true });
    assert.equal(post(app, { action: 'publish', key: TEAM_KEY, snapshot: { a: 1 } }).ok, true);
    assert.deepEqual(get(app, { action: 'published' }).snapshot, { a: 1 });
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 13. content
// ---------------------------------------------------------------------------------------------

describe('content', () => {
  it('is empty until the team writes something', () => {
    const app = setup();
    assert.deepEqual(get(app, { action: 'content' }), { ok: true, items: [] });
    assertClean(app);
  });

  it('upserts by id and leaves the rows it was not sent alone', () => {
    const app = setup();
    app.clock.set('2026-12-14T08:00:00.000Z');
    const first = post(app, {
      action: 'content',
      key: TEAM_KEY,
      items: [
        { id: 'intro', zh: '歡迎', en: 'Welcome' },
        { id: 'outro', zh: '謝謝', en: 'Thanks' },
      ],
    });
    assert.deepEqual(first, { ok: true, updated: 2 });
    assert.deepEqual(values(app, CONTENT)[0], CONTENT_HEADER);
    assert.equal(values(app, CONTENT).length, 3);

    app.clock.set('2026-12-14T09:00:00.000Z');
    const second = post(app, {
      action: 'content',
      key: TEAM_KEY,
      items: [
        { id: 'outro', zh: '再會', en: 'Goodbye' }, // an id that exists: same row
        { id: 'extra', zh: '補充', en: 'More' }, // a new id: a new row at the bottom
      ],
    });
    assert.deepEqual(second, { ok: true, updated: 2 });

    const rows = values(app, CONTENT);
    assert.equal(rows.length, 4, 'the existing id did not get a second row');
    assert.deepEqual(rows[1], ['intro', '歡迎', 'Welcome', '2026-12-14T08:00:00.000Z']);
    assert.deepEqual(rows[2], ['outro', '再會', 'Goodbye', '2026-12-14T09:00:00.000Z']);
    assert.deepEqual(rows[3], ['extra', '補充', 'More', '2026-12-14T09:00:00.000Z']);

    assert.deepEqual(get(app, { action: 'content' }), {
      ok: true,
      items: [
        { id: 'intro', zh: '歡迎', en: 'Welcome', updatedAt: '2026-12-14T08:00:00.000Z' },
        { id: 'outro', zh: '再會', en: 'Goodbye', updatedAt: '2026-12-14T09:00:00.000Z' },
        { id: 'extra', zh: '補充', en: 'More', updatedAt: '2026-12-14T09:00:00.000Z' },
      ],
    });
    assertClean(app);
  });

  it('counts distinct rows, not items', () => {
    const app = setup();
    const answer = post(app, {
      action: 'content',
      key: TEAM_KEY,
      items: [
        { id: 'intro', zh: 'one', en: 'one' },
        { id: 'intro', zh: 'two', en: 'two' }, // the same row again
      ],
    });
    assert.deepEqual(answer, { ok: true, updated: 1 });
    assert.equal(values(app, CONTENT).length, 2);
    assert.equal(values(app, CONTENT)[1][1], 'two', 'the last one wins');
    assertClean(app);
  });

  it('stores a missing zh or en as an empty cell', () => {
    const app = setup();
    post(app, { action: 'content', key: TEAM_KEY, items: [{ id: 'bare' }, { id: 'half', zh: '只有中文', en: null }] });
    assert.deepEqual(get(app, { action: 'content' }).items, [
      { id: 'bare', zh: '', en: '', updatedAt: app.clock.iso() },
      { id: 'half', zh: '只有中文', en: '', updatedAt: app.clock.iso() },
    ]);
    assertClean(app);
  });

  it('refuses items that are not a list of proper blocks', () => {
    const app = setup();
    const bad = [
      ['no items', {}],
      ['items is not an array', { items: { id: 'a' } }],
      ['items is text', { items: 'intro' }],
      ['an item is not an object', { items: ['intro'] }],
      ['an item is null', { items: [null] }],
      ['an item is an array', { items: [[]] }],
      ['no id', { items: [{ zh: 'a' }] }],
      ['the id is not text', { items: [{ id: 7 }] }],
      ['the id has a space', { items: [{ id: 'bad id' }] }],
      ['the id is too long', { items: [{ id: 'a'.repeat(81) }] }],
      ['the id is empty', { items: [{ id: '' }] }],
      ['zh is not text', { items: [{ id: 'a', zh: 7 }] }],
      ['en is not text', { items: [{ id: 'a', en: { x: 1 } }] }],
    ];
    for (const [what, extra] of bad) {
      const answer = post(app, { action: 'content', key: TEAM_KEY, ...extra });
      assert.equal(answer.ok, false, what);
      assert.equal(answer.error, 'bad-request', what);
    }
    // Every item is checked before anything is written, so one bad item writes nothing.
    assert.deepEqual(values(app, CONTENT), [CONTENT_HEADER]);
    post(app, { action: 'content', key: TEAM_KEY, items: [{ id: 'good', zh: 'a', en: 'a' }, { id: 'bad id' }] });
    assert.deepEqual(values(app, CONTENT), [CONTENT_HEADER], 'a bad item cancels the whole request');
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 14. The limits of protocol v1
// ---------------------------------------------------------------------------------------------

describe('limits', () => {
  it('refuses a record with more than 200 fields', () => {
    const app = setup();
    const under = Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['f' + i, i]));
    assert.equal(appendTo(app, under).ok, true, '200 fields is still allowed');

    const over = Object.fromEntries(Array.from({ length: 201 }, (_, i) => ['f' + i, i]));
    const answer = appendTo(app, over);
    assert.equal(answer.ok, false);
    assert.equal(answer.error, 'too-large');
    assert.equal(values(app, RESPONSES).length, 2, 'the refused record was not written');
    assertClean(app);
  });

  it('refuses a value longer than 20,000 characters', () => {
    const app = setup();
    assert.equal(appendTo(app, { participant_id: 'p1', notes: 'n'.repeat(20000) }).ok, true);

    const answer = appendTo(app, { participant_id: 'p2', notes: 'n'.repeat(20001) });
    assert.equal(answer.error, 'too-large');
    assert.equal(values(app, RESPONSES).length, 2);

    // The limit is measured on the value as it goes into the cell, so a huge object counts too.
    const huge = appendTo(app, { participant_id: 'p3', blob: { text: 'n'.repeat(20001) } });
    assert.equal(huge.error, 'too-large');
    assertClean(app);
  });

  it('refuses a snapshot longer than 900,000 characters', () => {
    const app = setup();
    const answer = post(app, { action: 'publish', key: TEAM_KEY, snapshot: { pad: 'y'.repeat(900000) } });
    assert.equal(answer.ok, false);
    assert.equal(answer.error, 'too-large');
    assert.deepEqual(values(app, PUBLISHED), [], 'nothing of it was written');

    // Just under the limit still works (and takes 23 cells).
    const fits = post(app, { action: 'publish', key: TEAM_KEY, snapshot: { pad: 'y'.repeat(899000) } });
    assert.equal(fits.ok, true);
    assert.equal(fits.chunks, Math.ceil((899000 + '{"pad":""}'.length) / CHUNK_LENGTH));
    assertClean(app);
  });

  it('refuses a text block longer than 40,000 characters', () => {
    const app = setup();
    assert.equal(
      post(app, { action: 'content', key: TEAM_KEY, items: [{ id: 'long', zh: 'z'.repeat(40000) }] }).ok,
      true,
    );
    const answer = post(app, {
      action: 'content',
      key: TEAM_KEY,
      items: [{ id: 'longer', zh: 'z'.repeat(40001) }],
    });
    assert.equal(answer.error, 'too-large');
    assert.equal(post(app, { action: 'content', key: TEAM_KEY, items: [{ id: 'en', en: 'z'.repeat(40001) }] }).error, 'too-large');
    assert.equal(values(app, CONTENT).length, 2, 'only the block that fits was written');
    assertClean(app);
  });

  it('refuses a column name that is not a plain column name', () => {
    const app = setup();
    const bad = [
      'notes with spaces',
      '受測者編號',
      'notes!',
      'a'.repeat(61),
      '',
      'notes/other',
      'notes;drop',
      '=notes',
      'notes\n2',
    ];
    for (const name of bad) {
      const answer = appendTo(app, { participant_id: 'p1', [name]: 'x' });
      assert.equal(answer.ok, false, JSON.stringify(name));
      assert.equal(answer.error, 'bad-request', JSON.stringify(name));
    }
    assert.deepEqual(values(app, RESPONSES)[0], RECORD_HEADER, 'no column was added');

    // The shapes that are allowed.
    for (const name of ['notes', 'q1', 'q_1', 'q.1', 'q-1', 'A'.repeat(60)]) {
      assert.equal(appendTo(app, { [name]: 'x' }).ok, true, name);
    }
    assertClean(app);
  });

  it('refuses a client_id that is not a plain id', () => {
    const app = setup();
    const bad = ['bad id', 'id/slash', 'a'.repeat(81), 'id#1', '編號', 7, true, ['id'], { id: 'x' }];
    for (const client_id of bad) {
      const answer = appendTo(app, { participant_id: 'p1', client_id });
      assert.equal(answer.ok, false, JSON.stringify(client_id));
      assert.equal(answer.error, 'bad-request', JSON.stringify(client_id));
    }
    assert.deepEqual(values(app, RESPONSES), [RECORD_HEADER]);

    for (const client_id of ['a', 'a'.repeat(80), 'a.b_c-1']) {
      assert.equal(appendTo(app, { client_id }).ok, true, client_id);
    }
    assertClean(app);
  });

  it('keeps only the newest 500 lines in the log', () => {
    // The log is filled by hand first - the way a long-running spreadsheet would already look -
    // and then ONE real POST has to bring it back down to MAX_LOG_ROWS. Doing it this way says
    // exactly WHICH lines were dropped, which 500 real requests cannot.
    const app = setup();
    const filler = 599;
    const lines = Array.from({ length: filler }, (_, i) => ['ts', 'check', 'ok', 'n' + (i + 1)]);
    app.book.sheet(LOG).getRange(2, 1, filler, LOG_HEADER.length).setValues(lines);
    assert.equal(app.book.sheet(LOG).getLastRow(), filler + 1);

    assert.equal(post(app, { action: 'check', key: TEAM_KEY }).ok, true);

    const rows = values(app, LOG);
    assert.equal(rows.length, MAX_LOG_ROWS + 1, 'the header plus 500 lines');
    assert.equal(app.book.sheet(LOG).getLastRow(), MAX_LOG_ROWS + 1);
    assert.deepEqual(rows[0], LOG_HEADER, 'the header row is never trimmed away');
    assert.equal(rows[1][3], 'n101', 'the oldest 100 lines were dropped from the top');
    assert.deepEqual(rows.at(-1).slice(1, 3), ['check', 'ok'], 'the newest line is at the bottom');
    assert.equal(app.book.sheet(LOG).getFrozenRows(), 1, 'the header stays frozen');

    // One more POST now trims exactly one line, so the log stays at its limit.
    assert.equal(post(app, { action: 'check', key: TEAM_KEY }).ok, true);
    assert.equal(values(app, LOG).length, MAX_LOG_ROWS + 1);
    assert.equal(values(app, LOG)[1][3], 'n102');
    assertClean(app);
  });

  it('keeps the log at 500 lines under more than 500 real requests', () => {
    // The same limit again, this time driven only through doPost: 520 requests, each one its own
    // execution of Code.gs. It takes about a second, which is worth it for a limit that is the
    // spreadsheet's only protection against growing without end.
    const app = setup();
    for (let i = 0; i < 520; i += 1) {
      assert.equal(post(app, { action: 'check', key: TEAM_KEY }).ok, true, `request ${i}`);
    }
    const rows = values(app, LOG);
    assert.equal(rows.length, MAX_LOG_ROWS + 1);
    assert.deepEqual(rows[0], LOG_HEADER);
    // The setup line was pushed off the top long ago; every line left is one of the 520 checks.
    assert.ok(rows.slice(1).every((row) => row[1] === 'check' && row[2] === 'ok'));
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 15. Requests that make no sense
// ---------------------------------------------------------------------------------------------

describe('bad requests', () => {
  it('answers unknown-action for a GET it does not know', () => {
    const app = setup();
    for (const parameter of [{}, { action: '' }, { action: 'Ping' }, { action: 'append' }, { action: 'nope' }]) {
      const answer = get(app, parameter);
      assert.equal(answer.ok, false, JSON.stringify(parameter));
      assert.equal(answer.error, 'unknown-action', JSON.stringify(parameter));
    }
    // A GET with no event object at all must not throw either.
    assert.equal(parse(app.doGet(undefined)).error, 'unknown-action');
    assert.equal(parse(app.doGet({})).error, 'unknown-action');
    assertClean(app);
  });

  it('answers unknown-action for a POST it does not know', () => {
    const app = setup();
    for (const action of [undefined, '', 'ping', 'published', 'PUBLISH', 'delete', 42, null, {}]) {
      const answer = post(app, { action, key: TEAM_KEY });
      assert.equal(answer.ok, false, JSON.stringify(action ?? null));
      assert.equal(answer.error, 'unknown-action', JSON.stringify(action ?? null));
    }
    assertClean(app);
  });

  it('answers unknown-tab for a tab that is not a record tab', () => {
    const app = setup();
    for (const tab of [undefined, '', 'log', 'content', 'published', SETTINGS, 'Responses', 'responses ', 7, null, ['responses']]) {
      for (const action of ['append', 'rows']) {
        const answer = post(app, { action, key: TEAM_KEY, tab, record: { participant_id: 'p1' } });
        assert.equal(answer.ok, false, `${action} ${JSON.stringify(tab ?? null)}`);
        assert.equal(answer.error, 'unknown-tab', `${action} ${JSON.stringify(tab ?? null)}`);
      }
    }
    // Nothing leaked into another tab.
    assert.deepEqual(values(app, CONTENT), [CONTENT_HEADER]);
    assertClean(app);
  });

  it('answers bad-request for a record that is missing or is not an object', () => {
    const app = setup();
    for (const record of [undefined, null, 'p1', 42, true, [{ participant_id: 'p1' }]]) {
      const answer = post(app, { action: 'append', key: TEAM_KEY, tab: RESPONSES, record });
      assert.equal(answer.ok, false, JSON.stringify(record ?? null));
      assert.equal(answer.error, 'bad-request', JSON.stringify(record ?? null));
    }
    assert.deepEqual(values(app, RESPONSES), [RECORD_HEADER]);

    // An empty record is a record: the script fills in the two columns it owns.
    const empty = post(app, { action: 'append', key: TEAM_KEY, tab: RESPONSES, record: {} });
    assert.equal(empty.ok, true);
    assert.match(String(values(app, RESPONSES)[1][1]), UUID_SHAPE);
    assertClean(app);
  });

  it('answers bad-request for a body that is not a JSON object, and never throws', () => {
    const app = setup();
    const bodies = [
      ['no body at all', undefined],
      ['empty text', ''],
      ['not JSON', 'hello'],
      ['broken JSON', '{"action":"check",'],
      ['a JSON array', '[1,2,3]'],
      ['a JSON string', '"check"'],
      ['a JSON number', '42'],
      ['a JSON boolean', 'true'],
      ['JSON null', 'null'],
      ['HTML', '<html><body>nope</body></html>'],
      ['a form body', 'action=check&key=' + TEAM_KEY],
    ];
    for (const [what, body] of bodies) {
      const answer = body === undefined
        ? parse(app.doPost({}))
        : post(app, body);
      assert.equal(answer.ok, false, what);
      assert.equal(answer.error, 'bad-request', what);
      assert.ok(!JSON.stringify(answer).includes('JSON.parse'), `${what}: no engine message leaks`);
    }

    // A POST with no event object at all, and one with a postData that has no contents.
    assert.equal(parse(app.doPost(undefined)).error, 'bad-request');
    assert.equal(parse(app.doPost({ postData: {} })).error, 'bad-request');

    // Nothing was written by any of them, and the log recorded them as "unknown".
    assert.deepEqual(values(app, RESPONSES), [RECORD_HEADER]);
    assert.ok(values(app, LOG).slice(1).every((row) => row[1] === 'setup' || row[1] === 'unknown'));
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 16. + 17. busy and server
// ---------------------------------------------------------------------------------------------

describe('failures', () => {
  it('answers busy while another request holds the script lock', () => {
    const app = setup();
    app.book.lockHeldElsewhere = true;

    const answer = post(app, { action: 'append', key: TEAM_KEY, tab: RESPONSES, record: { participant_id: 'p1' } });
    assert.deepEqual(answer, { ok: false, error: 'busy', message: '系統忙碌中，請稍後再試一次。' });
    assert.deepEqual(values(app, RESPONSES), [RECORD_HEADER], 'a busy request writes nothing');

    // A read-only GET still answers, because it does not need the lock once the tabs exist.
    assert.equal(get(app, { action: 'ping' }).ok, true);

    // When the other request lets go, the same POST works.
    app.book.lockHeldElsewhere = false;
    assert.equal(appendTo(app, { participant_id: 'p1' }).ok, true);
    assertClean(app);
  });

  it('answers server for an unexpected service failure, and leaks nothing', () => {
    const app = setup();
    // The record uses only columns that already exist, so the first setValues on "responses"
    // is the one that writes the row itself.
    app.book.intercept('setValues', () => { throw new Error('boom: secret detail'); }, { sheet: RESPONSES });

    const output = app.doPost(postEvent({
      action: 'append', key: TEAM_KEY, tab: RESPONSES, record: { participant_id: 'p1' },
    }));
    const raw = output.getContent();
    const answer = JSON.parse(raw);

    assert.deepEqual(answer, { ok: false, error: 'server', message: '伺服器發生錯誤，請稍後再試一次。' });
    assert.ok(!raw.includes('boom'), 'the thrown message must never reach the website');
    assert.ok(!raw.includes('secret'), 'and neither must anything it quoted');
    assert.equal(values(app, RESPONSES).length, 1, 'the row was not written');

    // The log kept the error TYPE only, never its message.
    const logged = values(app, LOG).at(-1);
    assert.deepEqual(logged.slice(1, 3), ['append', 'server']);
    assert.equal(logged[3], 'Error');
    assert.ok(!tabText(app, LOG).includes('boom'));

    // The service recovered: the next request works.
    assert.equal(appendTo(app, { participant_id: 'p1' }).ok, true);
    assertClean(app);
  });

  it('keeps answering when the log tab itself fails', () => {
    // A problem with the log must never make a request fail.
    const app = setup();
    app.book.intercept('setValues', () => { throw new Error('log is broken'); }, { sheet: LOG });
    const answer = appendTo(app, { participant_id: 'p1' });
    assert.equal(answer.ok, true, 'the record was still saved');
    assert.equal(values(app, RESPONSES).length, 2);
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 18. Security
// ---------------------------------------------------------------------------------------------

describe('security', () => {
  // One long run that touches everything, used by both tests below.
  function longRun() {
    const app = setup();
    const bodies = [];
    const callGet = (parameter) => { bodies.push(app.doGet(getEvent(parameter)).getContent()); };
    const callPost = (body, options) => { bodies.push(app.doPost(postEvent(body, options)).getContent()); };

    const SECRET_NOTE = 'DO-NOT-LOG-THIS-NOTE';
    const PARTICIPANT = 'participant-secret-001';

    callGet({ action: 'ping' });
    callGet({ action: 'published' });
    callGet({ action: 'content' });
    callGet({ action: 'nope' });
    callGet({});

    callPost({ action: 'check', key: TEAM_KEY });
    callPost({ action: 'check', key: 'wrong-but-long' });
    callPost({ action: 'check' });
    callPost({ action: 'check', key: TEAM_KEY.slice(0, -1) });
    callPost('not json at all, key=' + TEAM_KEY);
    callPost([TEAM_KEY]);
    callPost({ action: 'nope', key: TEAM_KEY });

    callPost({
      action: 'append', key: TEAM_KEY, tab: RESPONSES,
      record: { participant_id: PARTICIPANT, notes: SECRET_NOTE, q1: '=1+1', score: 4 },
    });
    callPost({
      action: 'append', key: TEAM_KEY, tab: RESPONSES,
      record: { participant_id: PARTICIPANT, notes: SECRET_NOTE },
      unique: 'participant_id',
    });
    callPost({
      action: 'append', key: TEAM_KEY, tab: RESPONSES,
      record: { participant_id: PARTICIPANT, notes: SECRET_NOTE + '-2' },
      unique: 'participant_id', mode: 'replace',
    });
    callPost({
      action: 'append', key: TEAM_KEY, tab: INTERVIEWS,
      record: { participant_id: PARTICIPANT, quote: SECRET_NOTE },
    });
    callPost({ action: 'append', key: TEAM_KEY, tab: 'log', record: {} });
    callPost({ action: 'append', key: TEAM_KEY, tab: RESPONSES });
    callPost({ action: 'append', key: TEAM_KEY, tab: RESPONSES, record: { 'bad name': 1 } });
    callPost({ action: 'append', key: TEAM_KEY, tab: RESPONSES, record: { client_id: 'bad id' } });
    callPost({
      action: 'append', key: TEAM_KEY, tab: RESPONSES,
      record: { participant_id: 'p-big', notes: 'n'.repeat(20001) },
    });

    callPost({ action: 'rows', key: TEAM_KEY, tab: RESPONSES });
    callPost({ action: 'rows', key: TEAM_KEY, tab: INTERVIEWS });
    callPost({ action: 'content', key: TEAM_KEY, items: [{ id: 'intro', zh: SECRET_NOTE, en: 'x' }] });
    callPost({ action: 'content', key: TEAM_KEY, items: 'nope' });
    callPost({ action: 'publish', key: TEAM_KEY, snapshot: { note: SECRET_NOTE, pad: 'y'.repeat(90000) } });
    callPost({ action: 'publish', key: TEAM_KEY, snapshot: { pad: 'y'.repeat(900000) } });
    callPost({ action: 'publish', key: TEAM_KEY });
    callGet({ action: 'published' });
    callGet({ action: 'content' });
    callPost({ action: 'unpublish', key: TEAM_KEY });
    callGet({ action: 'ping' });

    // Both failure paths, last, because they change the fake's state.
    app.book.intercept('setValues', () => { throw new Error('boom'); }, { sheet: RESPONSES });
    callPost({ action: 'append', key: TEAM_KEY, tab: RESPONSES, record: { participant_id: 'p-boom' } });
    app.book.lockHeldElsewhere = true;
    callPost({ action: 'check', key: TEAM_KEY });
    app.book.lockHeldElsewhere = false;

    return { app, bodies, SECRET_NOTE, PARTICIPANT };
  }

  it('never writes the key or any record content into the log', () => {
    const { app, SECRET_NOTE, PARTICIPANT } = longRun();
    const log = tabText(app, LOG);

    assert.ok(log.length > 0, 'the log really was written');
    assert.equal(values(app, LOG).length > 10, true, 'the long run produced many log lines');

    // The key, above everything else.
    assert.ok(!log.includes(TEAM_KEY), 'the team key must never appear in the log');

    // No record content: not a note, not a participant id. log_ is only ever called with fixed
    // words, row numbers and counts, so neither may be anywhere in the tab.
    assert.ok(!log.includes(SECRET_NOTE), 'a free-text answer must never appear in the log');
    assert.ok(!log.includes(PARTICIPANT), 'a participant id must never appear in the log');
    assert.ok(!log.includes('boom'), 'a thrown message must never appear in the log');
    assert.ok(!log.includes('yyyy'), 'a published snapshot must never appear in the log');

    // What the log DOES hold: the action, the result and a note made of counts and row numbers.
    const actions = new Set(values(app, LOG).slice(1).map((row) => String(row[1])));
    assert.deepEqual(
      [...actions].sort(),
      ['append', 'check', 'content', 'publish', 'rows', 'setup', 'unknown', 'unpublish'],
    );
    for (const row of values(app, LOG).slice(1)) {
      assert.match(String(row[0]), ISO_SHAPE, 'every line is stamped');
      assert.ok(String(row[3]).length < 60, 'a note is short: words, counts and row numbers');
    }
    assertClean(app, 'during the long run');
  });

  it('never puts the key in any response body, on any path', () => {
    const { bodies } = longRun();

    assert.ok(bodies.length > 25, 'the long run really did call everything');
    bodies.forEach((body, i) => {
      assert.ok(body.length > 0, `answer ${i} is not empty`);
      assert.doesNotThrow(() => JSON.parse(body), `answer ${i} is JSON`);
      assert.ok(!body.includes(TEAM_KEY), `answer ${i} must not contain the team key: ${body.slice(0, 200)}`);
      // Not even a piece of it that would make guessing easier.
      assert.ok(!body.includes(TEAM_KEY.slice(0, 10)), `answer ${i} must not contain part of the key`);
      assert.ok(!body.includes('boom'), `answer ${i} must not leak a thrown message`);
    });

    // Every answer says plainly whether it worked.
    for (const body of bodies) assert.equal(typeof JSON.parse(body).ok, 'boolean');
  });

  it('never returns the key even when it is asked for as a tab or a column', () => {
    const app = setup();
    const attempts = [
      { action: 'rows', key: TEAM_KEY, tab: SETTINGS },
      { action: 'rows', key: TEAM_KEY, tab: '設定!B1' },
      { action: 'append', key: TEAM_KEY, tab: SETTINGS, record: { participant_id: 'p1' } },
      { action: 'content', key: TEAM_KEY, items: [{ id: 'settings' }] },
    ];
    for (const body of attempts) {
      const raw = app.doPost(postEvent(body)).getContent();
      assert.ok(!raw.includes(TEAM_KEY), JSON.stringify(body));
    }
    // And the key is still only in the one cell it belongs in.
    assert.equal(values(app, SETTINGS)[0][1], TEAM_KEY);
    for (const tab of [RESPONSES, INTERVIEWS, CONTENT, PUBLISHED, LOG]) {
      assert.ok(!tabText(app, tab).includes(TEAM_KEY), `the key must not be in ${tab}`);
    }
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// 19. The script must never misuse the spreadsheet service
// ---------------------------------------------------------------------------------------------

describe('spreadsheet service', () => {
  it('writes only while holding the lock and flushes before letting it go', () => {
    const app = setup();
    appendTo(app, { participant_id: 'p1', notes: 'a' });
    post(app, { action: 'content', key: TEAM_KEY, items: [{ id: 'intro', zh: 'a', en: 'b' }] });
    post(app, { action: 'publish', key: TEAM_KEY, snapshot: { a: 1 } });
    post(app, { action: 'unpublish', key: TEAM_KEY });
    post(app, { action: 'rows', key: TEAM_KEY, tab: RESPONSES });
    get(app, { action: 'ping' });

    assert.deepEqual(app.book.problems, []);
    assert.deepEqual(app.book.formulaWrites, []);
    assert.ok(app.book.flushes > 0, 'every locked request flushes');
    assert.ok(app.book.lockWaits.every((ms) => ms === 20000), 'the lock is always waited for the same way');
  });
});

// ---------------------------------------------------------------------------------------------
// 20. The spreadsheet menu
// ---------------------------------------------------------------------------------------------

describe('the spreadsheet menu', () => {
  it('adds the UX 測試 menu when the spreadsheet is opened', () => {
    const app = loadScript();
    app.run('onOpen');
    assert.deepEqual(app.book.menus, [
      { caption: 'UX 測試', items: [{ caption: '建立工作表 / 檢查設定', functionName: 'menuSetup' }] },
    ]);
    // onOpen only draws the menu: it creates nothing.
    assert.deepEqual(app.book.sheetNames(), ['工作表1']);
    assertClean(app);
  });

  it('does not fail where there is no user interface', () => {
    const app = loadScript();
    app.book.uiAvailable = false;
    assert.doesNotThrow(() => app.run('onOpen'));
    assert.deepEqual(app.book.menus, []);
    assertClean(app);
  });

  it('reports the missing key, then reports that it is set, without ever showing it', () => {
    const app = loadScript();
    app.run('menuSetup');

    assert.equal(app.book.alerts.length, 1);
    const first = app.book.alerts[0].prompt;
    assert.match(first, /已建立工作表/, 'it says which tabs it created');
    for (const tab of ALL_TABS) assert.ok(first.includes(tab), `the report names ${tab}`);
    assert.match(first, /還沒有設定團隊金鑰/, 'it says the key is still missing');

    // A key that is too short still counts as missing.
    app.book.type(SETTINGS, 'B1', 'short12');
    app.run('menuSetup');
    assert.match(app.book.alerts[1].prompt, /還沒有設定團隊金鑰/);

    app.book.type(SETTINGS, 'B1', TEAM_KEY);
    app.run('menuSetup');
    const third = app.book.alerts[2].prompt;
    assert.match(third, /所有工作表都已經建立好了/, 'nothing left to create');
    assert.match(third, /團隊金鑰已經設定好了/);
    assert.ok(!third.includes(TEAM_KEY), 'the report must never show the key itself');

    // No alert ever shows the key.
    for (const alert of app.book.alerts) assert.ok(!alert.prompt.includes(TEAM_KEY));
    assertClean(app);
  });

  it('leaves the report in the execution log when there is no user interface', () => {
    const app = loadScript();
    app.book.uiAvailable = false;
    app.run('menuSetup');
    assert.deepEqual(app.book.alerts, []);
    assert.equal(app.book.consoleLines.length, 1);
    assert.match(app.book.consoleLines[0], /已建立工作表/);
    assert.ok(!app.book.consoleLines[0].includes(TEAM_KEY));
    assertClean(app);
  });

  it('reports busy instead of throwing when the lock is held elsewhere', () => {
    const app = setup();
    app.book.lockHeldElsewhere = true;
    assert.doesNotThrow(() => app.run('menuSetup'));
    assert.match(app.book.alerts.at(-1).prompt, /忙碌/);
    assertClean(app);
  });
});

// ---------------------------------------------------------------------------------------------
// State that carries over from one request to the next
// ---------------------------------------------------------------------------------------------

test('nothing but the spreadsheet survives from one request to the next', () => {
  // Each request is a fresh execution of Code.gs, exactly as in Apps Script. What the website
  // sees across requests may therefore only come from the spreadsheet itself.
  const app = setup();
  app.clock.set('2026-12-15T06:00:00.000Z');
  appendTo(app, { participant_id: 'p1', client_id: 'visit-1', notes: 'kept' });
  post(app, { action: 'content', key: TEAM_KEY, items: [{ id: 'intro', zh: '你好', en: 'Hi' }] });
  post(app, { action: 'publish', key: TEAM_KEY, snapshot: { done: true } });

  assert.deepEqual(get(app, { action: 'ping' }), {
    ok: true,
    service: 'watsons-ux-sheets',
    protocol: 1,
    keySet: true,
    counts: { responses: 1, interviews: 0 },
    publishedAt: '2026-12-15T06:00:00.000Z',
  });
  assert.deepEqual(post(app, { action: 'rows', key: TEAM_KEY, tab: RESPONSES }).rows[0], [
    '2026-12-15T06:00:00.000Z', 'visit-1', 'p1', 'kept',
  ]);
  assert.deepEqual(get(app, { action: 'content' }).items[0].zh, '你好');
  assert.deepEqual(get(app, { action: 'published' }).snapshot, { done: true });
  assertClean(app);
});
