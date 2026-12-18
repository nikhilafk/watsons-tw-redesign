/**
 * ============================================================================
 *  Watsons UX 測試 ── Google 試算表資料收集（Apps Script 網頁應用程式）
 * ============================================================================
 *
 *  這是什麼？
 *    專題網站放在 GitHub Pages，沒有自己的伺服器。這支指令碼讓網站可以把每位
 *    受測者的結果寫進團隊的 Google 試算表，也讓網站讀取團隊「發佈」的結果與文字。
 *
 *  怎麼安裝？（只需要做一次）
 *    1. 打開團隊的 Google 試算表，點選單「擴充功能 > Apps Script」
 *       （Extensions > Apps Script）。
 *    2. 把編輯器裡原有的程式碼全部刪除，貼上這個檔案的全部內容，按「儲存」。
 *    3. 回到試算表並重新整理網頁。選單列會多出「UX 測試」，點
 *       「建立工作表 / 檢查設定」。第一次執行時 Google 會要求授權，請允許。
 *    4. 到「設定」工作表，在 B1 儲存格輸入團隊自己決定的金鑰（至少 8 個字元）。
 *    5. 回到 Apps Script，點「部署 > 新增部署作業」（Deploy > New deployment），
 *       類型選「網頁應用程式」（Web app），「執行身分」選「我」（Me），
 *       「誰可以存取」選「所有人」（Anyone），按「部署」。
 *    6. 複製結尾是 /exec 的網頁應用程式網址，貼到專題網站的設定頁。
 *
 *  請注意
 *    - 金鑰只放在「設定」工作表的 B1。不要寫進程式碼，也不要公開分享。
 *    - 這支指令碼建立的工作表（設定、responses、interviews、content、published、
 *      log）請不要改名；各工作表第一列的欄位名稱也請不要修改或搬動。
 *    - 之後如果更新了這份程式碼，要到「部署 > 管理部署作業」編輯並選擇
 *      「新版本」，網站才會用到新的程式。
 * ============================================================================
 */

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SERVICE_NAME = 'watsons-ux-sheets';
const PROTOCOL_VERSION = 1;

// Tab (sheet) names. ensureSetup_() creates any tab that is missing.
const TAB_SETTINGS = '設定';
const TAB_RESPONSES = 'responses';
const TAB_INTERVIEWS = 'interviews';
const TAB_CONTENT = 'content';
const TAB_PUBLISHED = 'published';
const TAB_LOG = 'log';
const ALL_TABS = [TAB_SETTINGS, TAB_RESPONSES, TAB_INTERVIEWS, TAB_CONTENT, TAB_PUBLISHED, TAB_LOG];

// The tabs that hold one row per participant. Only these work with "append" and "rows".
const RECORD_TABS = [TAB_RESPONSES, TAB_INTERVIEWS];

// What a new tab starts with.
const RECORD_HEADER = ['submitted_at', 'client_id', 'participant_id'];
const CONTENT_HEADER = ['id', 'zh', 'en', 'updated_at'];
const LOG_HEADER = ['timestamp', 'action', 'result', 'note'];
const KEY_LABEL = '團隊金鑰（team key）';
const HELP_LABEL = '說明';
const HELP_TEXT = '請在 B1 輸入團隊金鑰（至少 8 個字元）。網站要有這組金鑰才能寫入資料，請不要公開分享。';

// The actions a POST request may ask for.
const POST_ACTIONS = ['check', 'append', 'rows', 'publish', 'unpublish', 'content'];

// Limits of protocol v1.
const MIN_KEY_LENGTH = 8;
const MAX_RECORD_FIELDS = 200;
const MAX_VALUE_LENGTH = 20000;
const MAX_SNAPSHOT_LENGTH = 900000;
const MAX_CONTENT_LENGTH = 40000;
const CHUNK_LENGTH = 40000; // one cell can hold at most 50,000 characters
const MAX_LOG_ROWS = 500;
const LOCK_WAIT_MS = 20000;
const ID_PATTERN = /^[A-Za-z0-9._-]{1,80}$/;
const COLUMN_PATTERN = /^[A-Za-z0-9_.-]{1,60}$/;

// Text a spreadsheet could mistake for a formula: its first visible character is = + - or @
// (＝ ＋ － ＠ are the full-width forms of the same four characters).
// Text that starts with an apostrophe is included too, because a spreadsheet swallows it.
const RISKY_TEXT = /^(\s*[=+\-@＝＋－＠]|')/;

// Cell formats: "@" is plain text, "General" is the normal automatic format.
const TEXT_FORMAT = '@';
const AUTO_FORMAT = 'General';

// The default message for each error code: short, for people, in Traditional Chinese.
const MESSAGES = {
  'bad-request': '請求的格式不正確。',
  'bad-key': '團隊金鑰不正確。',
  'no-key-set': '試算表還沒有設定團隊金鑰：請到「設定」工作表的 B1 輸入至少 8 個字元。',
  'unknown-action': '不支援這個動作。',
  'unknown-tab': '工作表只能是 responses 或 interviews。',
  'duplicate': '這個受測者編號已經有一筆資料了。',
  'too-large': '資料太大，超過上限。',
  'busy': '系統忙碌中，請稍後再試一次。',
  'server': '伺服器發生錯誤，請稍後再試一次。'
};

// ---------------------------------------------------------------------------
// Web app entry points
// ---------------------------------------------------------------------------

// GET requests are public: they need no key. They only read, except that the very first
// request creates the tabs.
function doGet(e) {
  try {
    if (missingTabs_().length > 0) locked_(ensureSetup_);
    const action = e && e.parameter ? e.parameter.action : '';
    if (action === 'ping') return json_(getPing_());
    if (action === 'published') return json_(getPublished_());
    if (action === 'content') return json_(getContent_());
    return fail_('unknown-action');
  } catch (err) {
    return json_(failureOf_(err));
  }
}

// POST requests always need the team key. The whole request runs while holding the script
// lock, so two requests can never write at the same moment.
function doPost(e) {
  try {
    return json_(locked_(() => keyedRequest_(e)));
  } catch (err) {
    return json_(failureOf_(err));
  }
}

// Runs one POST request and writes one line about it in the log tab.
function keyedRequest_(e) {
  const entry = { action: 'unknown', note: '' };
  let answer;
  try {
    answer = runAction_(e, entry);
  } catch (err) {
    answer = failureOf_(err);
    // Our own messages are fixed sentences. Of any other error only its type is kept,
    // because its message could quote what was sent.
    entry.note = err && err.failure ? answer.message : String(err && err.name);
  }
  log_(entry.action, answer.ok ? 'ok' : answer.error, entry.note);
  return answer;
}

// Checks the request, then hands it to the function of its action.
function runAction_(e, entry) {
  ensureSetup_();
  const body = readBody_(e);
  if (POST_ACTIONS.indexOf(body.action) !== -1) entry.action = body.action;
  checkKey_(body.key);
  if (entry.action === 'check') return postCheck_();
  if (entry.action === 'append') return postAppend_(body, entry);
  if (entry.action === 'rows') return postRows_(body, entry);
  if (entry.action === 'publish') return postPublish_(body, entry);
  if (entry.action === 'unpublish') return postUnpublish_();
  if (entry.action === 'content') return postContent_(body, entry);
  return fail_('unknown-action');
}

// ---------------------------------------------------------------------------
// GET actions (public)
// ---------------------------------------------------------------------------

// ?action=ping : is the service alive, is a key set, how much has been collected.
function getPing_() {
  return {
    ok: true,
    service: SERVICE_NAME,
    protocol: PROTOCOL_VERSION,
    keySet: teamKey_().length >= MIN_KEY_LENGTH,
    counts: { responses: countRecords_(TAB_RESPONSES), interviews: countRecords_(TAB_INTERVIEWS) },
    publishedAt: publishedAt_()
  };
}

// ?action=published : the snapshot the team published last, or nulls when there is none.
// A1 holds the time, the cells below it hold the JSON text in pieces.
function getPublished_() {
  const sheet = sheet_(TAB_PUBLISHED);
  const lastRow = sheet.getLastRow();
  const cells = lastRow === 0 ? [] : sheet.getRange(1, 1, lastRow, 1).getValues().map((row) => String(row[0]));
  if (cells.length < 2 || cells[0] === '') return { ok: true, publishedAt: null, snapshot: null };
  return { ok: true, publishedAt: cells[0], snapshot: JSON.parse(cells.slice(1).join('')) };
}

// ?action=content : every text block the team has written.
function getContent_() {
  const items = [];
  contentRows_().forEach((row) => {
    const id = row[0].trim();
    if (id !== '') items.push({ id: id, zh: row[1], en: row[2], updatedAt: row[3] });
  });
  return { ok: true, items: items };
}

// ---------------------------------------------------------------------------
// POST actions (the team key has already been checked)
// ---------------------------------------------------------------------------

// "check" : lets the website test a key. Getting this far means the key was right.
function postCheck_() {
  return { ok: true };
}

// "append" : saves one record (one participant) as one row of "responses" or "interviews".
function postAppend_(body, entry) {
  const tab = recordTab_(body.tab);
  const record = checkRecord_(body.record);
  const unique = uniqueRule_(body, record);
  const sheet = sheet_(tab);
  const table = readTable_(sheet);

  // The same record sent again (a retry after a bad connection): change nothing.
  const savedRow = findRow_(table, 'client_id', (cell) => String(cell) === record.client_id);
  if (savedRow > 0) {
    entry.note = tab + ' 第 ' + savedRow + ' 列（重複送出，未變更）';
    return { ok: true, row: savedRow, replaced: false, duplicateOfClientId: true };
  }

  // Another row already has the same unique value, for example the same participant.
  const existingRow = unique ? findRow_(table, unique.column, (cell) => fold_(cell) === unique.value) : 0;
  if (existingRow > 0 && unique.mode === 'reject') {
    fail_('duplicate', MESSAGES.duplicate, { existingRow: existingRow });
  }

  // Save: over the existing row when replacing, otherwise as a new row at the bottom.
  const row = existingRow > 0 ? existingRow : table.rows.length + 2;
  const header = growHeader_(sheet, table.header, Object.keys(record));
  writeBlock_(sheet, row, 1, [header.map((name) => field_(record, name))]);
  entry.note = tab + ' 第 ' + row + ' 列' + (existingRow > 0 ? '（覆寫）' : '');
  return { ok: true, row: row, replaced: existingRow > 0, duplicateOfClientId: false };
}

// "rows" : everything in "responses" or "interviews", for the team's results page.
function postRows_(body, entry) {
  const tab = recordTab_(body.tab);
  const table = readTable_(sheet_(tab));
  entry.note = tab + ' 共 ' + table.rows.length + ' 列';
  return { ok: true, header: table.header, rows: table.rows };
}

// "publish" : stores a snapshot that anyone can read with ?action=published.
// One cell is too small for it, so the JSON text is cut into pieces: A1 = time, A2... = pieces.
function postPublish_(body, entry) {
  if (!isObject_(body.snapshot)) fail_('bad-request', '缺少 snapshot，或 snapshot 不是物件。');
  const text = JSON.stringify(body.snapshot);
  if (text.length > MAX_SNAPSHOT_LENGTH) fail_('too-large', '快照太大，上限是 900,000 個字元。');
  const publishedAt = new Date().toISOString();
  const chunks = chunk_(text, CHUNK_LENGTH);
  const sheet = sheet_(TAB_PUBLISHED);
  const oldRows = sheet.getLastRow();
  const cells = [publishedAt].concat(chunks);
  while (cells.length < oldRows) cells.push(''); // wipe what is left of an older, longer snapshot
  writeBlock_(sheet, 1, 1, cells.map((cell) => [cell]));
  entry.note = chunks.length + ' 個區塊';
  return { ok: true, publishedAt: publishedAt, chunks: chunks.length };
}

// "unpublish" : removes the published snapshot.
function postUnpublish_() {
  sheet_(TAB_PUBLISHED).clearContents();
  return { ok: true };
}

// "content" : saves text blocks. A block whose id already exists is updated in its own row,
// a new id gets a new row at the bottom. Rows that were not sent are not touched.
function postContent_(body, entry) {
  const items = body.items;
  if (!Array.isArray(items)) fail_('bad-request', 'items 必須是陣列。');
  items.forEach(checkContentItem_);
  const sheet = sheet_(TAB_CONTENT);
  const ids = contentRows_().map((row) => row[0].trim());
  const now = new Date().toISOString();
  const written = [];
  items.forEach((item) => {
    let index = ids.indexOf(item.id);
    if (index === -1) index = ids.push(item.id) - 1;
    writeBlock_(sheet, index + 2, 1, [[item.id, item.zh, item.en, now]]);
    if (written.indexOf(index) === -1) written.push(index);
  });
  entry.note = written.length + ' 則文字';
  return { ok: true, updated: written.length };
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

// Creates every tab that does not exist yet and returns the names of the new ones.
// Tabs that already exist are never touched, so this is safe to run again and again.
function ensureSetup_() {
  const created = missingTabs_();
  created.forEach((name) => createTab_(name));
  if (created.length > 0) log_('setup', 'ok', '建立工作表：' + created.join('、'));
  return created;
}

function missingTabs_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  return ALL_TABS.filter((name) => !book.getSheetByName(name));
}

// Adds one tab at the end of the spreadsheet and writes what it starts with.
function createTab_(name) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.insertSheet(name, book.getNumSheets());
  if (name === TAB_PUBLISHED) return; // stays empty until the team publishes
  if (name === TAB_SETTINGS) {
    writeBlock_(sheet, 1, 1, [[KEY_LABEL, ''], [HELP_LABEL, HELP_TEXT]]);
    sheet.getRange(1, 2).setNumberFormat(TEXT_FORMAT); // whatever the team types as key stays text
    return;
  }
  const header = name === TAB_CONTENT ? CONTENT_HEADER : name === TAB_LOG ? LOG_HEADER : RECORD_HEADER;
  writeBlock_(sheet, 1, 1, [header]);
  sheet.setFrozenRows(1);
}

// ---------------------------------------------------------------------------
// Helpers: checking what was sent
// ---------------------------------------------------------------------------

// The POST body as an object. It is sent as text/plain and must be a JSON object.
function readBody_(e) {
  let body = null;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    // Not JSON, or no body at all. The error is dropped on purpose: its message can quote
    // the text that was sent, and that text may contain the key.
  }
  if (!isObject_(body)) fail_('bad-request', '請求的內容必須是 JSON 物件。');
  return body;
}

// The team key as typed in 設定!B1. It is only ever compared: never returned, never logged.
function teamKey_() {
  return String(sheet_(TAB_SETTINGS).getRange(1, 2).getDisplayValue()).trim();
}

function checkKey_(given) {
  const teamKey = teamKey_();
  if (teamKey.length < MIN_KEY_LENGTH) fail_('no-key-set');
  if (typeof given !== 'string' || given.trim() !== teamKey) fail_('bad-key');
}

function recordTab_(tab) {
  if (RECORD_TABS.indexOf(tab) === -1) fail_('unknown-tab');
  return tab;
}

// Checks a record against the protocol limits, and fills in the two columns the script
// owns: client_id (when the website sent none) and submitted_at (always the script's clock).
function checkRecord_(record) {
  if (!isObject_(record)) fail_('bad-request', '缺少 record，或 record 不是物件。');
  const names = Object.keys(record);
  if (names.length > MAX_RECORD_FIELDS) fail_('too-large', '一筆資料最多 200 個欄位。');
  names.forEach((name) => {
    if (!COLUMN_PATTERN.test(name)) {
      fail_('bad-request', '欄位名稱只能使用英文字母、數字、底線、點和連字號，最多 60 個字元。');
    }
    if (String(cellValue_(record[name])).length > MAX_VALUE_LENGTH) {
      fail_('too-large', '每個欄位最多 20,000 個字元。');
    }
  });
  const sentId = field_(record, 'client_id');
  if (sentId === '' || sentId === null) record.client_id = Utilities.getUuid();
  if (typeof record.client_id !== 'string' || !ID_PATTERN.test(record.client_id)) {
    fail_('bad-request', 'client_id 只能使用英文字母、數字、點、底線和連字號，最多 80 個字元。');
  }
  record.submitted_at = new Date().toISOString();
  return record;
}

// Reads the optional "unique" rule of an append request: which column may not repeat, and
// what to do when it does ("reject" or "replace"). Returns null when there is no rule.
function uniqueRule_(body, record) {
  if (body.unique === undefined || body.unique === null) return null;
  if (typeof body.unique !== 'string' || !COLUMN_PATTERN.test(body.unique)) {
    fail_('bad-request', 'unique 必須是欄位名稱。');
  }
  const mode = body.mode === undefined || body.mode === null ? 'reject' : body.mode;
  if (mode !== 'reject' && mode !== 'replace') fail_('bad-request', 'mode 只能是 reject 或 replace。');
  const sent = field_(record, body.unique);
  const value = typeof sent === 'string' || typeof sent === 'number' ? fold_(sent) : '';
  if (value === '') fail_('bad-request', 'unique 指定的欄位不能空白。');
  return { column: body.unique, value: value, mode: mode };
}

function checkContentItem_(item) {
  if (!isObject_(item)) fail_('bad-request', 'items 裡的每一項都必須是物件。');
  if (typeof item.id !== 'string' || !ID_PATTERN.test(item.id)) {
    fail_('bad-request', 'id 只能使用英文字母、數字、點、底線和連字號，最多 80 個字元。');
  }
  [item.zh, item.en].forEach((text) => {
    if (text === undefined || text === null) return; // stored as an empty cell
    if (typeof text !== 'string') fail_('bad-request', 'zh 和 en 必須是文字。');
    if (text.length > MAX_CONTENT_LENGTH) fail_('too-large', '每段文字最多 40,000 個字元。');
  });
}

// ---------------------------------------------------------------------------
// Helpers: reading the spreadsheet
// ---------------------------------------------------------------------------

function sheet_(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

// A whole tab in one read: the header row as text, and every row below it.
function readTable_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  if (lastRow === 0 || lastColumn === 0) return { header: [], rows: [] };
  const values = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
  return { header: values[0].map(String), rows: values.slice(1) };
}

// The sheet row (2 or more) whose cell in the named column matches, or 0 when there is none.
function findRow_(table, column, matches) {
  const index = table.header.indexOf(column);
  if (index === -1) return 0;
  for (let i = 0; i < table.rows.length; i++) {
    if (matches(table.rows[i][index])) return i + 2;
  }
  return 0;
}

// The content tab without its header row, as text, always four columns wide.
function contentRows_() {
  const sheet = sheet_(TAB_CONTENT);
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  return sheet.getRange(2, 1, count, CONTENT_HEADER.length).getDisplayValues();
}

function countRecords_(tab) {
  return Math.max(0, sheet_(tab).getLastRow() - 1);
}

function publishedAt_() {
  const value = sheet_(TAB_PUBLISHED).getRange(1, 1).getValue();
  return value === '' ? null : String(value);
}

// ---------------------------------------------------------------------------
// Helpers: writing the spreadsheet
// ---------------------------------------------------------------------------

// Makes sure the header row has a column for every name, adding new ones on the right.
// Existing columns are never moved or removed. Returns the complete header.
function growHeader_(sheet, header, names) {
  const added = [];
  RECORD_HEADER.concat(names).forEach((name) => {
    if (header.indexOf(name) === -1 && added.indexOf(name) === -1) added.push(name);
  });
  if (added.length > 0) writeBlock_(sheet, 1, header.length + 1, [added]);
  return header.concat(added);
}

// Writes a block of rows starting at (row, column). EVERY value this script writes goes
// through here, so every value is sanitised. Formats are set first and values second: a
// cell must already be "plain text" when its text arrives.
function writeBlock_(sheet, row, column, rows) {
  const cells = rows.map((values) => values.map((value) => sanitise_(value)));
  growGrid_(sheet, row + cells.length - 1, column + cells[0].length - 1);
  const range = sheet.getRange(row, column, cells.length, cells[0].length);
  range.setNumberFormats(cells.map((values) => values.map((cell) => formatFor_(cell))));
  range.setValues(cells);
}

// Adds rows and columns at the end of a sheet until it is at least this big.
function growGrid_(sheet, rows, columns) {
  const maxRows = sheet.getMaxRows();
  const maxColumns = sheet.getMaxColumns();
  if (rows > maxRows) sheet.insertRowsAfter(maxRows, rows - maxRows);
  if (columns > maxColumns) sheet.insertColumnsAfter(maxColumns, columns - maxColumns);
}

// The protocol's "Values" rule: what one JSON value becomes in a cell.
function cellValue_(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return isFinite(value) ? value : String(value);
  if (typeof value === 'boolean' || typeof value === 'string') return value;
  return JSON.stringify(value); // objects and arrays are kept as JSON text
}

// Makes a value safe to put in a cell. Text that a spreadsheet could read as a formula gets
// a leading apostrophe, which tells the spreadsheet "this is text, do not calculate it".
// The apostrophe does not become part of the value: reading the cell gives the original text.
function sanitise_(value) {
  const cell = cellValue_(value);
  return typeof cell === 'string' && RISKY_TEXT.test(cell) ? "'" + cell : cell;
}

// The cell format that goes with a sanitised value. Ordinary text gets "plain text", so that
// "007" or "2026-12-10" are not turned into a number or a date. Everything else keeps the
// automatic format: numbers stay numbers the team can average, and for text that carries an
// apostrophe the apostrophe already does the job.
function formatFor_(cell) {
  const ordinaryText = typeof cell === 'string' && cell !== '' && cell.charAt(0) !== "'";
  return ordinaryText ? TEXT_FORMAT : AUTO_FORMAT;
}

// Adds one line to the log tab and keeps only the newest 500 lines. Callers pass fixed words,
// row numbers and counts only: never the key, a record or a snapshot.
function log_(action, result, note) {
  try {
    const sheet = sheet_(TAB_LOG);
    writeBlock_(sheet, sheet.getLastRow() + 1, 1, [[new Date().toISOString(), action, result, note]]);
    const extra = sheet.getLastRow() - 1 - MAX_LOG_ROWS;
    if (extra > 0) sheet.deleteRows(2, extra);
  } catch (err) {
    // A problem with the log must never make a request fail.
  }
}

// ---------------------------------------------------------------------------
// Helpers: answers, errors, the lock, small tools
// ---------------------------------------------------------------------------

// Apps Script cannot set a status code: every answer is "200" with a JSON body.
function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

// Stops the request with a protocol error. doGet/doPost turn it into the JSON answer
// { ok: false, error: code, message: ... }. The messages are fixed sentences: nothing that
// was sent is ever repeated in them.
function fail_(code, message, extra) {
  const err = new Error(code);
  err.failure = Object.assign({ ok: false, error: code, message: message || MESSAGES[code] }, extra);
  throw err;
}

// The JSON answer for anything that was thrown. An error that did not come from fail_() is
// unexpected: it becomes "server", and its own message is never passed on.
function failureOf_(err) {
  if (err && err.failure) return err.failure;
  return { ok: false, error: 'server', message: MESSAGES.server };
}

// Runs work() while holding the script lock, so that only one request at a time changes the
// spreadsheet. Stops with "busy" when the lock cannot be had within 20 seconds.
function locked_(work) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(LOCK_WAIT_MS);
  } catch (err) {
    fail_('busy');
  }
  try {
    return work();
  } finally {
    SpreadsheetApp.flush(); // really save everything before the next request may start
    lock.releaseLock();
  }
}

// True for a JSON object such as {"a": 1}. False for arrays, null, text and numbers.
function isObject_(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// A record's own value for a column name, or "" when it has none. Asking for the record's
// OWN property matters: every JavaScript object also has built-in properties such as
// "constructor", and a column may well be called that.
function field_(record, name) {
  return Object.prototype.hasOwnProperty.call(record, name) ? record[name] : '';
}

// Trimmed and lower-cased, for comparing values such as participant ids.
function fold_(value) {
  return String(value).trim().toLowerCase();
}

// Cuts text into pieces of at most `size` characters. An emoji or a rare Chinese character
// takes two units of a JavaScript string; such a pair is never split over two cells.
function chunk_(text, size) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    const lastUnit = text.charCodeAt(end - 1);
    const firstHalfOfPair = lastUnit >= 0xd800 && lastUnit <= 0xdbff;
    if (firstHalfOfPair && end < text.length && end - start > 1) end -= 1;
    chunks.push(text.slice(start, end));
    start = end;
  }
  return chunks;
}

// ---------------------------------------------------------------------------
// Spreadsheet menu
// ---------------------------------------------------------------------------

// Runs by itself when someone opens the spreadsheet: adds the "UX 測試" menu.
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('UX 測試')
      .addItem('建立工作表 / 檢查設定', 'menuSetup')
      .addToUi();
  } catch (err) {
    // No user interface here (for example inside the web app): there is no menu to add.
  }
}

// The menu item: creates missing tabs, then tells the team what is left to do.
function menuSetup() {
  let report;
  try {
    report = setupReport_(locked_(ensureSetup_));
  } catch (err) {
    report = failureOf_(err).message;
  }
  try {
    SpreadsheetApp.getUi().alert(report);
  } catch (err) {
    console.log(report); // no user interface: leave the report in the execution log
  }
}

function setupReport_(created) {
  const tabs = created.length > 0 ? '已建立工作表：' + created.join('、') + '。' : '所有工作表都已經建立好了。';
  const key = teamKey_().length >= MIN_KEY_LENGTH ? '團隊金鑰已經設定好了。' : MESSAGES['no-key-set'];
  return tabs + '\n' + key;
}
