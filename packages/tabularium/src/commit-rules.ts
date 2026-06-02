/**
 * Tabularium commit rules.
 *
 * `ave tabularium commit` (no message) returns these rules to the calling agent
 * instead of committing blindly. The agent reads the rules + the vault status,
 * composes a conforming message, then calls `ave tabularium commit -m "<msg>"`.
 *
 * Tabularium is a *knowledge* vault, not a code repo — so the rules favour
 * note-oriented, human-readable history over conventional-commit code types.
 */

/** Allowed commit subject prefixes for a knowledge vault. */
export const COMMIT_TYPES = [
  "note", // a new note / page
  "edit", // revise an existing note
  "link", // add/restructure links between notes
  "move", // rename or relocate notes/folders
  "prune", // delete or archive notes
  "meta", // tags, frontmatter, vault config (.obsidian, etc.)
] as const;

export type CommitType = (typeof COMMIT_TYPES)[number];

/** Max length of the commit subject line. */
export const SUBJECT_MAX = 72;

/**
 * Validate a proposed commit message against the rules.
 * Returns null when valid, or a human-readable reason when not.
 */
export function validateCommitMessage(message: string): string | null {
  const subject = message.split("\n", 1)[0]?.trim() ?? "";
  if (!subject) return "Commit message is empty.";
  if (subject.length > SUBJECT_MAX) {
    return `Subject is ${subject.length} chars — keep it under ${SUBJECT_MAX}.`;
  }
  const match = subject.match(/^([a-z]+):\s/);
  if (!match) {
    return `Subject must start with "<type>: ", e.g. "note: ...". Allowed types: ${COMMIT_TYPES.join(", ")}.`;
  }
  const type = match[1] as CommitType;
  if (!COMMIT_TYPES.includes(type)) {
    return `Unknown type "${type}". Allowed types: ${COMMIT_TYPES.join(", ")}.`;
  }
  return null;
}

/** The rules, rendered as agent-facing guidance text. */
export const COMMIT_RULES_TEXT = `# Tabularium commit rules

Tabularium is a knowledge vault, not a code repo. Commit history should read like
a changelog of *ideas*, not features.

## Subject line
- Format: \`<type>: <what changed, imperative>\`
- Max ${SUBJECT_MAX} chars.
- Types:
  - note   — added a new note / page
  - edit   — revised an existing note
  - link   — added or restructured links between notes
  - move   — renamed or relocated notes/folders
  - prune  — deleted or archived notes
  - meta   — tags, frontmatter, or vault config (.obsidian)

## Body (optional)
- Explain *why* the knowledge changed, not just what.
- Reference related notes by name.

## Examples
- note: capture Q3 pricing-model hypothesis
- edit: tighten the "ICP definition" note after sales call
- link: connect "churn drivers" to "onboarding gaps"
- prune: archive stale 2024 competitor matrix

## How to commit
1. Run \`ave tabularium commit\` (no -m) to see these rules + current status.
2. Compose a conforming subject (and optional body).
3. Run \`ave tabularium commit -m "note: ..."\` to stage all and commit in the vault.
`;
