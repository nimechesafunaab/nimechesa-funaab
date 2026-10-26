// Safe arithmetic for fields typed by the lecturer, such as "2xy" or "5(x^2 - y^2)".
// The text is parsed once into a tree of closures; nothing is ever passed to eval.
//
// Grammar: + − × ÷ (also * and /), ^ or ** (right-associative, binds tighter than a unary
// minus, so −x^2 = −(x²)), implicit multiplication (2xy, 3(x + y), x sin(y)), parentheses,
// the variables x y z t, the constants pi and e, and the functions below.

export type Vars = { x: number; y: number; z: number; t: number };
export type Compiled = (v: Vars) => number;

export class ExprError extends Error {}

const FUNCTIONS: Record<string, (...a: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  sqrt: Math.sqrt,
  abs: Math.abs,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };
const VARIABLES = ["x", "y", "z", "t"] as const;
// Longest names first, so "sinh" is not read as "sin" then "h".
const NAMES = [...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS)].sort((a, b) => b.length - a.length);

type Token = { kind: "num"; value: number } | { kind: "name"; name: string } | { kind: "op"; op: string };

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\*\*/g, "^");
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i))!;
      if (!m) throw new ExprError(`Unexpected "${c}".`);
      out.push({ kind: "num", value: Number(m[0]) });
      i += m[0].length;
    } else if (/[a-z]/i.test(c)) {
      const rest = s.slice(i).toLowerCase();
      const name = NAMES.find((n) => rest.startsWith(n)) ?? rest[0];
      if (!NAMES.includes(name) && !(VARIABLES as readonly string[]).includes(name)) throw new ExprError(`Unknown name "${s.slice(i).match(/^[a-z]+/i)![0]}". Use x, y, z, t, pi, e or a function such as sin.`);
      out.push({ kind: "name", name });
      i += name.length;
    } else if ("+-*/^(),".includes(c)) {
      out.push({ kind: "op", op: c });
      i++;
    } else {
      throw new ExprError(`Unexpected "${c}".`);
    }
  }
  return out;
}

/** Parses an expression in x, y, z and t. Throws ExprError with a readable message. */
export function compile(src: string): Compiled {
  const tokens = tokenize(src);
  if (tokens.length === 0) throw new ExprError("Type an expression.");
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (op: string) => peek()?.kind === "op" && (peek() as { op: string }).op === op;
  const expect = (op: string) => {
    if (!isOp(op)) throw new ExprError(`Expected "${op}".`);
    pos++;
  };
  const startsPrimary = () => {
    const t = peek();
    return !!t && (t.kind === "num" || t.kind === "name" || (t.kind === "op" && t.op === "("));
  };

  function expr(): Compiled {
    let left = term();
    while (isOp("+") || isOp("-")) {
      const op = (tokens[pos++] as { op: string }).op;
      const [a, b] = [left, term()];
      left = op === "+" ? (v) => a(v) + b(v) : (v) => a(v) - b(v);
    }
    return left;
  }

  function term(): Compiled {
    let left = unary();
    for (;;) {
      if (isOp("*") || isOp("/")) {
        const op = (tokens[pos++] as { op: string }).op;
        const [a, b] = [left, unary()];
        left = op === "*" ? (v) => a(v) * b(v) : (v) => a(v) / b(v);
      } else if (startsPrimary()) {
        const [a, b] = [left, power()]; // implicit multiplication: 2xy, 3(x + y)
        left = (v) => a(v) * b(v);
      } else return left;
    }
  }

  function unary(): Compiled {
    if (isOp("-")) {
      pos++;
      const a = unary();
      return (v) => -a(v);
    }
    if (isOp("+")) {
      pos++;
      return unary();
    }
    return power();
  }

  function power(): Compiled {
    const base = primary();
    if (!isOp("^")) return base;
    pos++;
    const exponent = unary(); // right-associative: 2^3^2 = 2^9, and x^-2 works
    return (v) => base(v) ** exponent(v);
  }

  function primary(): Compiled {
    const t = peek();
    if (!t) throw new ExprError("The expression ends too soon.");
    pos++;
    if (t.kind === "num") return () => t.value;
    if (t.kind === "op") {
      if (t.op !== "(") throw new ExprError(`Unexpected "${t.op}".`);
      const inner = expr();
      expect(")");
      return inner;
    }
    if (t.name in CONSTANTS) {
      const c = CONSTANTS[t.name];
      return () => c;
    }
    if (t.name in FUNCTIONS) {
      const f = FUNCTIONS[t.name];
      expect("(");
      const args = [expr()];
      while (isOp(",")) {
        pos++;
        args.push(expr());
      }
      expect(")");
      if (args.length !== f.length) throw new ExprError(`${t.name} takes ${f.length} argument${f.length > 1 ? "s" : ""}.`);
      return args.length === 1 ? (v) => f(args[0](v)) : (v) => f(...args.map((a) => a(v)));
    }
    const name = t.name as (typeof VARIABLES)[number];
    return (v) => v[name];
  }

  const result = expr();
  if (pos < tokens.length) throw new ExprError(`Unexpected "${tokens[pos].kind === "op" ? (tokens[pos] as { op: string }).op : "text"}" near the end.`);
  return result;
}

/** The error message for an expression, or null if it parses. */
export function exprProblem(src: string): string | null {
  try {
    compile(src);
    return null;
  } catch (e) {
    return e instanceof ExprError ? e.message : String(e);
  }
}

/** Which of x, y, z, t an expression uses (to tell 2D from 3D and steady from unsteady). */
export function usesVariable(src: string, name: (typeof VARIABLES)[number]) {
  try {
    return tokenize(src).some((t) => t.kind === "name" && t.name === name);
  } catch {
    return false;
  }
}
