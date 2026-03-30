import type { InlineNode } from "./types";

// ─── Inline Expression Parsing ─────────────────────────────────

/**
 * Parse inline content — text, **bold**, *italic*, [links](url),
 * {input:name, ...attrs}, {varName}.
 */
export function parseInline(source: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let pos = 0;

  while (pos < source.length) {
    // ── Input expression: {input:name, key:"val"} ──
    if (source[pos] === "{") {
      const end = source.indexOf("}", pos);
      if (end !== -1) {
        const inner = source.slice(pos + 1, end);

        if (inner.startsWith("input:")) {
          nodes.push(parseInputExpr(inner));
          pos = end + 1;
          continue;
        }

        // Var expression: {name}
        if (/^[a-zA-Z_]\w*$/.test(inner)) {
          nodes.push({ type: "var", name: inner });
          pos = end + 1;
          continue;
        }
      }
    }

    // ── Bold: **text** ──
    if (source[pos] === "*" && source[pos + 1] === "*") {
      const closeIdx = source.indexOf("**", pos + 2);
      if (closeIdx !== -1) {
        const content = source.slice(pos + 2, closeIdx);
        nodes.push({ type: "strong", children: parseInline(content) });
        pos = closeIdx + 2;
        continue;
      }
    }

    // ── Italic: *text* (but not **) ──
    if (source[pos] === "*" && source[pos + 1] !== "*") {
      const closeIdx = findClosingSingle(source, pos + 1, "*");
      if (closeIdx !== -1) {
        const content = source.slice(pos + 1, closeIdx);
        nodes.push({ type: "emphasis", children: parseInline(content) });
        pos = closeIdx + 1;
        continue;
      }
    }

    // ── Link: [text](url) ──
    if (source[pos] === "[") {
      const closeBracket = source.indexOf("]", pos);
      if (closeBracket !== -1 && source[closeBracket + 1] === "(") {
        const closeParen = source.indexOf(")", closeBracket + 2);
        if (closeParen !== -1) {
          const text = source.slice(pos + 1, closeBracket);
          const url = source.slice(closeBracket + 2, closeParen);
          nodes.push({
            type: "link",
            url,
            children: parseInline(text),
          });
          pos = closeParen + 1;
          continue;
        }
      }
    }

    // ── Collect plain text until next special char ──
    const nextSpecial = findNextSpecial(source, pos + 1);
    const textEnd = nextSpecial === -1 ? source.length : nextSpecial;
    const text = source.slice(pos, textEnd);
    if (text) {
      // Merge with previous text node if possible
      const last = nodes[nodes.length - 1];
      if (last?.type === "text") {
        last.value += text;
      } else {
        nodes.push({ type: "text", value: text });
      }
    }
    pos = textEnd;
  }

  return nodes;
}

// ─── Helpers ───────────────────────────────────────────────────

function findClosingSingle(s: string, from: number, ch: string): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === ch && s[i + 1] !== ch) return i;
  }
  return -1;
}

function findNextSpecial(s: string, from: number): number {
  for (let i = from; i < s.length; i++) {
    if ("{*[".includes(s[i])) return i;
  }
  return -1;
}

function parseInputExpr(inner: string): {
  type: "input";
  name: string;
  attrs: Record<string, string>;
} {
  // input:name, placeholder:"Peregrini", maxLength:"24"
  const parts = inner.slice(6).split(",").map((s) => s.trim());
  const name = parts[0];
  const attrs: Record<string, string> = {};
  for (let i = 1; i < parts.length; i++) {
    const kv = parts[i].match(/^(\w+):\s*"([^"]*)"|^(\w+):\s*(\S+)/);
    if (kv) {
      const key = kv[1] ?? kv[3];
      const val = kv[2] ?? kv[4];
      attrs[key] = val;
    }
  }
  return { type: "input", name, attrs };
}
