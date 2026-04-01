// Types
export type {
  Position,
  Token,
  TokenType,
  ScrollDocument,
  ScrollConfig,
  StageNode,
  ContentNode,
  HeadingNode,
  ParagraphNode,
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
  CustomNode,
  ListNode,
  InlineNode,
  TextInline,
  StrongInline,
  EmphasisInline,
  LinkInline,
  InputExpression,
  VarExpression,
  BlockParserPlugin,
} from "./types";

// Tokenizer
export { tokenize, registerNestedBlock } from "./tokenizer";

// Parser
export { parse, createParser, registerBlockParser } from "./parser";

// Inline parser
export { parseInline } from "./inline";

// Compiler
export { compile, findNode, findNodes, hasInput, getInputNames } from "./compiler";
export type { CompiledScroll } from "./compiler";

// Resolution API
export {
  resolveMemoSlot,
  resolveMemoSlotRaw,
  clearMemoSlot,
  queryMemo,
  closeFreeBlock,
  findAllMemos,
  findAllFreeBlocks,
  findOpenFreeBlocks,
} from "./resolve";
