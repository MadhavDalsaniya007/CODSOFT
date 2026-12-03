/**
 * CALC.io — Scientific & Standard Glassmorphic Calculator Engine
 * Safe recursive-descent expression parser (no eval()), trigonometry (DEG/RAD),
 * 2nd functions, memory register, live preview, keyboard shortcuts, and history.
 */

// ============================================================================
// Pure Mathematical Tokenizer & Recursive-Descent Parser (No eval())
// ============================================================================

const MULTI_CHAR_FUNCS = [
  { prefix: 'sin⁻¹(', name: 'asin' },
  { prefix: 'cos⁻¹(', name: 'acos' },
  { prefix: 'tan⁻¹(', name: 'atan' },
  { prefix: 'asin(', name: 'asin' },
  { prefix: 'acos(', name: 'acos' },
  { prefix: 'atan(', name: 'atan' },
  { prefix: 'log₂(', name: 'log2' },
  { prefix: 'log2(', name: 'log2' },
  { prefix: 'sqrt(', name: 'sqrt' },
  { prefix: 'cbrt(', name: 'cbrt' },
  { prefix: 'sin(', name: 'sin' },
  { prefix: 'cos(', name: 'cos' },
  { prefix: 'tan(', name: 'tan' },
  { prefix: 'log(', name: 'log' },
  { prefix: 'abs(', name: 'abs' },
  { prefix: 'ln(', name: 'ln' },
  { prefix: '√(', name: 'sqrt' },
  { prefix: '∛(', name: 'cbrt' }
];

function factorial(n) {
  if (!Number.isInteger(n) || n < 0 || n > 170) {
    throw new Error('Domain Error');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) {
    res *= i;
  }
  return res;
}

function tokenizeExpression(rawStr, ansValue = 0) {
  const str = rawStr
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-');

  if (!str) return [];

  const tokens = [];
  let i = 0;

  while (i < str.length) {
    const rest = str.slice(i);

    // 1. Check multi-character function calls (e.g. sin(, sin⁻¹(, √()
    let matchedFunc = null;
    for (const fn of MULTI_CHAR_FUNCS) {
      if (rest.startsWith(fn.prefix)) {
        matchedFunc = fn;
        break;
      }
    }
    if (matchedFunc) {
      tokens.push({ type: 'func', value: matchedFunc.name });
      tokens.push({ type: 'lparen', value: '(' });
      i += matchedFunc.prefix.length;
      continue;
    }

    // 2. Check multi-char operators & constants
    if (rest.startsWith('yroot')) {
      tokens.push({ type: 'op', value: 'yroot' });
      i += 5;
      continue;
    }
    if (rest.startsWith('mod')) {
      tokens.push({ type: 'op', value: 'mod' });
      i += 3;
      continue;
    }
    if (rest.startsWith('Ans')) {
      if (!Number.isFinite(ansValue)) return null;
      tokens.push({ type: 'number', value: ansValue });
      i += 3;
      continue;
    }

    const ch = str[i];

    // 3. Single-char constants
    if (ch === 'π') {
      tokens.push({ type: 'number', value: Math.PI });
      i++;
      continue;
    }
    if (ch === 'e') {
      tokens.push({ type: 'number', value: Math.E });
      i++;
      continue;
    }

    // 4. Numeric literals (including decimal and E-notation)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(str[i + 1] || ''))) {
      const numMatch = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?/);
      if (!numMatch) return null;

      const matched = numMatch[0];
      // Check if an incomplete exponent immediately follows (e.g. "1.5E" or "1.5E-")
      const after = rest.slice(matched.length);
      if (/^[Ee]/.test(after)) {
        return null;
      }

      const val = Number(matched);
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: 'number', value: val });
      i += matched.length;
      continue;
    }

    // 5. Parentheses
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }

    // 6. Binary operators
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    // 7. Postfix unary operators
    if (ch === '!' || ch === '%' || ch === '²' || ch === '³') {
      tokens.push({ type: 'postfix', value: ch });
      i++;
      continue;
    }

    // Unknown character
    return null;
  }

  // Insert implicit multiplication where appropriate
  const expanded = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const curr = tokens[idx];
    if (idx > 0) {
      const prev = tokens[idx - 1];
      const prevIsValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        prev.type === 'postfix';
      const currStartsValue =
        curr.type === 'number' ||
        curr.type === 'lparen' ||
        curr.type === 'func';

      if (prevIsValue && currStartsValue) {
        expanded.push({ type: 'op', value: '*' });
      }
    }
    expanded.push(curr);
  }

  return expanded;
}

function evaluateExpression(rawExpr, options = {}) {
  const {
    angleMode = 'DEG',
    ansValue = 0,
    autoClose = false
  } = options;

  const tokens = tokenizeExpression(rawExpr, ansValue);
  if (tokens === null || tokens.length === 0) {
    return 'Error';
  }

  // Balance parentheses
  let openParens = 0;
  for (const t of tokens) {
    if (t.type === 'lparen') openParens++;
    else if (t.type === 'rparen') openParens--;
    if (openParens < 0) return 'Error';
  }

  if (openParens > 0) {
    if (!autoClose) return 'Error';
    const last = tokens[tokens.length - 1];
    if (last.type === 'op' || last.type === 'lparen') return 'Error';
    for (let k = 0; k < openParens; k++) {
      tokens.push({ type: 'rparen', value: ')' });
    }
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function toRadians(val) {
    return angleMode === 'DEG' ? (val * Math.PI) / 180 : val;
  }

  function fromRadians(rad) {
    return angleMode === 'DEG' ? (rad * 180) / Math.PI : rad;
  }

  function applyFunction(name, arg) {
    switch (name) {
      case 'sin': {
        if (angleMode === 'DEG') {
          const mod180 = ((arg % 180) + 180) % 180;
          if (mod180 === 0) return 0;
        }
        return Math.sin(toRadians(arg));
      }
      case 'cos': {
        if (angleMode === 'DEG') {
          const mod180 = ((arg % 180) + 180) % 180;
          if (mod180 === 90) return 0;
        }
        return Math.cos(toRadians(arg));
      }
      case 'tan': {
        if (angleMode === 'DEG') {
          const mod180 = ((arg % 180) + 180) % 180;
          if (mod180 === 90) throw new Error('Asymptote');
          if (mod180 === 0) return 0;
        }
        return Math.tan(toRadians(arg));
      }
      case 'asin': {
        if (arg < -1 || arg > 1) throw new Error('Domain Error');
        return fromRadians(Math.asin(arg));
      }
      case 'acos': {
        if (arg < -1 || arg > 1) throw new Error('Domain Error');
        return fromRadians(Math.acos(arg));
      }
      case 'atan':
        return fromRadians(Math.atan(arg));
      case 'ln':
        if (arg <= 0) throw new Error('Domain Error');
        return Math.log(arg);
      case 'log':
        if (arg <= 0) throw new Error('Domain Error');
        return Math.log10(arg);
      case 'log2':
        if (arg <= 0) throw new Error('Domain Error');
        return Math.log2(arg);
      case 'sqrt':
        if (arg < 0) throw new Error('Domain Error');
        return Math.sqrt(arg);
      case 'cbrt':
        return Math.cbrt(arg);
      case 'abs':
        return Math.abs(arg);
      default:
        throw new Error('Unknown Function');
    }
  }

  function parseExpr() {
    let left = parseTerm();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    while (
      peek() &&
      peek().type === 'op' &&
      (peek().value === '*' || peek().value === '/' || peek().value === 'mod')
    ) {
      const op = consume().value;
      const right = parseUnary();
      if (op === '*') {
        left *= right;
      } else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        if (right === 0) throw new Error('Modulo by zero');
        left %= right;
      }
    }
    return left;
  }

  function parseUnary() {
    if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePostfix();
    if (peek() && peek().type === 'op' && (peek().value === '^' || peek().value === 'yroot')) {
      const op = consume().value;
      const exp = parseUnary();
      if (op === '^') {
        const res = Math.pow(base, exp);
        if (!Number.isFinite(res)) throw new Error('Math Error');
        return res;
      } else {
        if (exp === 0) throw new Error('Root by zero');
        if (base < 0 && Number.isInteger(exp) && Math.abs(exp % 2) === 1) {
          return -Math.pow(-base, 1 / exp);
        }
        const res = Math.pow(base, 1 / exp);
        if (!Number.isFinite(res)) throw new Error('Math Error');
        return res;
      }
    }
    return base;
  }

  function parsePostfix() {
    let val = parsePrimary();
    while (peek() && peek().type === 'postfix') {
      const op = consume().value;
      if (op === '!') {
        val = factorial(val);
      } else if (op === '%') {
        val /= 100;
      } else if (op === '²') {
        val = val * val;
      } else if (op === '³') {
        val = val * val * val;
      }
    }
    return val;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end');

    if (tok.type === 'number') {
      consume();
      return tok.value;
    }

    if (tok.type === 'lparen') {
      consume();
      const val = parseExpr();
      if (!peek() || peek().type !== 'rparen') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return val;
    }

    if (tok.type === 'func') {
      const fnName = consume().value;
      if (!peek() || peek().type !== 'lparen') {
        throw new Error('Expected parenthesis');
      }
      consume();
      const arg = parseExpr();
      if (!peek() || peek().type !== 'rparen') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return applyFunction(fnName, arg);
    }

    throw new Error('Unexpected token');
  }

  try {
    const rawResult = parseExpr();
    if (pos !== tokens.length || typeof rawResult !== 'number' || !Number.isFinite(rawResult)) {
      return 'Error';
    }
    return formatResultNumber(rawResult);
  } catch {
    return 'Error';
  }
}

function formatResultNumber(num) {
  if (typeof num !== 'number' || !Number.isFinite(num)) {
    return 'Error';
  }
  if (Object.is(num, -0) || num === 0) return 0;
  return parseFloat(num.toPrecision(12));
}

function formatExpressionDisplay(expr) {
  if (!expr) return '0';
  let out = '';
  for (let i = 0; i < expr.length; i++) {
    if (expr.startsWith('yroot', i)) {
      out += ' ʸ√ ';
      i += 4;
      continue;
    }
    if (expr.startsWith('mod', i)) {
      out += ' mod ';
      i += 2;
      continue;
    }
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (ch === '*') {
      out += ' × ';
    } else if (ch === '/') {
      out += ' ÷ ';
    } else if (ch === '+') {
      out += prev === 'E' ? '+' : ' + ';
    } else if (ch === '-') {
      if (prev === 'E' || prev === '' || prev === '(' || ['*', '/', '+', '-', '^'].includes(prev)) {
        out += '−';
      } else {
        out += ' − ';
      }
    } else {
      out += ch;
    }
  }
  return out;
}

// ============================================================================
// UI Controller & Event Bindings (Browser Environment)
// ============================================================================

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    // State
    let expr = '';
    let lastAns = parseFloat(localStorage.getItem('calc_last_ans')) || 0;
    let isCalculated = false;
    let lastFormula = '';
    let angleMode = localStorage.getItem('calc_angle_mode') || 'DEG';
    let calcMode = localStorage.getItem('calc_mode') || 'scientific';
    let isSecond = false;
    let memory = parseFloat(localStorage.getItem('calc_memory')) || 0;
    let hasMemory = localStorage.getItem('calc_has_memory') === 'true';
    let history = [];
    try {
      history = JSON.parse(localStorage.getItem('calc_history')) || [];
    } catch {
      history = [];
    }

    // DOM Elements
    const displayMain = document.getElementById('display-main');
    const displayHistory = document.getElementById('display-history');
    const keypadWrapper = document.getElementById('keypad-wrapper');
    const memoryBar = document.getElementById('memory-bar');
    const memoryBadge = document.getElementById('memory-badge');
    const parenBadge = document.getElementById('paren-badge');
    const angleToggle = document.getElementById('angle-toggle');
    const angleKey = document.getElementById('angle-key');
    const secondBtn = document.getElementById('second-btn');
    const copyBtn = document.getElementById('copy-btn');
    const modeStandardBtn = document.getElementById('mode-standard');
    const modeScientificBtn = document.getElementById('mode-scientific');
    const themeToggle = document.getElementById('theme-toggle');
    const historyToggle = document.getElementById('history-toggle');
    const closeHistoryBtn = document.getElementById('close-history');
    const historySidebar = document.getElementById('history-sidebar');
    const historyList = document.getElementById('history-list');
    const clearHistoryBtn = document.getElementById('clear-history');

    const MULTI_DELETE_TOKENS = [
      'sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(',
      '10^(', 'log₂(',
      'sin(', 'cos(', 'tan(', 'log(', 'abs(', 'e^(', '2^(',
      'ln(', '√(', '∛(',
      'yroot', 'mod', 'Ans'
    ];

    // ========================================================================
    // Helpers for State Queries
    // ========================================================================

    function getOpenParenCount(str) {
      let count = 0;
      for (const ch of str) {
        if (ch === '(') count++;
        else if (ch === ')') count--;
      }
      return Math.max(0, count);
    }

    function endsWithBinaryOp(str) {
      return (
        /[+\-*/^]$/.test(str) ||
        str.endsWith('yroot') ||
        str.endsWith('mod')
      );
    }

    function endsWithOperand(str) {
      if (!str) return false;
      return (
        /[0-9)πe!%²³]$/.test(str) ||
        str.endsWith('Ans')
      );
    }

    function getCurrentNumberSegment(str) {
      // Returns trailing number part (including E and +/- inside exponent)
      const match = str.match(/(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d*)?$/);
      return match ? match[0] : '';
    }

    function isSingleExpressionSimpleNumber(str) {
      return /^-?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(str);
    }

    function computeLivePreview() {
      if (!expr || isCalculated || expr === 'Error') return '';
      // Only show preview if expression actually contains an operation, func, paren, or constant
      if (isSingleExpressionSimpleNumber(expr)) return '';

      const res = evaluateExpression(expr, {
        angleMode,
        ansValue: lastAns,
        autoClose: true
      });
      if (res === 'Error') return '';
      return `= ${res}`;
    }

    // ========================================================================
    // UI Rendering
    // ========================================================================

    function updateDisplay() {
      const shownMain = expr === 'Error' ? 'Error' : formatExpressionDisplay(expr);
      displayMain.textContent = shownMain;

      if (isCalculated && lastFormula) {
        displayHistory.textContent = lastFormula;
      } else {
        displayHistory.textContent = computeLivePreview();
      }

      // Dynamic font sizing
      displayMain.className = 'display-main';
      if (shownMain.length > 22) {
        displayMain.classList.add('shrink-xs');
      } else if (shownMain.length > 15) {
        displayMain.classList.add('shrink-small');
      } else if (shownMain.length > 10) {
        displayMain.classList.add('shrink-medium');
      }

      // Keep rightmost part visible if overflowing
      displayMain.scrollLeft = displayMain.scrollWidth;

      // Update parentheses badge
      const openCount = expr === 'Error' ? 0 : getOpenParenCount(expr);
      if (openCount > 0) {
        parenBadge.textContent = `( ${openCount}`;
        parenBadge.classList.remove('hidden');
      } else {
        parenBadge.classList.add('hidden');
      }
    }

    function updateAngleUI() {
      angleToggle.textContent = angleMode;
      angleKey.textContent = angleMode;
      localStorage.setItem('calc_angle_mode', angleMode);
    }

    function updateModeUI() {
      document.documentElement.setAttribute('data-mode', calcMode);
      const isSci = calcMode === 'scientific';
      modeStandardBtn.classList.toggle('active', !isSci);
      modeStandardBtn.setAttribute('aria-selected', String(!isSci));
      modeScientificBtn.classList.toggle('active', isSci);
      modeScientificBtn.setAttribute('aria-selected', String(isSci));
      localStorage.setItem('calc_mode', calcMode);
    }

    function updateSecondUI() {
      secondBtn.classList.toggle('active', isSecond);
      secondBtn.setAttribute('aria-pressed', String(isSecond));

      document.querySelectorAll('.shiftable').forEach((btn) => {
        btn.innerHTML = isSecond ? btn.dataset.altHtml : btn.dataset.html;
      });
    }

    function updateMemoryUI() {
      memoryBadge.classList.toggle('hidden', !hasMemory);
      const mcBtn = memoryBar.querySelector('[data-mem="mc"]');
      const mrBtn = memoryBar.querySelector('[data-mem="mr"]');
      mcBtn.disabled = !hasMemory;
      mrBtn.disabled = !hasMemory;
      localStorage.setItem('calc_memory', String(memory));
      localStorage.setItem('calc_has_memory', String(hasMemory));
    }

    function showError() {
      expr = 'Error';
      lastFormula = '';
      isCalculated = true;
      updateDisplay();
    }

    // ========================================================================
    // Input Processor
    // ========================================================================

    function processInput(type, val) {
      if (expr === 'Error' && type !== 'clear') {
        expr = '';
        lastFormula = '';
        isCalculated = false;
        if (type !== 'number' && type !== 'decimal' && type !== 'func' && type !== 'const' && type !== 'paren') {
          updateDisplay();
          return;
        }
      }

      switch (type) {
        case 'clear':
          expr = '';
          lastFormula = '';
          isCalculated = false;
          break;

        case 'backspace':
          if (isCalculated) {
            lastFormula = '';
            isCalculated = false;
          }
          if (!expr) break;

          let deleted = false;
          for (const tok of MULTI_DELETE_TOKENS) {
            if (expr.endsWith(tok)) {
              expr = expr.slice(0, -tok.length);
              deleted = true;
              break;
            }
          }
          if (!deleted) {
            expr = expr.slice(0, -1);
          }
          break;

        case 'number':
          if (isCalculated) {
            expr = val === '0' ? '0' : val;
            lastFormula = '';
            isCalculated = false;
          } else {
            const seg = getCurrentNumberSegment(expr);
            if (seg === '0' && val === '0') {
              // Avoid redundant 00
            } else if (seg === '0' && val !== '0') {
              expr = expr.slice(0, -1) + val;
            } else {
              expr += val;
            }
          }
          break;

        case 'decimal':
          if (isCalculated) {
            expr = '0.';
            lastFormula = '';
            isCalculated = false;
          } else {
            const seg = getCurrentNumberSegment(expr);
            if (seg.includes('.') || seg.includes('E')) break;
            if (seg) {
              expr += '.';
            } else if (expr === '' || endsWithBinaryOp(expr) || expr.endsWith('(') || expr.endsWith('-')) {
              expr += '0.';
            } else if (endsWithOperand(expr)) {
              expr += '*0.';
            }
          }
          break;

        case 'operator': {
          if (isCalculated) {
            lastFormula = '';
            isCalculated = false;
          }

          if (expr.endsWith('E') && (val === '+' || val === '-')) {
            expr += val;
            break;
          }
          if (expr.endsWith('E+') || expr.endsWith('E-')) {
            if (val === '+' || val === '-') {
              expr = expr.slice(0, -1) + val;
            }
            break;
          }

          if (expr === '') {
            if (val === '-') {
              expr = '-';
            } else {
              expr = '0' + val;
            }
            break;
          }

          if (expr === '-') {
            if (val !== '-') expr = '0' + val;
            break;
          }

          if (expr.endsWith('(')) {
            if (val === '-') expr += '-';
            break;
          }

          if (expr.endsWith('.')) {
            expr = expr.slice(0, -1);
          }

          if (endsWithBinaryOp(expr)) {
            // Replace trailing operator
            if (expr.endsWith('yroot')) {
              expr = expr.slice(0, -5) + val;
            } else if (expr.endsWith('mod')) {
              expr = expr.slice(0, -3) + val;
            } else {
              expr = expr.slice(0, -1) + val;
            }
          } else {
            expr += val;
          }
          break;
        }

        case 'func':
          if (isCalculated) {
            expr = val;
            lastFormula = '';
            isCalculated = false;
          } else {
            if (expr.endsWith('.')) expr = expr.slice(0, -1);
            expr += val;
          }
          break;

        case 'const':
          if (isCalculated) {
            expr = val;
            lastFormula = '';
            isCalculated = false;
          } else {
            if (expr.endsWith('.')) expr = expr.slice(0, -1);
            expr += val;
          }
          break;

        case 'paren':
          if (val === '(') {
            if (isCalculated) {
              expr = '(';
              lastFormula = '';
              isCalculated = false;
            } else {
              if (expr.endsWith('.')) expr = expr.slice(0, -1);
              expr += '(';
            }
          } else if (val === ')') {
            if (isCalculated) break;
            if (getOpenParenCount(expr) > 0 && endsWithOperand(expr)) {
              expr += ')';
            }
          }
          break;

        case 'postfix':
          if (isCalculated) {
            lastFormula = '';
            isCalculated = false;
            // Wrap negative number for squares/cubes so (-5)² = 25
            if ((val === '²' || val === '³') && expr.startsWith('-')) {
              expr = `(${expr})${val}`;
            } else {
              expr += val;
            }
          } else if (expr === '') {
            expr = '0' + val;
          } else if (endsWithOperand(expr)) {
            expr += val;
          }
          break;

        case 'reciprocal':
          if (isCalculated) {
            lastFormula = '';
            isCalculated = false;
            expr = `1/(${expr})`;
          } else if (expr === '' || endsWithBinaryOp(expr) || expr.endsWith('(')) {
            expr += '1/(';
          } else {
            const numMatch = expr.match(/(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?$/);
            if (numMatch) {
              const numStr = numMatch[0];
              expr = expr.slice(0, -numStr.length) + `1/(${numStr})`;
            } else if (expr.endsWith('Ans')) {
              expr = expr.slice(0, -3) + '1/(Ans)';
            } else if (expr.endsWith('π') || expr.endsWith('e')) {
              const c = expr.slice(-1);
              expr = expr.slice(0, -1) + `1/(${c})`;
            } else {
              expr = `1/(${expr})`;
            }
          }
          break;

        case 'exp':
          if (isCalculated) {
            if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(expr)) {
              expr += 'E';
              lastFormula = '';
              isCalculated = false;
            }
          } else {
            const seg = getCurrentNumberSegment(expr);
            if (seg && !seg.includes('E') && /[0-9]$/.test(expr)) {
              expr += 'E';
            }
          }
          break;

        case 'negate':
          if (expr === '' || expr === '0') {
            expr = expr === '0' ? '0' : '-';
            break;
          }
          if (expr === '-') {
            expr = '';
            break;
          }
          if (expr.endsWith('E')) {
            expr += '-';
            break;
          }
          if (expr.endsWith('E-')) {
            expr = expr.slice(0, -1);
            break;
          }
          if (isCalculated) {
            expr = expr.startsWith('-') ? expr.slice(1) : '-' + expr;
            lastFormula = '';
            break;
          }
          // Toggle trailing (-num) <-> num
          const negWrapped = expr.match(/\(-((?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?|π|e|Ans)\)$/);
          if (negWrapped) {
            expr = expr.slice(0, -negWrapped[0].length) + negWrapped[1];
          } else {
            const trailingOperand = expr.match(/((?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?|π|e|Ans)$/);
            if (trailingOperand) {
              const opStr = trailingOperand[1];
              const prefix = expr.slice(0, -opStr.length);
              if (prefix === '-') {
                expr = opStr;
              } else if (prefix === '') {
                expr = '-' + opStr;
              } else {
                expr = prefix + `(-${opStr})`;
              }
            } else if (endsWithBinaryOp(expr) || expr.endsWith('(')) {
              expr += '(-';
            }
          }
          break;

        case 'second':
          isSecond = !isSecond;
          updateSecondUI();
          return;

        case 'angle':
          angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
          updateAngleUI();
          updateDisplay();
          return;

        case 'equals': {
          if (!expr) return;
          if (expr.endsWith('.')) expr = expr.slice(0, -1);

          const result = evaluateExpression(expr, {
            angleMode,
            ansValue: lastAns,
            autoClose: true
          });

          if (result === 'Error') {
            showError();
            return;
          }

          // Build clean closed formula string for display & history
          let closedExpr = expr;
          const missingParens = getOpenParenCount(closedExpr);
          if (missingParens > 0) closedExpr += ')'.repeat(missingParens);

          const formattedFormula = formatExpressionDisplay(closedExpr);
          saveToHistory(formattedFormula, result);

          lastAns = result;
          localStorage.setItem('calc_last_ans', String(lastAns));
          lastFormula = `${formattedFormula} =`;
          expr = String(result);
          isCalculated = true;
          break;
        }
      }

      updateDisplay();
    }

    // ========================================================================
    // Memory Operations
    // ========================================================================

    function getCurrentEvaluatedValue() {
      if (!expr) return 0;
      const val = evaluateExpression(expr, {
        angleMode,
        ansValue: lastAns,
        autoClose: true
      });
      return val === 'Error' ? null : val;
    }

    memoryBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.mem-btn');
      if (!btn || btn.disabled) return;
      const action = btn.dataset.mem;

      if (action === 'mc') {
        memory = 0;
        hasMemory = false;
        updateMemoryUI();
        return;
      }

      if (action === 'mr') {
        const memStr = String(formatResultNumber(memory));
        if (isCalculated || expr === '' || expr === 'Error') {
          expr = memStr;
          lastFormula = '';
          isCalculated = false;
        } else {
          expr += memStr;
        }
        updateDisplay();
        return;
      }

      const currentVal = getCurrentEvaluatedValue();
      if (currentVal === null) return;

      if (action === 'ms') {
        memory = currentVal;
        hasMemory = true;
      } else if (action === 'm+') {
        memory = formatResultNumber(memory + currentVal);
        hasMemory = true;
      } else if (action === 'm-') {
        memory = formatResultNumber(memory - currentVal);
        hasMemory = true;
      }
      updateMemoryUI();
    });

    // ========================================================================
    // Keypad Event Delegation (Standard & Scientific)
    // ========================================================================

    keypadWrapper.addEventListener('click', (e) => {
      const keyBtn = e.target.closest('.key');
      if (!keyBtn) return;

      const useAlt = isSecond && keyBtn.classList.contains('shiftable');
      const type = useAlt ? keyBtn.dataset.altType : keyBtn.dataset.type;
      const val = useAlt ? keyBtn.dataset.altVal : keyBtn.dataset.val;

      processInput(type, val);
    });

    // ========================================================================
    // Physical Keyboard Input Bindings
    // ========================================================================

    function triggerButtonFlash(selector) {
      const btn = document.querySelector(selector);
      if (btn) {
        btn.classList.add('active-kb');
        setTimeout(() => btn.classList.remove('active-kb'), 130);
      }
    }

    window.addEventListener('keydown', (e) => {
      // Allow browser copy shortcut Ctrl+C / Cmd+C to copy display
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (!window.getSelection().toString()) {
          copyCurrentValue();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key;

      if (key === 'Enter' || key === '=') {
        e.preventDefault();
        triggerButtonFlash('[data-type="equals"]');
        processInput('equals');
      } else if (key === 'Escape' || key.toLowerCase() === 'c') {
        triggerButtonFlash('[data-type="clear"]');
        processInput('clear');
      } else if (key === 'Backspace') {
        triggerButtonFlash('[data-type="backspace"]');
        processInput('backspace');
      } else if (key >= '0' && key <= '9') {
        triggerButtonFlash(`[data-val="${key}"]`);
        processInput('number', key);
      } else if (key === '.') {
        triggerButtonFlash('[data-type="decimal"]');
        processInput('decimal', '.');
      } else if (key === '+' || key === '-' || key === '*' || key === '/' || key === '^') {
        triggerButtonFlash(`[data-key="${key}"]`);
        processInput('operator', key);
      } else if (key === '(' || key === ')') {
        triggerButtonFlash(`[data-val="${key}"]`);
        processInput('paren', key);
      } else if (key === '%') {
        triggerButtonFlash('[data-val="%"]');
        processInput('postfix', '%');
      } else if (key === '!') {
        triggerButtonFlash('[data-val="!"]');
        processInput('postfix', '!');
      } else if (key.toLowerCase() === 'n') {
        triggerButtonFlash('[data-type="negate"]');
        processInput('negate');
      } else if (key.toLowerCase() === 'p') {
        processInput('const', 'π');
      } else if (key === 'e') {
        // After digits, 'e' starts scientific notation; otherwise Euler's constant
        if (!isCalculated && /[0-9]$/.test(expr) && !getCurrentNumberSegment(expr).includes('E')) {
          processInput('exp');
        } else {
          processInput('const', 'e');
        }
      } else if (key === 'E') {
        processInput('exp');
      } else if (key.toLowerCase() === 'a') {
        processInput('const', 'Ans');
      } else if (key.toLowerCase() === 's') {
        processInput('func', 'sin(');
      } else if (key.toLowerCase() === 'o') {
        processInput('func', 'cos(');
      } else if (key.toLowerCase() === 't') {
        processInput('func', 'tan(');
      } else if (key.toLowerCase() === 'l') {
        processInput('func', 'ln(');
      } else if (key.toLowerCase() === 'g') {
        processInput('func', 'log(');
      } else if (key.toLowerCase() === 'r') {
        processInput('func', '√(');
      } else if (key.toLowerCase() === 'd') {
        processInput('angle');
      }
    });

    // ========================================================================
    // Copy to Clipboard
    // ========================================================================

    function copyCurrentValue() {
      const text = displayMain.textContent;
      if (!text || text === 'Error') return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          copyBtn.classList.add('copied');
          copyBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
          setTimeout(() => {
            copyBtn.classList.remove('copied');
            copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i>';
          }, 1200);
        }).catch(() => {});
      }
    }

    copyBtn.addEventListener('click', copyCurrentValue);

    // ========================================================================
    // Mode, Angle & Theme Controls
    // ========================================================================

    modeStandardBtn.addEventListener('click', () => {
      calcMode = 'standard';
      updateModeUI();
    });

    modeScientificBtn.addEventListener('click', () => {
      calcMode = 'scientific';
      updateModeUI();
    });

    angleToggle.addEventListener('click', () => {
      processInput('angle');
    });

    function initTheme() {
      const savedTheme = localStorage.getItem('calc_theme');
      const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const theme = savedTheme || (systemPrefersDark ? 'dark' : 'light');
      document.documentElement.setAttribute('data-theme', theme);
    }

    themeToggle.addEventListener('click', () => {
      const currentTheme = document.documentElement.getAttribute('data-theme');
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', newTheme);
      localStorage.setItem('calc_theme', newTheme);
    });

    // ========================================================================
    // History Logging Sidebar Panel
    // ========================================================================

    function saveToHistory(formattedExpr, result) {
      history.unshift({
        expr: formattedExpr,
        result: String(result),
        angleMode
      });
      if (history.length > 30) history.pop();

      localStorage.setItem('calc_history', JSON.stringify(history));
      renderHistory();
    }

    function renderHistory() {
      historyList.innerHTML = '';

      if (history.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-history-msg';
        empty.textContent = 'No calculations yet';
        historyList.appendChild(empty);
        return;
      }

      history.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.dataset.index = index;
        div.setAttribute('role', 'button');
        div.setAttribute('tabindex', '0');
        div.setAttribute('aria-label', `Equation: ${item.expr} Result: ${item.result}`);

        const exprDiv = document.createElement('div');
        exprDiv.className = 'history-item-expr';
        exprDiv.textContent = `${item.expr} =`;

        const resDiv = document.createElement('div');
        resDiv.className = 'history-item-result';
        resDiv.textContent = item.result;

        div.appendChild(exprDiv);
        div.appendChild(resDiv);
        historyList.appendChild(div);
      });
    }

    historyList.addEventListener('click', (e) => {
      const item = e.target.closest('.history-item');
      if (!item) return;

      const index = parseInt(item.dataset.index, 10);
      const selectedItem = history[index];
      if (selectedItem) {
        expr = String(selectedItem.result);
        lastFormula = `${selectedItem.expr} =`;
        isCalculated = true;
        updateDisplay();
        historySidebar.classList.remove('open');
        historySidebar.setAttribute('aria-hidden', 'true');
      }
    });

    historyList.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const item = e.target.closest('.history-item');
        if (item) item.click();
      }
    });

    clearHistoryBtn.addEventListener('click', () => {
      history = [];
      localStorage.removeItem('calc_history');
      renderHistory();
    });

    function toggleHistory(forceOpen) {
      const open = typeof forceOpen === 'boolean' ? forceOpen : !historySidebar.classList.contains('open');
      historySidebar.classList.toggle('open', open);
      historySidebar.setAttribute('aria-hidden', String(!open));
    }

    historyToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleHistory();
    });

    closeHistoryBtn.addEventListener('click', () => toggleHistory(false));

    document.addEventListener('click', (e) => {
      if (
        historySidebar.classList.contains('open') &&
        !historySidebar.contains(e.target) &&
        e.target !== historyToggle &&
        !historyToggle.contains(e.target)
      ) {
        toggleHistory(false);
      }
    });

    // Initialize UI
    initTheme();
    updateModeUI();
    updateAngleUI();
    updateSecondUI();
    updateMemoryUI();
    renderHistory();
    updateDisplay();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    tokenizeExpression,
    evaluateExpression,
    formatExpressionDisplay,
    formatResultNumber
  };
}
