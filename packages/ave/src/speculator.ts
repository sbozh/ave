/**
 * SPECULATOR — Format Validator & Parser
 *
 * Parses .ave/gov/*.md files that follow the SPECULATOR Entry Format:
 *
 *   ## [DATE] — [TOPIC]
 *   **Scout:** [who investigated]
 *   **Finding:** [what was found]
 *   **Decision:** [what was decided]
 *   **Stored:** [memo reference or "transient"]
 *
 * Any file that contains entries MUST follow this format.
 * SPECULATOR accepts ONLY this format. Non-conforming entries = FAILED.
 */

import type { Fact, FactStatus } from "@ave/memo";

// ---- Types ----

export interface RawEntry {
  date: string;
  topic: string;
  scout: string;
  finding: string;
  decision: string;
  stored: string;
  /** 1-based start line of the ## header in the source file */
  lineNumber: number;
  /** 1-based last line of this entry (inclusive) */
  lineNumberEnd: number;
}

export interface ValidationError {
  file: string;
  line: number;
  field: string;
  message: string;
}

export interface ValidationResult {
  file: string;
  valid: boolean;
  entries: RawEntry[];
  errors: ValidationError[];
}

// ---- Regex Patterns ----

const ENTRY_HEADER = /^## (\d{4}-\d{2}-\d{2}) — (.+)$/;
const SCOUT_LINE = /^\*\*Scout:\*\* (.+)$/;
const FINDING_LINE = /^\*\*Finding:\*\* (.+)$/;
const DECISION_LINE = /^\*\*Decision:\*\* (.+)$/;
const STORED_LINE = /^\*\*Stored:\*\* (.+)$/;

// ---- Parser ----

/**
 * Parse all SPECULATOR-format entries from markdown content.
 */
export function parseEntries(content: string): RawEntry[] {
  const lines = content.split("\n");
  const entries: RawEntry[] = [];
  let i = 0;

  while (i < lines.length) {
    const headerMatch = lines[i].match(ENTRY_HEADER);
    if (!headerMatch) {
      i++;
      continue;
    }

    const lineNumber = i + 1;
    const date = headerMatch[1];
    const topic = headerMatch[2];

    // Scan next lines for field markers (allow blank lines between)
    let scout = "";
    let finding = "";
    let decision = "";
    let stored = "";
    let j = i + 1;

    while (j < lines.length && j < i + 10) {
      const line = lines[j].trim();
      if (line.match(ENTRY_HEADER)) break; // next entry

      const sm = line.match(SCOUT_LINE);
      const fm = line.match(FINDING_LINE);
      const dm = line.match(DECISION_LINE);
      const stm = line.match(STORED_LINE);

      if (sm) scout = sm[1];
      if (fm) finding = fm[1];
      if (dm) decision = dm[1];
      if (stm) stored = stm[1];
      j++;
    }

    entries.push({ date, topic, scout, finding, decision, stored, lineNumber, lineNumberEnd: j });
    i = j;
  }

  return entries;
}

// ---- Validator ----

/**
 * Validate that a file's entries follow SPECULATOR format strictly.
 */
export function validateFile(filePath: string, content: string): ValidationResult {
  const entries = parseEntries(content);
  const errors: ValidationError[] = [];

  for (const entry of entries) {
    // V-001: All fields required
    if (!entry.scout) {
      errors.push({ file: filePath, line: entry.lineNumber, field: "Scout", message: "Missing **Scout:** field" });
    }
    if (!entry.finding) {
      errors.push({ file: filePath, line: entry.lineNumber, field: "Finding", message: "Missing **Finding:** field" });
    }
    if (!entry.decision) {
      errors.push({ file: filePath, line: entry.lineNumber, field: "Decision", message: "Missing **Decision:** field" });
    }
    if (!entry.stored) {
      errors.push({ file: filePath, line: entry.lineNumber, field: "Stored", message: "Missing **Stored:** field" });
    }

    // V-002: Date must be valid ISO
    const dateCheck = Date.parse(entry.date);
    if (isNaN(dateCheck)) {
      errors.push({ file: filePath, line: entry.lineNumber, field: "Date", message: `Invalid date: ${entry.date}` });
    }

    // V-003: Topic must be non-empty and concise (1-8 words)
    const wordCount = entry.topic.trim().split(/\s+/).length;
    if (wordCount < 1 || wordCount > 8) {
      errors.push({ file: filePath, line: entry.lineNumber, field: "Topic", message: `Topic "${entry.topic}" has ${wordCount} words. Expected 1-8.` });
    }
  }

  // V-004: Date monotonicity within file
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].date < entries[i - 1].date) {
      errors.push({
        file: filePath,
        line: entries[i].lineNumber,
        field: "Date",
        message: `Date ${entries[i].date} is before previous entry ${entries[i - 1].date}. Entries must be chronological.`,
      });
    }
  }

  return {
    file: filePath,
    valid: errors.length === 0,
    entries,
    errors,
  };
}

/**
 * Cross-validate: detect when an ACTIVE decision contradicts external text.
 * Returns mismatches suitable for logConflict().
 */
export function detectMismatches(
  entries: RawEntry[],
  externalSources: Record<string, string>
): Array<{ entryTopic: string; entryDate: string; expected: string; found: string; source: string }> {
  const mismatches: Array<{ entryTopic: string; entryDate: string; expected: string; found: string; source: string }> = [];

  // Known tech pairs (mutually exclusive within domain)
  const domains: Array<{ name: string; techs: string[][] }> = [
    { name: "frontend", techs: [["React", "ReactDOM", "react"], ["Solid.js", "SolidJS", "solid-js", "Solid"]] },
    { name: "runtime", techs: [["Bun", "bun"], ["Node.js", "node", "Node"]] },
    { name: "framework", techs: [["Next.js", "next"], ["Vite", "vite"]] },
  ];

  // Returns true if a tech term appears in text WITHOUT being negated ("No X", "not X", "no X").
  function endorsed(techGroup: string[], text: string): boolean {
    return techGroup.some(t => {
      const idx = text.indexOf(t);
      if (idx === -1) return false;
      const prefix = text.slice(Math.max(0, idx - 5), idx).toLowerCase();
      return !prefix.match(/\bno\b|\bnot\b/);
    });
  }

  for (const entry of entries) {
    for (const domain of domains) {
      // Decision is authoritative; finding is fallback.
      // This prevents "No React" in finding from endorsing React.
      let endorsedTech: string | null = null;
      let endorsedGroup: string[] = [];

      // Pass 1: decision field only
      for (const techGroup of domain.techs) {
        if (endorsed(techGroup, entry.decision)) {
          endorsedTech = techGroup[0];
          endorsedGroup = techGroup;
          break;
        }
      }
      // Pass 2: finding field with negation filter
      if (!endorsedTech) {
        for (const techGroup of domain.techs) {
          if (endorsed(techGroup, entry.finding)) {
            endorsedTech = techGroup[0];
            endorsedGroup = techGroup;
            break;
          }
        }
      }
      if (!endorsedTech) continue;

      // Check external sources for competing tech in same domain
      for (const [sourceName, sourceContent] of Object.entries(externalSources)) {
        for (const techGroup of domain.techs) {
          if (techGroup[0] === endorsedTech) continue; // same tech, skip
          if (techGroup.some(t => sourceContent.includes(t))) {
            mismatches.push({
              entryTopic: entry.topic,
              entryDate: entry.date,
              expected: endorsedTech,
              found: techGroup[0],
              source: sourceName,
            });
          }
        }
      }
    }
  }

  return mismatches;
}

/**
 * Convert a RawEntry to a Fact for storage in @ave/memo.
 * Generates a deterministic ID from date + topic.
 */
export function entryToFact(entry: RawEntry, sourceFile: string): Fact {
  // Generate ID: S-NNN from topic hash
  const slug = entry.topic
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 10)
    .toUpperCase();
  const hash = simpleHash(entry.date + entry.topic);
  const id = `S-${hash}`;

  // Determine status from stored field
  let status: FactStatus = "ACTIVE";
  if (entry.stored.toLowerCase() === "transient") status = "TRANSIENT";

  return {
    id,
    date: entry.date,
    topic: entry.topic,
    scout: entry.scout,
    finding: entry.finding,
    decision: entry.decision,
    stored: entry.stored,
    status,
    source_file: sourceFile,
    source_line: entry.lineNumber,
    source_line_end: entry.lineNumberEnd,
  };
}

function simpleHash(str: string): string {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36).slice(0, 3).padStart(3, "0");
}
