// L081-semver: semver.is_valid, semver.compare (DESIGN.md "Leaves"). OPA's semver builtins
// (topdown/builtins.go: builtinSemverIsValid, builtinSemverCompare) follow SemVer 2.0.0 exactly:
// a version is major.minor.patch with no leading zeros, an optional hyphenated pre-release of
// dot-separated identifiers (numeric ones without leading zeros), and optional build metadata
// (ignored in precedence). is_valid answers false for every invalid value, non-strings included,
// and never throws. compare answers -1, 0 or 1 by SemVer precedence (a pre-release precedes the
// release; numeric identifiers compare numerically and precede alphanumeric ones; a shorter
// pre-release list precedes a longer one it prefixes) and refuses an invalid operand with
// eval_builtin_error naming it. A wrong operand type is the usual eval_type_error.


import { num } from '../core/number.js';
import { builtinError, operandOf } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

const NUM = '(?:0|[1-9]\\d*)';
const PRE_ID = '(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)';
const BUILD_ID = '[0-9a-zA-Z-]+';
const SEMVER = new RegExp(
  `^(${NUM})\\.(${NUM})\\.(${NUM})(?:-(${PRE_ID}(?:\\.${PRE_ID})*))?(?:\\+${BUILD_ID}(?:\\.${BUILD_ID})*)?$`,
);

function parse(value) {
  if (!isString(value)) return null;
  const m = SEMVER.exec(value);
  if (m === null) return null;
  return { core: [m[1], m[2], m[3]], pre: m[4] === undefined ? null : m[4].split('.') };
}

// Numeric strings without leading zeros: longer is larger, then lexicographic.
function cmpNumeric(a, b) {
  if (a.length !== b.length) return a.length < b.length ? -1 : 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

const isNumericId = (id) => /^\d+$/.test(id);

function cmpPre(a, b) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if (i >= a.length) return -1;
    if (i >= b.length) return 1;
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    const xn = isNumericId(x);
    const yn = isNumericId(y);
    if (xn && yn) return cmpNumeric(x, y);
    if (xn) return -1;
    if (yn) return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

function compare([a, b]) {
  operandOf('semver.compare', 1, a, 'string');
  operandOf('semver.compare', 2, b, 'string');
  const pa = parse(a);
  if (pa === null) {
    throw builtinError('semver.compare', `operand 1: string ${JSON.stringify(a)} is not a valid SemVer`);
  }
  const pb = parse(b);
  if (pb === null) {
    throw builtinError('semver.compare', `operand 2: string ${JSON.stringify(b)} is not a valid SemVer`);
  }
  for (let i = 0; i < 3; i += 1) {
    const c = cmpNumeric(pa.core[i], pb.core[i]);
    if (c !== 0) return num(c);
  }
  return num(cmpPre(pa.pre, pb.pre));
}

defineBuiltin('semver.is_valid', { fn: ([v]) => parse(v) !== null });
defineBuiltin('semver.compare', { fn: compare });
