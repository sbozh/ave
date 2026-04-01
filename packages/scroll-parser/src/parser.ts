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
  CardAction,
  MemoNode,
  MemoSubBlock,
  MemoRecord,
  MemoField,
  FreeNode,
  ActNode,
  PhaseNode,
  PhasePackEntry,
  PhaseExpandEntry,
  HeadingNode,
  ParagraphNode,
  ListNode,
  BlockParserPlugin,
} from "./types";
import { tokenize, registerNestedBlock } from "./tokenizer";
import { parseInline } from "./inline";

// ─── Plugin Registry ───────────────────────────────────────────

const pluginRegistry = new Map<string, BlockParserPlugin>();

/** Register a custom block parser plugin. */
export function registerBlockParser(plugin: BlockParserPlugin): void {
  pluginRegistry.set(plugin.name, plugin);
  if (plugin.nested) {
    registerNestedBlock(plugin.name);
  }
}

/** Create a parser instance with custom plugins (chainable). */
export function createParser() {
  const localPlugins = new Map<string, BlockParserPlugin>();

  const instance = {
    extend(plugin: BlockParserPlugin) {
      localPlugins.set(plugin.name, plugin);
      if (plugin.nested) {
        registerNestedBlock(plugin.name);
      }
      return instance;
    },
    parse(source: string): ScrollDocument {
      const tokens = tokenize(source);
      return parseTokens(tokens, localPlugins);
    },
  };

  return instance;
}

// ─── Public API ────────────────────────────────────────────────

export function parse(source: string): ScrollDocument {
  const tokens = tokenize(source);
  return parseTokens(tokens, pluginRegistry);
}

// ─── Parser ────────────────────────────────────────────────────

function parseTokens(
  tokens: Token[],
  plugins: Map<string, BlockParserPlugin>,
): ScrollDocument {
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
      i++;
      continue;
    }
    if (t.type === "blank") { i++; continue; }
    break;
  }

  // ── Pass 2: stages (split by stage_break) ──
  while (i < tokens.length) {
    const t = tokens[i];

    if (t.type === "stage_break") {
      if (currentContent.length > 0) {
        stages.push(makeStage(stageIndex, currentContent, tokens[i]));
        currentContent = [];
        stageIndex++;
      }
      i++;
      continue;
    }

    if (t.type === "blank") { i++; continue; }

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

      const node = parseDirective(directive, modifier, bodyTokens, startLine, plugins);
      if (node) currentContent.push(node);
      continue;
    }

    if (t.type === "list_item") {
      const items: string[] = [];
      while (i < tokens.length && tokens[i].type === "list_item") {
        items.push(tokens[i].value);
        i++;
      }
      currentContent.push({ type: "list", items, position: pos(t) } satisfies ListNode);
      continue;
    }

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

    i++;
  }

  if (currentContent.length > 0) {
    stages.push(makeStage(stageIndex, currentContent, tokens[tokens.length - 1]));
  }

  return { type: "scroll", config, stages };
}

// ─── Directive Router ──────────────────────────────────────────

function parseDirective(
  directive: string,
  modifier: string | undefined,
  body: Token[],
  startLine: number,
  plugins: Map<string, BlockParserPlugin>,
): ContentNode | null {
  // Built-in parsers
  switch (directive) {
    case "dialogue": return parseDialogue(modifier, body, startLine);
    case "cards":    return parseCards(body, startLine);
    case "memo":     return parseMemo(body, startLine);
    case "free":     return parseFree(body, startLine);
    case "act":      return parseAct(modifier, body, startLine);
    case "phase":    return parsePhase(modifier, body, startLine);
  }

  // Plugin registry
  const plugin = plugins.get(directive);
  if (plugin) {
    return plugin.parse(modifier, body, startLine);
  }

  // Unknown directive → CustomNode
  return {
    type: "custom",
    directive,
    modifier,
    props: { rawLines: body.filter((t) => t.type !== "blank").map((t) => t.value) },
    position: { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } },
  };
}

// ─── Built-in Directive Parsers ────────────────────────────────

function parseDialogue(
  modifier: string | undefined,
  body: Token[],
  startLine: number,
): DialogueNode {
  const lines: DialogueLine[] = [];
  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.type === "list_item" ? t.value : t.value.replace(/^-\s+/, "");
    const match = raw.match(/^(\w+):\s*"?(.+?)"?\s*$/);
    if (match) lines.push({ speaker: match[1], text: match[2] });
  }
  return { type: "dialogue", modifier, lines, position: posRange(startLine) };
}

/** Parse ACTION("value") from subtitle text. Returns [action, remainingSubtitle]. */
function parseCardAction(subtitle: string): [CardAction | undefined, string] {
  const actionMatch = subtitle.match(/^(COPY|INTERRUPT|CLARIFY)\("([^"]*)"\)\.?\s*(.*)$/);
  if (actionMatch) {
    const type = actionMatch[1].toLowerCase() as "copy" | "interrupt" | "clarify";
    return [{ type, value: actionMatch[2] }, actionMatch[3].trim()];
  }
  return [undefined, subtitle];
}

function parseCards(body: Token[], startLine: number): CardsNode {
  const items: CardItem[] = [];
  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.type === "list_item" ? t.value : t.value.replace(/^-\s+/, "");

    const freeMatch = raw.match(/^\{free\}\s*\|\s*(.*)$/);
    if (freeMatch) {
      const [action, subtitle] = parseCardAction(freeMatch[1].trim());
      items.push({ label: "", subtitle: action ? action.value : subtitle, free: true, action });
      continue;
    }

    const pipeIdx = raw.indexOf("|");
    if (pipeIdx !== -1) {
      const label = raw.slice(0, pipeIdx).trim();
      const rawSubtitle = raw.slice(pipeIdx + 1).trim();
      const [action, subtitle] = parseCardAction(rawSubtitle);
      items.push({ label, subtitle, free: false, action });
    } else {
      items.push({ label: raw.trim(), subtitle: "", free: false });
    }
  }
  return { type: "cards", items, position: posRange(startLine) };
}

function parseMemo(body: Token[], startLine: number): MemoNode {
  const queries: string[] = [];
  const subBlocks: MemoSubBlock[] = [];

  let inSubBlock = false;
  let currentLabel = "";
  let currentRecords: MemoRecord[] = [];

  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.value;

    // Sub-block start: :::items, :::history, etc.
    const subStart = raw.match(/^:::(\w[\w-]*)\s*$/);
    if (subStart && !inSubBlock) {
      inSubBlock = true;
      currentLabel = subStart[1];
      currentRecords = [];
      continue;
    }

    // Sub-block end: :::
    if (inSubBlock && /^:::\s*$/.test(raw)) {
      subBlocks.push({ label: currentLabel, records: currentRecords });
      inSubBlock = false;
      currentLabel = "";
      currentRecords = [];
      continue;
    }

    if (inSubBlock) {
      // Parse pipe-delimited record
      const line = raw.replace(/^-\s+/, "").trim();
      if (line) currentRecords.push(parseMemoRecord(line));
      continue;
    }

    // Top-level: query slot declarations
    const line = t.type === "list_item" ? t.value : raw.replace(/^-\s+/, "");
    if (line.trim()) queries.push(line.trim());
  }

  // Flush unclosed sub-block
  if (inSubBlock && currentRecords.length > 0) {
    subBlocks.push({ label: currentLabel, records: currentRecords });
  }

  return { type: "memo", queries, subBlocks, position: posRange(startLine) };
}

function parseMemoRecord(raw: string): MemoRecord {
  const parts = raw.split("|").map((s) => s.trim());
  const id = parts[0] || "";
  const fields: MemoField[] = [];

  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    const kvMatch = part.match(/^(\w[\w-]*):\s*(.+)$/);
    if (kvMatch) {
      fields.push({ key: kvMatch[1], value: kvMatch[2] });
    } else {
      fields.push({ value: part });
    }
  }

  return { id, fields };
}

function parseFree(body: Token[], startLine: number): FreeNode {
  const lines = body.filter((t) => t.type !== "blank").map((t) => t.value);

  // Find the --- separator
  const sepIdx = lines.findIndex((l) => /^---\s*$/.test(l));

  if (sepIdx === -1) {
    // Open (unresolved)
    return {
      type: "free",
      userContent: lines.join("\n").trim(),
      agentSuggestions: null,
      closed: false,
      position: posRange(startLine),
    };
  }

  // Closed
  const userContent = lines.slice(0, sepIdx).join("\n").trim();
  const agentLines = lines.slice(sepIdx + 1);

  // Extract suggestions (skip AGENT-SUGGESTIONS: header)
  const suggestions: string[] = [];
  let pastHeader = false;
  for (const line of agentLines) {
    if (!pastHeader && /^AGENT-SUGGESTIONS:/.test(line)) {
      pastHeader = true;
      continue;
    }
    const item = line.replace(/^-\s+/, "").trim();
    if (item) suggestions.push(item);
  }

  return {
    type: "free",
    userContent,
    agentSuggestions: suggestions,
    closed: true,
    position: posRange(startLine),
  };
}

function parseAct(
  modifier: string | undefined,
  body: Token[],
  startLine: number,
): ActNode {
  const attrs = parseAttrs(modifier);
  let name = "";
  let fromTier = "";
  let toTier = "";
  const requires: string[] = [];
  const grants: string[] = [];

  let section: "root" | "requires" | "grants" = "root";

  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.value.trim();

    if (raw === "requires:") { section = "requires"; continue; }
    if (raw === "grants_on_complete:") { section = "grants"; continue; }

    if (section === "root") {
      const kv = raw.match(/^(\w[\w_]*):\s*(.+)$/);
      if (kv) {
        const [, key, val] = kv;
        if (key === "name") name = val;
        else if (key === "from_tier") fromTier = val;
        else if (key === "to_tier") toTier = val;
        else attrs[key] = val;
      }
      continue;
    }

    // List items under requires: or grants_on_complete:
    const item = raw.replace(/^-\s+/, "").trim();
    if (item) {
      if (section === "requires") requires.push(item);
      else grants.push(item);
    }
  }

  return {
    type: "act",
    attrs,
    name,
    fromTier,
    toTier,
    requires,
    grantsOnComplete: grants,
    position: posRange(startLine),
  };
}

function parsePhase(
  modifier: string | undefined,
  body: Token[],
  startLine: number,
): PhaseNode {
  const attrs = parseAttrs(modifier);
  const keep: string[] = [];
  const drop: string[] = [];
  const pack: PhasePackEntry[] = [];
  const expand: PhaseExpandEntry[] = [];

  let section: "root" | "keep" | "drop" | "pack" | "expand" = "root";

  for (const t of body) {
    if (t.type === "blank") continue;
    const raw = t.value.trim();

    if (raw === "keep:") { section = "keep"; continue; }
    if (raw === "drop:") { section = "drop"; continue; }
    if (raw === "pack:") { section = "pack"; continue; }
    if (raw === "expand:") { section = "expand"; continue; }

    const item = raw.replace(/^-\s+/, "").trim();
    if (!item) continue;

    switch (section) {
      case "keep":
        keep.push(item);
        break;
      case "drop":
        drop.push(item);
        break;
      case "pack": {
        const packMatch = item.match(/^(.+?)\s*→\s*summary:\s*"(.+)"$/);
        if (packMatch) pack.push({ ref: packMatch[1], summary: packMatch[2] });
        break;
      }
      case "expand": {
        const expandMatch = item.match(/^(.+?)\s*\|\s*load:\s*(.+)$/);
        if (expandMatch) expand.push({ label: expandMatch[1].trim(), load: expandMatch[2].trim() });
        break;
      }
    }
  }

  return {
    type: "phase",
    attrs,
    keep,
    drop,
    pack,
    expand,
    position: posRange(startLine),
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

function posRange(startLine: number) {
  return { start: { line: startLine, column: 1 }, end: { line: startLine, column: 1 } };
}

/** Parse key="value" pairs from directive modifier string. */
function parseAttrs(modifier?: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (!modifier) return attrs;
  const re = /(\w+)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(modifier)) !== null) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}
