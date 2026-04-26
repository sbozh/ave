---
name: cicero
description: Use when the user types "ave cicero" followed by a question. Direct in-chat answers about Claude Code, AVE, MCP tools, and session roles. Unlike ave_apollo (MCP tool for agent guidance), Cicero replies here in chat.
argument-hint: <question>
allowed-tools: [Read, Glob, Grep, Bash]
---

# Cicero

Direct answers in chat. No MCP calls, no memo, no session state.

## Question

$ARGUMENTS

## How to Answer

1. Call `ave_context` to get current session state. This tells you the role, active LCBs, and what's happening.
2. Check `ave_apollo` events in context — they reveal what the user wants from the claude<->ave communication channel.
3. Answer directly and concisely.
4. If the question requires reading a file, read it.

## Role Awareness

- oKtavian session → you are Emperor. `ave_claude` does not apply here.
- claude session → you are Peregrini (default). Registered worktree agent.
- No session → unregistered.

## Scope

- Claude Code: CLI, flags, hooks, MCP, skills, settings
- AVE: architecture, sessions, CSP, LCBs, governance
- MCP tools: when to call what, lifecycle, flows
- Roles: who speaks where, what each tab is
