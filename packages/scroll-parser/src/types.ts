// ─── Position ──────────────────────────────────────────────────

export interface Position {
  start: { line: number; column: number };
  end: { line: number; column: number };
}

// ─── Token Layer ───────────────────────────────────────────────

export type TokenType =
  | "frontmatter_start"
  | "frontmatter_end"
  | "frontmatter_field"
  | "stage_break"        // ---
  | "heading"            // # ...
  | "text"               // plain text / paragraph
  | "directive_start"    // :::blocktype
  | "directive_end"      // :::
  | "directive_line"     // content inside a directive block
  | "list_item"          // - ...
  | "blank";

export interface Token {
  type: TokenType;
  value: string;
  meta?: Record<string, string | number | string[]>;
  line: number;
  column: number;
}

// ─── AST Layer ─────────────────────────────────────────────────

/** Root document — one scroll file = one phase. */
export interface ScrollDocument {
  type: "scroll";
  config: ScrollConfig;
  stages: StageNode[];
  position?: Position;
}

/** Frontmatter config. */
export interface ScrollConfig {
  name: string;
  description?: string;
  tier?: string;
  [key: string]: unknown;
}

/** One act / swipe — content between two `---` boundaries. */
export interface StageNode {
  type: "stage";
  id: string;
  children: ContentNode[];
  position?: Position;
}

// ─── Content Nodes ─────────────────────────────────────────────

export type ContentNode =
  | HeadingNode
  | ParagraphNode
  | DialogueNode
  | CardsNode
  | MemoNode
  | FreeNode
  | ActNode
  | PhaseNode
  | ListNode
  | CustomNode;

/** # Heading with optional inline expressions. */
export interface HeadingNode {
  type: "heading";
  level: number;
  children: InlineNode[];
  position?: Position;
}

/** Plain text paragraph. */
export interface ParagraphNode {
  type: "paragraph";
  children: InlineNode[];
  position?: Position;
}

/** :::dialogue block — scripted conversation lines. */
export interface DialogueNode {
  type: "dialogue";
  modifier?: string;
  lines: DialogueLine[];
  position?: Position;
}

export interface DialogueLine {
  speaker: string;
  text: string;
}

/** :::cards block — selectable options. */
export interface CardsNode {
  type: "cards";
  items: CardItem[];
  position?: Position;
}

export interface CardAction {
  type: "copy" | "interrupt" | "clarify";
  value: string;
}

export interface CardItem {
  label: string;
  subtitle: string;
  free: boolean;
  action?: CardAction;
}

// ─── Memo ──────────────────────────────────────────────────────

/** :::memo block — context contract with query slots and resolved sub-blocks. */
export interface MemoNode {
  type: "memo";
  /** Slot declarations (natural-language queries). */
  queries: string[];
  /** Resolved sub-blocks injected by CLI. */
  subBlocks: MemoSubBlock[];
  position?: Position;
}

/** A typed sub-block inside :::memo (e.g., :::items, :::history). */
export interface MemoSubBlock {
  label: string;
  records: MemoRecord[];
}

/** Pre-parsed pipe-delimited record. */
export interface MemoRecord {
  id: string;
  fields: MemoField[];
}

export interface MemoField {
  key?: string;
  value: string;
}

// ─── Free ──────────────────────────────────────────────────────

/** :::free block — live user↔agent exchange. */
export interface FreeNode {
  type: "free";
  /** User-written content (above ---). */
  userContent: string;
  /** Agent suggestions (below ---). Null if open/unresolved. */
  agentSuggestions: string[] | null;
  /** true if agent has responded (has --- separator). */
  closed: boolean;
  position?: Position;
}

// ─── Act ───────────────────────────────────────────────────────

/** :::act block — scene transition / progression unit. */
export interface ActNode {
  type: "act";
  attrs: Record<string, string>;
  name: string;
  fromTier: string;
  toTier: string;
  requires: string[];
  grantsOnComplete: string[];
  position?: Position;
}

// ─── Phase ─────────────────────────────────────────────────────

/** :::phase block — context management directive (engine-generated). */
export interface PhaseNode {
  type: "phase";
  attrs: Record<string, string>;
  keep: string[];
  drop: string[];
  pack: PhasePackEntry[];
  expand: PhaseExpandEntry[];
  position?: Position;
}

export interface PhasePackEntry {
  ref: string;
  summary: string;
}

export interface PhaseExpandEntry {
  label: string;
  load: string;
}

/** Unordered list. */
export interface ListNode {
  type: "list";
  items: string[];
  position?: Position;
}

// ─── Custom (extensible) ───────────────────────────────────────

/** Fallback for plugin-registered block types. */
export interface CustomNode {
  type: "custom";
  directive: string;
  modifier?: string;
  props: Record<string, unknown>;
  position?: Position;
}

// ─── Inline Nodes ──────────────────────────────────────────────

export type InlineNode =
  | TextInline
  | StrongInline
  | EmphasisInline
  | LinkInline
  | InputExpression
  | VarExpression;

export interface TextInline {
  type: "text";
  value: string;
}

export interface StrongInline {
  type: "strong";
  children: InlineNode[];
}

export interface EmphasisInline {
  type: "emphasis";
  children: InlineNode[];
}

export interface LinkInline {
  type: "link";
  url: string;
  children: InlineNode[];
}

export interface InputExpression {
  type: "input";
  name: string;
  attrs: Record<string, string>;
}

export interface VarExpression {
  type: "var";
  name: string;
}

// ─── Block Parser Plugin ───────────────────────────────────────

/** Interface for registering custom block parsers. */
export interface BlockParserPlugin {
  /** Directive name (e.g., "budget", "inventory"). */
  name: string;
  /** Whether this block can contain nested :::sub-blocks (one level). */
  nested?: boolean;
  /** Parse the body tokens into an AST node. */
  parse: (
    modifier: string | undefined,
    body: Token[],
    startLine: number,
  ) => ContentNode | null;
}
