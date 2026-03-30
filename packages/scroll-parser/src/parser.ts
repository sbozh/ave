import type {
  Token,
  ScrollDocument,
  ScrollConfig,
  StageNode,
  ContentNode,
  DialogueNode,
  DialogueLine,
  CardsNode,
  CardItem,
  MemoNode,
  HeadingNode,
  ParagraphNode,
  ListNode,
} from "./types";
import { tokenize } from "./tokenizer";
import { parseInline } from "./inline";

// ─── Public API ────────────────────────────────────────────────

export function parse(source: string): ScrollDocument {
  const tokens = tokenize(source);
  return parseTokens(tokens);
}

// ─── Parser ────────────────────────────────────────────────────

function parseTokens(tokens: Token[]): ScrollDocument {
  const config: ScrollConfig = { name: "untitled" };
  const stages: StageNode[] = [];
  let currentContent: ContentNode[] = [];
  let stageIndex = 0;
  let i = 0;

  // ── Pass 1: frontmatter ──
  while (i < tokens.length) {
    const t = tokens[i];
    if (t.type === "frontmatter_start") {
      i++;
      while (i < tokens.length && tokens[i].type !== "frontmatter_end") {
        if (tokens[i].type === "frontmatter_field" && tokens[i].meta) {
          const key = tokens[i].meta!.key as string;
          const val = tokens[i].meta!.value as string;
          (config as Record<string, unknown>)[key] = val;
        }
        i++;
      }
      i++; // skip frontmatter_end
      continue;
    }
    if (t.type === "blank") { i++; continue; }
    break;
  }

  // ── Pass 2: stages (split by stage_break) ──
  while (i < tokens.length) {
    const t = tokens[i];

    if (t.type === "stage_break") {
      // Flush current stage if it has content
      if (currentContent.length > 0) {
        stages.push(makeStage(stageIndex, currentContent, tokens[i]));
        currentContent = [];
        stageIndex++;
      }
      i++;
      continue;
    }

    if (t.type === "blank") { i++; continue; }

    // ── Heading ──
    if (t.type === "heading") {
      const level = Number(t.meta?.level ?? 1);
      currentContent.push({
        type: "heading",
        level,
        children: parseInline(t.value),
        position: pos(t),
      } satisfies HeadingNode);
      i++;
      continue;
    }

    // ── Directive block ──
    if (t.type === "directive_start") {
      const directive = t.meta?.directive as string;
      const modifier = (t.meta?.modifier as string) || undefined;
      const startLine = t.line;
      const bodyTokens: Token[] = [];
      i++;
      while (i < tokens.length && tokens[i].type !== "directive_end") {
        bodyTokens.push(tokens[i]);
        i++;
      }
      i++; // skip directive_end

      const node = parseDirective(directive, modifier, bodyTokens, startLine);
      if (node) currentContent.push(node);
      continue;
    }

    // ── List item (outside directive) ──
    if (t.type === "list_item") {
      const items: string[] = [];
      while (i < tokens.length && tokens[i].type === "list_item") {
        items.push(tokens[i].value);
        i++;
      }
      currentContent.push({ type: "list", items, position: pos(t) } satisfies ListNode);
      continue;
    }

    // ── Plain text → paragraph ──
    if (t.type === "text") {
      const textParts: string[] = [];
      while (i < tokens.length && tokens[i].type === "text") {
        textParts.push(tokens[i].value);
        i++;
      }
      currentContent.push({
        type: "paragraph",
        children: parseInline(textParts.join("\n")),
        position: pos(t),
      } satisfies ParagraphNode);
      continue;
    }

    // Skip unknown tokens
    i++;
  }

  // Flush last stage
  if (currentContent.length > 0) {
    stages.push(makeStage(stageIndex, currentContent, tokens[tokens.length - 1]));
  }

  return { type: "scroll", config, stages };
}

// ─── Directive Parsers ─────────────────────────────────────────

function parseDirective(
  directive: string,
  modifier: string | undefined,
  body: Token[],
  startLine: number,
): ContentNode | null {
  switch (directive) {
    case "dialogue":
      return parseDialogue(modifier, body, startLine);
    case "cards":
      return parseCards(body, startLine);
    case "memo":
      return parseMemo(body, startLine);
    default:
      return null;
  }
}

function parseDialogue(
  modifier: string | undefined,
  body: Token[],
  startLine: number,
): DialogueNode {
  const lines: DialogueLine[] = [];

  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.type === "list_item" ? t.value : t.value.replace(/^-\s+/, "");
    // Pattern: speaker: "text" or speaker: text
    const match = raw.match(/^(\w+):\s*"?(.+?)"?\s*$/);
    if (match) {
      lines.push({ speaker: match[1], text: match[2] });
    }
  }

  return {
    type: "dialogue",
    modifier,
    lines,
    position: { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } },
  };
}

function parseCards(body: Token[], startLine: number): CardsNode {
  const items: CardItem[] = [];

  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.type === "list_item" ? t.value : t.value.replace(/^-\s+/, "");

    // Check for {free} pattern
    const freeMatch = raw.match(/^\{free\}\s*\|\s*(.*)$/);
    if (freeMatch) {
      items.push({ label: "", subtitle: freeMatch[1].trim(), free: true });
      continue;
    }

    // Regular: label | subtitle
    const pipeIdx = raw.indexOf("|");
    if (pipeIdx !== -1) {
      items.push({
        label: raw.slice(0, pipeIdx).trim(),
        subtitle: raw.slice(pipeIdx + 1).trim(),
        free: false,
      });
    } else {
      items.push({ label: raw.trim(), subtitle: "", free: false });
    }
  }

  return {
    type: "cards",
    items,
    position: { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } },
  };
}

function parseMemo(body: Token[], startLine: number): MemoNode {
  const queries: string[] = [];

  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.type === "list_item" ? t.value : t.value.replace(/^-\s+/, "");
    if (raw.trim()) queries.push(raw.trim());
  }

  return {
    type: "memo",
    queries,
    position: { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } },
  };
}

// ─── Helpers ───────────────────────────────────────────────────

function makeStage(index: number, children: ContentNode[], lastToken?: Token): StageNode {
  return {
    type: "stage",
    id: `stage-${index}`,
    children,
    position: lastToken
      ? { start: { line: lastToken.line, column: 1 }, end: { line: lastToken.line, column: 1 } }
      : undefined,
  };
}

function pos(t: Token) {
  return { start: { line: t.line, column: t.column }, end: { line: t.line, column: t.column } };
}
