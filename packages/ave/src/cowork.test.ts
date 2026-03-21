/**
 * AVE COWORK — Tests
 * bun test packages/ave/src/cowork.test.ts
 */

import { describe, test, expect } from "bun:test";
import { parseEntries, validateFile, detectMismatches, entryToFact } from "./speculator";
import { createMemo, storeFact, getActive, logConflict, getConflicts, assembleContext } from "@ave/memo";

// ---- SPECULATOR Parser ----

describe("SPECULATOR parser", () => {
  const validContent = `# Test
## 2026-03-12 — Stack Decision
**Scout:** oKtavian + Agrippa
**Finding:** Bun + SolidJS. No React.
**Decision:** Adopted as empire stack.
**Stored:** Pending memo init.

## 2026-03-12 — Repo Structure
**Scout:** oKtavian
**Finding:** Monorepo with packages/.
**Decision:** Fresh repo.
**Stored:** transient
`;

  test("parses entries correctly", () => {
    const entries = parseEntries(validContent);
    expect(entries.length).toBe(2);
    expect(entries[0].topic).toBe("Stack Decision");
    expect(entries[0].scout).toBe("oKtavian + Agrippa");
    expect(entries[0].finding).toContain("SolidJS");
    expect(entries[1].stored).toBe("transient");
  });

  test("validates valid file", () => {
    const result = validateFile("test.md", validContent);
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });

  test("catches missing fields", () => {
    const bad = `## 2026-03-12 — Broken Entry
**Scout:** someone
**Finding:** something
`;
    const result = validateFile("bad.md", bad);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.field === "Decision")).toBe(true);
    expect(result.errors.some(e => e.field === "Stored")).toBe(true);
  });

  test("catches non-monotonic dates", () => {
    const bad = `## 2026-03-15 — Later
**Scout:** a
**Finding:** b
**Decision:** c
**Stored:** d

## 2026-03-10 — Earlier
**Scout:** a
**Finding:** b
**Decision:** c
**Stored:** d
`;
    const result = validateFile("bad.md", bad);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.message.includes("before previous"))).toBe(true);
  });
});

// ---- Mismatch Detection ----

describe("mismatch detection", () => {
  test("detects React vs Solid.js contradiction", () => {
    const entries = parseEntries(`## 2026-03-12 — Stack Decision
**Scout:** oKtavian
**Finding:** SolidJS adopted. No React.
**Decision:** Empire stack is Solid.js.
**Stored:** memo
`);
    const external = { "CLAUDE.md": "React + Tailwind" };
    const mismatches = detectMismatches(entries, external);
    expect(mismatches.length).toBeGreaterThan(0);
    expect(mismatches[0].expected).toBe("Solid.js");
    expect(mismatches[0].found).toBe("React");
  });

  test("no mismatch when sources agree", () => {
    const entries = parseEntries(`## 2026-03-12 — Stack Decision
**Scout:** oKtavian
**Finding:** SolidJS adopted.
**Decision:** Solid.js is the stack.
**Stored:** memo
`);
    const external = { "docs.md": "Built with Solid.js and Tailwind" };
    const mismatches = detectMismatches(entries, external);
    expect(mismatches.length).toBe(0);
  });
});

// ---- Memo SQLite ----

describe("@ave/memo", () => {
  test("creates DB and stores/retriries facts", () => {
    const db = createMemo(":memory:");

    storeFact(db, {
      id: "S-001",
      date: "2026-03-12",
      topic: "Stack Decision",
      scout: "oKtavian",
      finding: "Bun + SolidJS",
      decision: "Adopted",
      stored: "memo",
      status: "ACTIVE",
      source_file: ".ave/gov/SPECULATOR.md",
    });

    storeFact(db, {
      id: "S-002",
      date: "2026-03-01",
      topic: "Old React Decision",
      scout: "oKtavian",
      finding: "React proposed",
      decision: "Adopted then superseded",
      stored: "transient",
      status: "TRANSIENT",
      source_file: ".ave/gov/DECISIONS.md",
    });

    const active = getActive(db);
    expect(active.length).toBe(1);
    expect(active[0].id).toBe("S-001");
  });

  test("logs and retrieves conflicts", () => {
    const db = createMemo(":memory:");

    storeFact(db, {
      id: "S-001",
      date: "2026-03-12",
      topic: "Stack",
      scout: "a",
      finding: "b",
      decision: "c",
      stored: "d",
      status: "ACTIVE",
      source_file: "test",
    });

    logConflict(db, {
      fact_id: "S-001",
      expected_value: "Solid.js",
      found_value: "React",
      found_in: "CLAUDE.md",
    });

    const conflicts = getConflicts(db, true);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].expected_value).toBe("Solid.js");
  });

  test("assembles context under token budget", () => {
    const db = createMemo(":memory:");

    for (let i = 0; i < 10; i++) {
      storeFact(db, {
        id: `S-${i.toString().padStart(3, "0")}`,
        date: "2026-03-12",
        topic: `Decision ${i}`,
        scout: "test",
        finding: "finding",
        decision: "decided",
        stored: "memo",
        status: "ACTIVE",
        source_file: "test",
      });
    }

    const ctx = assembleContext(db, "test session");
    expect(ctx.facts.length).toBe(10);
    expect(ctx.token_estimate).toBeLessThan(2000);
  });
});
