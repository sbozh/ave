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
  | "directive_start"    // :::dialogue, :::cards, :::memo, etc.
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

/** Root document — one scroll file. */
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
  /** Auto-generated: stage-0, stage-1, etc. Override via frontmatter. */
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
  | ListNode;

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
  /** Optional modifier: "trigger" for trigger scripts. */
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

export interface CardItem {
  label: string;
  subtitle: string;
  /** true if label is {free} — free text input. */
  free: boolean;
}

/** :::memo block — query hints for context injection. */
export interface MemoNode {
  type: "memo";
  queries: string[];
  position?: Position;
}

/** Unordered list. */
export interface ListNode {
  type: "list";
  items: string[];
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

/** Plain text segment. */
export interface TextInline {
  type: "text";
  value: string;
}

/** **bold** */
export interface StrongInline {
  type: "strong";
  children: InlineNode[];
}

/** *italic* */
export interface EmphasisInline {
  type: "emphasis";
  children: InlineNode[];
}

/** [text](url) */
export interface LinkInline {
  type: "link";
  url: string;
  children: InlineNode[];
}

/**
 * {input:name, placeholder:"Peregrini"}
 * Renders an interactive input in the UI.
 */
export interface InputExpression {
  type: "input";
  name: string;
  attrs: Record<string, string>;
}

/**
 * {name} — variable interpolation from stage data.
 */
export interface VarExpression {
  type: "var";
  name: string;
}
