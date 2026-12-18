// tools/google-sheets/test/fake-gas.mjs
//
// An in-memory stand-in for the Google Apps Script services that ../Code.gs uses, so the
// script can be tested on a laptop with `node --test`: no network, no Google account, no npm.
//
//   import { loadScript, getEvent, postEvent } from './fake-gas.mjs';
//   const app = loadScript();                              // Code.gs + a fresh fake spreadsheet
//   const out = app.doGet(getEvent({ action: 'ping' }));   // a ContentService TextOutput
//   JSON.parse(out.getContent());
//
// How it mirrors the real service
//   - Every doGet / doPost / run() call is one "execution": Code.gs is evaluated again in a
//     brand-new JavaScript context (node:vm). Apps Script does the same: nothing global
//     survives from one request to the next, only the spreadsheet does.
//   - A value written with setValue(s) is understood the way Sheets understands typed input:
//     a leading apostrophe means "text" and is not part of the value, "=..." is a formula,
//     "007" becomes 7 and "2026-12-10" a date unless the cell is formatted as plain text.
//   - A cell holds at most 50,000 characters; a range must fit inside the sheet's grid.
//   - Where the real behaviour is not certain the fake is STRICTER than the real service.
//     Those places are listed at the bottom of this file ("What the fake assumes").
//
// Things a test can look at afterwards (all on `app.book`)
//   formulaWrites   every cell that was ever written as a formula (should stay empty)
//   problems        misuse the script must never commit: a write without the script lock, a lock
//                   released before SpreadsheetApp.flush(), a member the fake does not have, ...
//   errorsThrown    messages of the service errors the fake raised, handy when a test fails
//   sheet(name).peek(row, column)   one cell: { value, type, format, formula, quotePrefix }
//   sheet(name).values()            the used part of a tab as a 2-D array
//   intercept(method, fn, options)  run fn right before the script's next call of a method
//                                   (throw inside fn to simulate a failing service)

import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const CODE_PATH = fileURLToPath(new URL('../Code.gs', import.meta.url));
export const CELL_LIMIT = 50000; // characters one cell can hold
export const FORMULA_RESULT = '#FAKE-FORMULA!'; // what a formula cell "shows": the fake never calculates
export const DEFAULT_SHEET_NAME = '工作表1';
export const START_TIME = '2026-12-10T08:00:00.000Z';
export const AUTOMATIC = 'General'; // peek() reports this for cells with the automatic format
export const PLAIN_TEXT = '@';

const AUTOMATIC_PATTERN = '0.###############'; // what getNumberFormat() says for an automatic cell

/** Raised when the script uses the fake in a way it cannot honour. Always means a failing test. */
export class FakeGasError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FakeGasError';
  }
}

// ---------------------------------------------------------------------------------------------
// Small tools
// ---------------------------------------------------------------------------------------------

// Properties that Node itself may look up on any object (promises, inspection). Never an error.
const PROBES = new Set(['then', 'toJSON', 'inspect', 'nodeType', 'asymmetricMatch', 'constructor']);

// Wraps a fake object so that using a member it does not have fails loudly instead of quietly
// returning undefined. `isLoading` (optional) reports whether Code.gs is still being evaluated:
// touching a service at that moment is "top-level code that touches services".
function strict(target, label, book, isLoading) {
  return new Proxy(target, {
    get(object, property, receiver) {
      if (typeof property === 'symbol' || PROBES.has(property)) return Reflect.get(object, property, receiver);
      if (isLoading && isLoading()) {
        throw book.problem(`top-level code touched ${label}.${property} while Code.gs was loading`);
      }
      if (!(property in object)) throw book.problem(`${label}.${property} is not implemented by the fake`);
      return Reflect.get(object, property, receiver);
    },
  });
}

function isDate(value) {
  return Object.prototype.toString.call(value) === '[object Date]';
}

function isWholeNumber(value) {
  return typeof value === 'number' && Number.isInteger(value);
}

function columnLetter(column) {
  let letters = '';
  for (let n = column; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  return letters;
}

function columnNumber(letters) {
  return [...letters.toUpperCase()].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0);
}

function blankCell(format = AUTOMATIC) {
  return { value: '', formula: '', quotePrefix: false, format };
}

function hasContent(cell) {
  return Boolean(cell) && (cell.value !== '' || cell.formula !== '');
}

// What a cell shows on screen. Only as exact as the tests need: text is shown as it is.
function displayOf(cell) {
  if (!cell) return '';
  const { value } = cell;
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (isDate(value)) return value.toISOString().slice(0, 10);
  return String(value);
}

// ---------------------------------------------------------------------------------------------
// How Sheets understands something typed into a cell or written with setValue(s)
// ---------------------------------------------------------------------------------------------

function parseNumber(text) {
  let body = text.trim();
  let scale = 1;
  if (body.endsWith('%')) {
    body = body.slice(0, -1).trim();
    scale = 0.01;
  }
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(body)) return null;
  const number = Number(body.replace(/,/g, ''));
  return Number.isFinite(number) ? number * scale : null;
}

function parseDate(text) {
  const body = text.trim();
  const valid = (date) => (Number.isNaN(date.getTime()) ? null : date);
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(body);
  if (m) return valid(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(body);
  if (m) return valid(new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2])));
  m = /^(\d{1,2})[-/](\d{1,2})$/.exec(body);
  if (m && Number(m[1]) <= 12 && Number(m[2]) <= 31) return valid(new Date(2026, Number(m[1]) - 1, Number(m[2])));
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(body)) {
    return valid(new Date(body.replace(' ', 'T')));
  }
  m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(body);
  if (m) return valid(new Date(1899, 11, 30, Number(m[1]), Number(m[2]), Number(m[3] || 0)));
  return null;
}

// Returns what ends up in the cell: { value, formula, quotePrefix }.
function interpret(book, where, input, format) {
  const plain = (value) => ({ value, formula: '', quotePrefix: false });
  const asFormula = (text) => ({ value: FORMULA_RESULT, formula: text, quotePrefix: false });
  const textCell = format === PLAIN_TEXT;

  if (input === null || input === '') return plain('');
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) throw book.problem(`${where}: the script wrote ${input}, which no cell can hold`);
    return plain(textCell ? String(input) : input); // a plain-text cell turns numbers into text
  }
  if (typeof input === 'boolean') return plain(textCell ? (input ? 'TRUE' : 'FALSE') : input);
  if (isDate(input)) return plain(new Date(input.getTime()));
  if (typeof input !== 'string') {
    const kind = input === undefined ? 'undefined' : Array.isArray(input) ? 'an array' : `a ${typeof input}`;
    throw book.problem(`${where}: the script wrote ${kind}; a cell takes text, numbers, booleans and dates`);
  }

  if (input.length > CELL_LIMIT) {
    throw book.exception('Your input contains more than the maximum of 50000 characters in a single cell.');
  }
  const text = input.toWellFormed(); // half of an emoji cannot be stored: it turns into U+FFFD
  if (text.startsWith("'")) return { value: text.slice(1), formula: '', quotePrefix: true };
  if (/^\s*=/.test(text)) return asFormula(text);
  if (textCell) return plain(text);

  const number = parseNumber(text);
  if (number !== null) return plain(number);
  if (/^(true|false)$/i.test(text.trim())) return plain(text.trim().toLowerCase() === 'true');
  const date = parseDate(text);
  if (date) return plain(date);
  if (/^\s*[+\-@]/.test(text)) return asFormula(text);
  return plain(text);
}

// ---------------------------------------------------------------------------------------------
// Range
// ---------------------------------------------------------------------------------------------

class FakeRange {
  constructor(sheet, row, column, numRows, numColumns) {
    Object.assign(this, { sheet, row, column, numRows, numColumns });
  }

  getSheet() { return this.sheet.facade; }
  getRow() { return this.row; }
  getColumn() { return this.column; }
  getNumRows() { return this.numRows; }
  getNumColumns() { return this.numColumns; }
  getLastRow() { return this.row + this.numRows - 1; }
  getLastColumn() { return this.column + this.numColumns - 1; }

  getA1Notation() {
    const first = columnLetter(this.column) + this.row;
    const last = columnLetter(this.getLastColumn()) + this.getLastRow();
    return first === last ? first : `${first}:${last}`;
  }

  // ----- reading -----
  getValues() { return this._read('getValues', (cell) => (cell ? cell.value : '')); }
  getValue() { return this._read('getValue', (cell) => (cell ? cell.value : ''))[0][0]; }
  getDisplayValues() { return this._read('getDisplayValues', displayOf); }
  getDisplayValue() { return this._read('getDisplayValue', displayOf)[0][0]; }
  getFormulas() { return this._read('getFormulas', (cell) => (cell ? cell.formula : '')); }
  getFormula() { return this._read('getFormula', (cell) => (cell ? cell.formula : ''))[0][0]; }
  getNumberFormats() { return this._read('getNumberFormats', (cell) => reportedFormat(cell)); }
  getNumberFormat() { return this._read('getNumberFormat', (cell) => reportedFormat(cell))[0][0]; }
  isBlank() { return this._read('isBlank', hasContent).every((row) => row.every((filled) => !filled)); }

  // ----- writing -----
  setValues(values) {
    this._use('setValues', true);
    this._checkShape(values, 'data');
    this._store((i, j) => values[i][j]);
    return this;
  }

  setValue(value) {
    this._use('setValue', true);
    this._store(() => value);
    return this;
  }

  setNumberFormats(formats) {
    this._use('setNumberFormats', true);
    this._checkShape(formats, 'number formats');
    formats.forEach((row) => row.forEach((format) => checkFormat(this.sheet.book, format)));
    this._each((r, c, i, j) => { this.sheet._cellForWrite(r, c).format = formats[i][j]; });
    return this;
  }

  setNumberFormat(format) {
    this._use('setNumberFormat', true);
    checkFormat(this.sheet.book, format);
    this._each((r, c) => { this.sheet._cellForWrite(r, c).format = format; });
    return this;
  }

  clearContent() {
    this._use('clearContent', true);
    this._each((r, c) => this.sheet._blank(r, c, true));
    return this;
  }

  clearFormat() {
    this._use('clearFormat', true);
    this._each((r, c) => { if (this.sheet._cell(r, c)) this.sheet._cell(r, c).format = AUTOMATIC; });
    return this;
  }

  clear() {
    this._use('clear', true);
    this._each((r, c) => this.sheet._blank(r, c, false));
    return this;
  }

  // ----- internals -----
  _use(method, writes = false) {
    const { sheet } = this;
    sheet.book._intercept(method, sheet.name);
    if (this.getLastRow() > sheet.maxRows || this.getLastColumn() > sheet.maxColumns) {
      throw sheet.book.exception('The coordinates of the range are outside the dimensions of the sheet.');
    }
    if (writes) sheet.book._write(`${method} ${sheet.name}!${this.getA1Notation()}`);
  }

  _each(visit) {
    for (let i = 0; i < this.numRows; i += 1) {
      for (let j = 0; j < this.numColumns; j += 1) visit(this.row + i, this.column + j, i, j);
    }
  }

  _read(method, pick) {
    this._use(method);
    const rows = Array.from({ length: this.numRows }, () => new Array(this.numColumns));
    this._each((r, c, i, j) => { rows[i][j] = pick(this.sheet._cell(r, c)); });
    return rows;
  }

  // One service call either works completely or not at all: understand every value first,
  // and only then change the cells.
  _store(inputAt) {
    const { sheet } = this;
    const results = [];
    this._each((r, c, i, j) => {
      const where = `${sheet.name}!${columnLetter(c)}${r}`;
      const cell = sheet._cell(r, c);
      results.push([r, c, interpret(sheet.book, where, inputAt(i, j), cell ? cell.format : AUTOMATIC)]);
    });
    results.forEach(([r, c, result]) => sheet._put(r, c, result));
  }

  _checkShape(rows, what) {
    const { book } = this.sheet;
    if (!Array.isArray(rows) || !rows.every(Array.isArray)) {
      throw book.exception(`The parameters (${typeof rows}) don't match the method signature (the ${what} must be a 2-D array).`);
    }
    if (rows.length !== this.numRows) {
      throw book.exception(`The number of rows in the ${what} does not match the number of rows in the range. The data has ${rows.length} but the range has ${this.numRows}.`);
    }
    rows.forEach((row) => {
      if (row.length !== this.numColumns) {
        throw book.exception(`The number of columns in the ${what} does not match the number of columns in the range. The data has ${row.length} but the range has ${this.numColumns}.`);
      }
    });
  }
}

function reportedFormat(cell) {
  const format = cell ? cell.format : AUTOMATIC;
  return format === AUTOMATIC ? AUTOMATIC_PATTERN : format;
}

function checkFormat(book, format) {
  if (typeof format !== 'string' || format === '') {
    throw book.problem(`a number format must be a non-empty string, the script passed ${JSON.stringify(format)}`);
  }
}

// ---------------------------------------------------------------------------------------------
// Sheet (one tab)
// ---------------------------------------------------------------------------------------------

class FakeSheet {
  constructor(book, name, id) {
    this.book = book;
    this.name = name;
    this.id = id;
    this.maxRows = 1000;
    this.maxColumns = 26;
    this.frozenRows = 0;
    this.grid = Array.from({ length: this.maxRows }, () => []); // grid[row - 1][column - 1], rows may be short
    this.facade = strict(this, 'Sheet', book);
  }

  // ----- the Apps Script API -----
  getName() { return this.name; }
  getSheetId() { return this.id; }
  getParent() { return this.book.facade; }
  getIndex() { return this.book.sheets.indexOf(this) + 1; }
  getFrozenRows() { return this.frozenRows; }
  getMaxRows() { this.book._intercept('getMaxRows', this.name); return this.maxRows; }
  getMaxColumns() { this.book._intercept('getMaxColumns', this.name); return this.maxColumns; }
  getLastRow() { this.book._intercept('getLastRow', this.name); return this._lastRow(); }
  getLastColumn() { this.book._intercept('getLastColumn', this.name); return this._lastColumn(); }

  getRange(row, column, numRows = 1, numColumns = 1) {
    if (typeof row === 'string') return this._rangeFromA1(row);
    if (![row, column, numRows, numColumns].every(isWholeNumber)) {
      throw this.book.exception("The parameters don't match the method signature for SpreadsheetApp.Sheet.getRange.");
    }
    if (row < 1) throw this.book.exception('The starting row of the range is too small.');
    if (column < 1) throw this.book.exception('The starting column of the range is too small.');
    if (numRows < 1) throw this.book.exception('The number of rows in the range must be at least 1.');
    if (numColumns < 1) throw this.book.exception('The number of columns in the range must be at least 1.');
    return strict(new FakeRange(this, row, column, numRows, numColumns), 'Range', this.book);
  }

  getDataRange() {
    return this.getRange(1, 1, Math.max(this._lastRow(), 1), Math.max(this._lastColumn(), 1));
  }

  // Adds a row under the last row that has content, growing the sheet when it is full.
  appendRow(values) {
    this.book._intercept('appendRow', this.name);
    if (!Array.isArray(values)) throw this.book.exception("The parameters don't match the method signature for SpreadsheetApp.Sheet.appendRow.");
    const row = this._lastRow() + 1;
    this.book._write(`appendRow ${this.name}!${row}:${row}`);
    if (row > this.maxRows) this._insertRows(this.maxRows, row - this.maxRows);
    if (values.length > this.maxColumns) this._insertColumns(this.maxColumns, values.length - this.maxColumns);
    const results = values.map((value, j) => {
      const cell = this._cell(row, j + 1);
      return interpret(this.book, `${this.name}!${columnLetter(j + 1)}${row}`, value, cell ? cell.format : AUTOMATIC);
    });
    results.forEach((result, j) => this._put(row, j + 1, result));
    return this.facade;
  }

  insertRowsAfter(afterPosition, howMany) {
    this.book._intercept('insertRowsAfter', this.name);
    if (!isWholeNumber(afterPosition) || !isWholeNumber(howMany) || howMany < 1) {
      throw this.book.exception("The parameters don't match the method signature for SpreadsheetApp.Sheet.insertRowsAfter.");
    }
    if (afterPosition < 1 || afterPosition > this.maxRows) throw this.book.exception('Those rows are out of bounds.');
    this.book._write(`insertRowsAfter ${this.name} ${afterPosition} +${howMany}`);
    this._insertRows(afterPosition, howMany);
    return this.facade;
  }

  insertRowAfter(afterPosition) { return this.insertRowsAfter(afterPosition, 1); }

  insertColumnsAfter(afterPosition, howMany) {
    this.book._intercept('insertColumnsAfter', this.name);
    if (!isWholeNumber(afterPosition) || !isWholeNumber(howMany) || howMany < 1) {
      throw this.book.exception("The parameters don't match the method signature for SpreadsheetApp.Sheet.insertColumnsAfter.");
    }
    if (afterPosition < 1 || afterPosition > this.maxColumns) throw this.book.exception('Those columns are out of bounds.');
    this.book._write(`insertColumnsAfter ${this.name} ${afterPosition} +${howMany}`);
    this._insertColumns(afterPosition, howMany);
    return this.facade;
  }

  insertColumnAfter(afterPosition) { return this.insertColumnsAfter(afterPosition, 1); }

  deleteRows(rowPosition, howMany) {
    this.book._intercept('deleteRows', this.name);
    if (!isWholeNumber(rowPosition) || !isWholeNumber(howMany) || howMany < 1) {
      throw this.book.exception("The parameters don't match the method signature for SpreadsheetApp.Sheet.deleteRows.");
    }
    if (rowPosition < 1 || rowPosition + howMany - 1 > this.maxRows) throw this.book.exception('Those rows are out of bounds.');
    const frozenDeleted = Math.max(0, Math.min(this.frozenRows, rowPosition - 1 + howMany) - (rowPosition - 1));
    if (this.maxRows - this.frozenRows - (howMany - frozenDeleted) < 1) {
      throw this.book.exception('Sorry, it is not possible to delete all non-frozen rows.');
    }
    this.book._write(`deleteRows ${this.name} ${rowPosition} x${howMany}`);
    this.grid.splice(rowPosition - 1, howMany);
    this.maxRows -= howMany;
    this.frozenRows -= frozenDeleted;
  }

  deleteRow(rowPosition) { this.deleteRows(rowPosition, 1); return this.facade; }

  setFrozenRows(rows) {
    this.book._intercept('setFrozenRows', this.name);
    if (!isWholeNumber(rows) || rows < 0) throw this.book.exception("The parameters don't match the method signature for SpreadsheetApp.Sheet.setFrozenRows.");
    if (rows >= this.maxRows) throw this.book.exception("Sorry, it is not possible to freeze all rows of a sheet.");
    this.book._write(`setFrozenRows ${this.name} ${rows}`);
    this.frozenRows = rows;
  }

  // Empties every cell but keeps the formats.
  clearContents() {
    this.book._intercept('clearContents', this.name);
    this.book._write(`clearContents ${this.name}`);
    this.grid.forEach((row) => row.forEach((cell) => { if (cell) Object.assign(cell, blankCell(cell.format)); }));
    return this.facade;
  }

  // Empties every cell and forgets the formats.
  clear() {
    this.book._intercept('clear', this.name);
    this.book._write(`clear ${this.name}`);
    this.grid = Array.from({ length: this.maxRows }, () => []);
    return this.facade;
  }

  // ----- for tests -----
  /** One cell as stored: { value, type, format, formula, quotePrefix }. */
  peek(row, column) {
    const cell = this._cell(row, column) || blankCell();
    return { ...cell, type: isDate(cell.value) ? 'date' : typeof cell.value };
  }

  /** The used part of the tab as a 2-D array, read without going through the service checks. */
  values() {
    const rows = this._lastRow();
    const columns = this._lastColumn();
    return Array.from({ length: rows }, (_, i) => Array.from({ length: columns }, (__, j) => {
      const cell = this._cell(i + 1, j + 1);
      return cell ? cell.value : '';
    }));
  }

  // ----- internals -----
  _cell(row, column) {
    const cells = this.grid[row - 1];
    return cells ? cells[column - 1] : undefined;
  }

  _cellForWrite(row, column) {
    const cells = this.grid[row - 1];
    if (!cells[column - 1]) cells[column - 1] = blankCell();
    return cells[column - 1];
  }

  _blank(row, column, keepFormat) {
    const cell = this._cell(row, column);
    if (cell) Object.assign(cell, blankCell(keepFormat ? cell.format : AUTOMATIC));
  }

  _put(row, column, result) {
    Object.assign(this._cellForWrite(row, column), result);
    if (result.formula !== '') this.book.formulaWrites.push({ sheet: this.name, row, column, text: result.formula });
  }

  _lastRow() {
    for (let r = this.grid.length - 1; r >= 0; r -= 1) {
      if (this.grid[r].some(hasContent)) return r + 1;
    }
    return 0;
  }

  _lastColumn() {
    let last = 0;
    this.grid.forEach((cells) => {
      for (let c = cells.length - 1; c >= last; c -= 1) {
        if (hasContent(cells[c])) { last = c + 1; break; }
      }
    });
    return last;
  }

  // New rows and columns take the formats of the row or column they are inserted after.
  _insertRows(afterPosition, howMany) {
    const model = this.grid[afterPosition - 1] || [];
    const copies = Array.from({ length: howMany }, () => model.map((cell) => (cell ? blankCell(cell.format) : cell)));
    this.grid.splice(afterPosition, 0, ...copies);
    this.maxRows += howMany;
  }

  _insertColumns(afterPosition, howMany) {
    this.grid.forEach((cells) => {
      if (cells.length < afterPosition) return; // nothing at or right of this column in the row
      const model = cells[afterPosition - 1];
      const copies = Array.from({ length: howMany }, () => (model ? blankCell(model.format) : undefined));
      cells.splice(afterPosition, 0, ...copies);
    });
    this.maxColumns += howMany;
  }

  _rangeFromA1(a1) {
    const m = /^([A-Za-z]+)(\d+)(?::([A-Za-z]+)(\d+))?$/.exec(a1);
    if (!m) throw new FakeGasError(`the fake only understands A1 notation such as "B1" or "A1:D5", not ${JSON.stringify(a1)}`);
    const [row, column] = [Number(m[2]), columnNumber(m[1])];
    const [lastRow, lastColumn] = m[3] ? [Number(m[4]), columnNumber(m[3])] : [row, column];
    return this.getRange(row, column, lastRow - row + 1, lastColumn - column + 1);
  }
}

// ---------------------------------------------------------------------------------------------
// Spreadsheet (the whole file the script is bound to)
// ---------------------------------------------------------------------------------------------

export class FakeSpreadsheet {
  constructor({ name = '未命名的試算表' } = {}) {
    this.name = name;
    this.sheets = [];
    this.nextSheetId = 0;

    // What tests can inspect.
    this.formulaWrites = [];
    this.problems = [];
    this.errorsThrown = [];
    this.lockWaits = []; // every timeout passed to waitLock / tryLock
    this.flushes = 0;
    this.menus = [];
    this.alerts = [];
    this.consoleLines = [];

    // What tests can set.
    this.lockHeldElsewhere = false; // true = another request holds the script lock and keeps it
    this.uiAvailable = true; // false = even the spreadsheet itself offers no user interface

    this.intercepts = [];
    this.execution = null; // the execution that is running right now, if any
    this.lockOwner = null;
    this.facade = strict(this, 'Spreadsheet', this);
    this._addSheet(DEFAULT_SHEET_NAME, 0);
  }

  // ----- the Apps Script API -----
  getName() { return this.name; }
  getId() { return 'fake-spreadsheet-id'; }
  getSheets() { return this.sheets.map((sheet) => sheet.facade); }
  getNumSheets() { return this.sheets.length; }

  getSheetByName(name) {
    this._intercept('getSheetByName', null);
    const sheet = this._find(name);
    return sheet ? sheet.facade : null;
  }

  insertSheet(name, index = this.sheets.length) {
    this._intercept('insertSheet', null);
    if (typeof name !== 'string' || name === '') throw this.problem('insertSheet: the fake wants an explicit sheet name');
    if (!isWholeNumber(index) || index < 0 || index > this.sheets.length) {
      throw this.exception('The sheet index is out of bounds.');
    }
    if (this._find(name)) {
      throw this.exception(`A sheet with the name "${name}" already exists. Please enter another name.`);
    }
    this._write(`insertSheet ${name}`);
    return this._addSheet(name, index).facade;
  }

  deleteSheet(sheet) {
    this._intercept('deleteSheet', null);
    const found = this._find(sheet.getName());
    if (!found) throw this.exception('Sheet not found.');
    if (this.sheets.length === 1) throw this.exception("You can't remove all the sheets in a document.");
    this._write(`deleteSheet ${found.name}`);
    this.sheets.splice(this.sheets.indexOf(found), 1);
  }

  // ----- for tests -----
  /** A tab that must exist. */
  sheet(name) {
    const sheet = this._find(name);
    if (!sheet) throw new FakeGasError(`there is no tab called ${JSON.stringify(name)}; tabs: ${this.sheetNames().join(', ')}`);
    return sheet.facade;
  }

  sheetNames() { return this.sheets.map((sheet) => sheet.name); }

  /** A person types into one cell, for example book.type('設定', 'B1', 'the team key'). */
  type(tab, a1, text) { this.sheet(tab).getRange(a1).setValue(text); }

  /** Every tab's used cells, for "nothing changed" comparisons. */
  dump() { return Object.fromEntries(this.sheets.map((sheet) => [sheet.name, sheet.values()])); }

  /**
   * Runs fn right before the script's next call of `method` (for example 'setValues').
   * Options: sheet (only calls on that tab), skip (let that many calls pass first), times.
   * fn may throw to make the service call fail, or do something "at the same time".
   */
  intercept(method, fn, { sheet = null, skip = 0, times = 1 } = {}) {
    this.intercepts.push({ method, fn, sheet, skip, remaining: times });
  }

  /** A real-looking service error ("Exception: ..."), remembered in errorsThrown. */
  exception(message) {
    const error = new Error(message);
    error.name = 'Exception';
    this.errorsThrown.push(message);
    return error;
  }

  /** Something the script must never do. Remembered in problems; the returned error can be thrown. */
  problem(message) {
    this.problems.push(message);
    return new FakeGasError(message);
  }

  // ----- internals -----
  _find(name) {
    const wanted = String(name).toLowerCase(); // sheet names are unique without regard to case
    return this.sheets.find((sheet) => sheet.name.toLowerCase() === wanted) || null;
  }

  _addSheet(name, index) {
    const sheet = new FakeSheet(this, name, this.nextSheetId);
    this.nextSheetId += 1;
    this.sheets.splice(index, 0, sheet);
    return sheet;
  }

  // Called before every change. Changes made outside an execution are a person editing by hand.
  _write(what) {
    const { execution } = this;
    if (!execution) return;
    if (this.lockOwner !== execution) this.problems.push(`write without the script lock: ${what}`);
    execution.pendingWrites += 1;
  }

  // Called at the start of every service call the script makes.
  _intercept(method, sheetName) {
    if (!this.execution) return;
    for (const entry of this.intercepts) {
      if (entry.remaining === 0 || entry.method !== method) continue;
      if (entry.sheet !== null && entry.sheet !== sheetName) continue;
      if (entry.skip > 0) {
        entry.skip -= 1;
        continue;
      }
      entry.remaining -= 1;
      entry.fn({ method, sheet: sheetName });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// LockService, ContentService, Utilities, the user interface, the clock
// ---------------------------------------------------------------------------------------------

class FakeLock {
  constructor(book, execution) {
    this.book = book;
    this.execution = execution;
  }

  waitLock(timeoutInMillis) {
    if (!this._acquire(timeoutInMillis)) {
      throw this.book.exception('Lock timeout: another process was holding the lock for too long.');
    }
  }

  tryLock(timeoutInMillis) { return this._acquire(timeoutInMillis); }
  hasLock() { return this.book.lockOwner === this.execution; }

  releaseLock() {
    if (!this.hasLock()) return;
    if (this.execution.pendingWrites > 0) {
      this.book.problems.push('the script lock was released before SpreadsheetApp.flush(): unsaved changes were pending');
    }
    this.book.lockOwner = null;
  }

  _acquire(timeoutInMillis) {
    if (!isWholeNumber(timeoutInMillis) || timeoutInMillis < 0) {
      throw this.book.problem(`the lock timeout must be a number of milliseconds, the script passed ${timeoutInMillis}`);
    }
    this.book.lockWaits.push(timeoutInMillis);
    const owner = this.book.lockOwner;
    if (this.book.lockHeldElsewhere || (owner !== null && owner !== this.execution)) return false;
    this.book.lockOwner = this.execution;
    return true;
  }
}

export const MimeType = Object.freeze({
  ATOM: 'ATOM', CSV: 'CSV', ICAL: 'ICAL', JAVASCRIPT: 'JAVASCRIPT', JSON: 'JSON', RSS: 'RSS', TEXT: 'TEXT', VCARD: 'VCARD', XML: 'XML',
});

class FakeTextOutput {
  constructor(book, content) {
    this.book = book;
    this.content = content;
    this.mimeType = MimeType.TEXT;
  }

  getContent() { return this.content; }
  getMimeType() { return this.mimeType; }
  getFileName() { return null; }
  setContent(content) { this.content = String(content); return this; }
  append(addedContent) { this.content += String(addedContent); return this; }

  setMimeType(mimeType) {
    if (!Object.values(MimeType).includes(mimeType)) {
      throw this.book.problem(`setMimeType wants a ContentService.MimeType value, the script passed ${JSON.stringify(mimeType)}`);
    }
    this.mimeType = mimeType;
    return this;
  }
}

function makeUi(book) {
  const Button = Object.freeze({ CLOSE: 'CLOSE', OK: 'OK', CANCEL: 'CANCEL', YES: 'YES', NO: 'NO' });
  const ButtonSet = Object.freeze({ OK: 'OK', OK_CANCEL: 'OK_CANCEL', YES_NO: 'YES_NO', YES_NO_CANCEL: 'YES_NO_CANCEL' });
  return strict({
    Button,
    ButtonSet,
    createMenu(caption) {
      const menu = { caption, items: [] };
      const builder = strict({
        addItem(itemCaption, functionName) {
          menu.items.push({ caption: itemCaption, functionName });
          return builder;
        },
        addSeparator() {
          menu.items.push({ separator: true });
          return builder;
        },
        addToUi() { book.menus.push(menu); },
      }, 'Menu', book);
      return builder;
    },
    // alert(prompt) | alert(prompt, buttons) | alert(title, prompt, buttons)
    alert(...args) {
      const [title, prompt] = args.length >= 3 ? [args[0], args[1]] : ['', args[0]];
      book.alerts.push({ title: String(title), prompt: String(prompt) });
      return Button.OK;
    },
  }, 'Ui', book);
}

// A clock tests can move. Inside the script `new Date()` and `Date.now()` read it.
function makeClock(startIso) {
  const clock = {
    ms: Date.parse(startIso),
    iso() { return new Date(clock.ms).toISOString(); },
    set(iso) { clock.ms = Date.parse(iso); },
    advance(ms) { clock.ms += ms; return clock.iso(); },
  };
  clock.Date = class ScriptDate extends Date {
    constructor(...args) {
      if (args.length === 0) super(clock.ms);
      else super(...args);
    }

    static now() { return clock.ms; }
  };
  return clock;
}

// The global names one execution of the script can see, besides plain JavaScript.
function makeGlobals(book, execution, clock) {
  const service = (members, label) => strict(members, label, book, () => execution.loading);
  const lock = strict(new FakeLock(book, execution), 'Lock', book);
  const ui = makeUi(book);
  const print = (...parts) => { book.consoleLines.push(parts.map(String).join(' ')); };
  return {
    SpreadsheetApp: service({
      getActiveSpreadsheet: () => book.facade,
      getActive: () => book.facade,
      flush: () => {
        book.flushes += 1;
        execution.pendingWrites = 0;
      },
      getUi: () => {
        if (!execution.ui) throw book.exception('Cannot call SpreadsheetApp.getUi() from this context.');
        return ui;
      },
    }, 'SpreadsheetApp'),
    LockService: service({ getScriptLock: () => lock }, 'LockService'),
    ContentService: service({
      MimeType,
      createTextOutput: (content = '') => {
        if (typeof content !== 'string') throw book.problem(`createTextOutput wants text, the script passed a ${typeof content}`);
        return strict(new FakeTextOutput(book, content), 'TextOutput', book);
      },
    }, 'ContentService'),
    Utilities: service({ getUuid: () => randomUUID() }, 'Utilities'),
    Logger: service({ log: print }, 'Logger'),
    console: { log: print, info: print, warn: print, error: print },
    Date: clock.Date,
  };
}

// ---------------------------------------------------------------------------------------------
// Loading Code.gs and running it
// ---------------------------------------------------------------------------------------------

/**
 * Loads Code.gs and wires it to a fresh fake spreadsheet.
 *
 * Returns { doGet, doPost, run, book, clock, source, functionNames }:
 *   doGet(e), doPost(e)  the web app entry points; every call is a new execution without a UI
 *   run(name, ...args)   any other global function, called the way the spreadsheet calls it
 *                        (onOpen, a menu item): a new execution that does have a UI
 *   book                 the fake spreadsheet (see the top of this file for what it exposes)
 *   clock                the script's clock: clock.iso(), clock.set(iso), clock.advance(ms)
 *   functionNames        the global functions Code.gs defines
 */
export function loadScript({ codePath = CODE_PATH, now = START_TIME, spreadsheetName } = {}) {
  const source = readFileSync(codePath, 'utf8');
  const script = new vm.Script(source, { filename: 'Code.gs' });
  const book = new FakeSpreadsheet({ name: spreadsheetName });
  const clock = makeClock(now);
  let executions = 0;

  // One execution: a new context, Code.gs evaluated from the top, then (maybe) one function call.
  function execute(kind, functionName, args) {
    executions += 1;
    const execution = { id: executions, kind, loading: true, pendingWrites: 0, ui: kind === 'container' && book.uiAvailable };
    const outer = book.execution;
    book.execution = execution;
    try {
      const globals = makeGlobals(book, execution, clock);
      const context = vm.createContext({ ...globals });
      script.runInContext(context);
      execution.loading = false;
      const defined = Object.keys(context).filter((name) => typeof context[name] === 'function' && !(name in globals));
      if (functionName === null) return defined;
      if (!defined.includes(functionName)) throw new FakeGasError(`Code.gs has no function called ${functionName}`);
      return context[functionName](...args);
    } finally {
      // The end of an execution: Apps Script lets go of the lock by itself. Code.gs should
      // have released it already.
      if (book.lockOwner === execution) {
        book.lockOwner = null;
        book.problems.push(`${functionName} ended while still holding the script lock`);
      }
      book.execution = outer;
    }
  }

  const functionNames = execute('load', null, []); // also proves that loading touches no service

  return {
    book: book.facade,
    clock,
    source,
    functionNames,
    doGet: (e) => execute('webapp', 'doGet', [e]),
    doPost: (e) => execute('webapp', 'doPost', [e]),
    run: (name, ...args) => execute('container', name, args),
  };
}

// ---------------------------------------------------------------------------------------------
// Event objects, shaped like the ones Apps Script hands to doGet(e) and doPost(e)
// ---------------------------------------------------------------------------------------------

function queryOf(parameter) {
  const entries = Object.entries(parameter).map(([name, value]) => [name, String(value)]);
  return {
    parameter: Object.fromEntries(entries),
    parameters: Object.fromEntries(entries.map(([name, value]) => [name, [value]])),
    queryString: entries.map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`).join('&'),
    contextPath: '',
  };
}

/** The event of GET <web app url>?name=value&... */
export function getEvent(parameter = {}) {
  return { ...queryOf(parameter), contentLength: -1 };
}

/**
 * The event of a POST. `body` is sent as it is when it is a string, as JSON otherwise.
 * The website sends "text/plain;charset=utf-8", which Apps Script reports as type "text/plain".
 */
export function postEvent(body, { type = 'text/plain', parameter = {} } = {}) {
  const contents = typeof body === 'string' ? body : JSON.stringify(body);
  const length = Buffer.byteLength(contents, 'utf8');
  return { ...queryOf(parameter), contentLength: length, postData: { contents, length, type, name: 'postData' } };
}

// ---------------------------------------------------------------------------------------------
// What the fake assumes
// ---------------------------------------------------------------------------------------------
//
// Modelled after documented or long-established behaviour:
//   - getValues() gives "" for empty cells, numbers as numbers, booleans as booleans, dates as Date.
//   - A string written to a cell with the automatic format is parsed like typed input; with the
//     plain-text format "@" set beforehand it is kept as text.
//   - A leading apostrophe marks text and is not part of the value that is read back
//     (Sheets API, ExtendedValue.stringValue: "Leading single quotes are not included").
//   - "Your input contains more than the maximum of 50000 characters in a single cell."
//   - setValues / setNumberFormats need a 2-D array of exactly the size of the range.
//   - waitLock() throws when the lock cannot be had, tryLock() returns false; the lock is let go
//     when the execution ends; SpreadsheetApp.flush() should come before releaseLock() (Lock docs).
//   - SpreadsheetApp.getUi() throws inside a web app execution.
//   - A sheet cannot lose all its non-frozen rows; a spreadsheet cannot lose its last sheet.
//
// Not certain, so the fake takes the STRICTER reading (a script that passes here is safe either way):
//   1. A range that reaches outside the grid makes every operation fail. The real setValues may
//      add the missing rows or columns by itself; Code.gs never relies on that (growGrid_).
//   2. Text beginning with "=" that is written without an apostrophe counts as a formula even in
//      a plain-text cell and even after leading spaces or tabs. In other cells, text beginning
//      with + - or @ that is not a number counts as a formula too. Real Sheets is more lenient.
//   3. A number or boolean written into a plain-text cell becomes text (so a script must reset the
//      format before it writes a number over old text).
//   4. Only an explicit SpreadsheetApp.flush() counts as "saved" when the lock is released
//      (in reality a read flushes as well).
//
// Not certain, and the fake simply picks one reading:
//   5. The leading apostrophe is taken off whatever the cell's format is. For cells that are
//      ALREADY plain text this is unverified; Code.gs avoids the question by giving
//      apostrophe-marked text the automatic format, the case that is documented.
//   6. Half of a surrogate pair (half an emoji) is stored as U+FFFD. The real service may reject
//      it or damage it differently; either way a script must not split a pair.
//   7. Leading and trailing spaces and line breaks in text are kept exactly.
//   8. getSheetByName() ignores case, like the rule that sheet names are unique without regard
//      to case.
//   9. An execution that already holds the lock can take it again. Code.gs never does.
//  10. New rows and columns copy the formats of the row or column they are inserted after.
//
// Not modelled at all:
//   - The number, date and time formats Sheets recognises (only a small subset is parsed) and
//     locale-dependent display values (getDisplayValue gives String(number), yyyy-mm-dd for dates).
//   - Quotas and limits other than the 50,000 characters per cell: execution time, payload
//     size of one setValues call, the 10 million cell limit, concurrent executions.
//   - The HTTP side of a web app: the redirect to googleusercontent.com, CORS, status codes.
//   - The age of the JavaScript engine: Node's V8 accepts newer syntax than Apps Script's V8.
