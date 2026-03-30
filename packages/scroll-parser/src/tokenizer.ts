import type { Token, TokenType } from "./types";

// ─── Patterns ──────────────────────────────────────────────────

const RE = {
  frontmatterFence: /^---\s*$/,
  heading:          /^(#{1,6})\s+(.+)$/,
  directiveStart:   /^:::(\w[\w-]*)(?:\s+(.+))?\s*$/,
  directiveEnd:     /^:::\s*$/,
  listItem:         /^-\s+(.+)$/,
  stageBreak:       /^---\s*$/,
  blank:            /^\s*$/,
};

// ─── Tokenizer ─────────────────────────────────────────────────

export function tokenize(source: string): Token[] {
  const lines = source.split("\n");
  const tokens: Token[] = [];

  let inFrontmatter = false;
  let frontmatterSeen = false;
  let inDirective = false;
  let firstContentSeen = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = i + 1;

    // ── Frontmatter gate ──
    if (!frontmatterSeen && !firstContentSeen && RE.frontmatterFence.test(raw)) {
      if (!inFrontmatter) {
        inFrontmatter = true;
        tokens.push(tok("frontmatter_start", raw, line));
        continue;
      }
    }

    if (inFrontmatter) {
      if (RE.frontmatterFence.test(raw)) {
        inFrontmatter = false;
        frontmatterSeen = true;
        tokens.push(tok("frontmatter_end", raw, line));
        continue;
      }
      // Frontmatter field (key: value)
      const kv = raw.match(/^(\w[\w.-]*):\s*(.*)$/);
      if (kv) {
        tokens.push(tok("frontmatter_field", raw, line, {
          key: kv[1],
          value: kv[2],
        }));
      }
      continue;
    }

    // ── Inside directive block ──
    if (inDirective) {
      if (RE.directiveEnd.test(raw)) {
        inDirective = false;
        tokens.push(tok("directive_end", raw, line));
        continue;
      }
      tokens.push(tok("directive_line", raw, line));
      continue;
    }

    // ── Blank lines ──
    if (RE.blank.test(raw)) {
      tokens.push(tok("blank", raw, line));
      continue;
    }

    firstContentSeen = true;

    // ── Directive start ──
    const dirMatch = raw.match(RE.directiveStart);
    if (dirMatch) {
      inDirective = true;
      tokens.push(tok("directive_start", raw, line, {
        directive: dirMatch[1],
        modifier: dirMatch[2] ?? "",
      }));
      continue;
    }

    // ── Stage break (--- that is NOT frontmatter fence) ──
    if (RE.stageBreak.test(raw)) {
      tokens.push(tok("stage_break", raw, line));
      continue;
    }

    // ── Heading ──
    const headMatch = raw.match(RE.heading);
    if (headMatch) {
      tokens.push(tok("heading", headMatch[2], line, {
        level: String(headMatch[1].length),
      }));
      continue;
    }

    // ── List item ──
    const listMatch = raw.match(RE.listItem);
    if (listMatch) {
      tokens.push(tok("list_item", listMatch[1], line));
      continue;
    }

    // ── Plain text ──
    tokens.push(tok("text", raw, line));
  }

  return tokens;
}

// ─── Helpers ───────────────────────────────────────────────────

function tok(
  type: TokenType,
  value: string,
  line: number,
  meta?: Record<string, string | number | string[]>,
): Token {
  return { type, value, line, column: 1, meta };
}
