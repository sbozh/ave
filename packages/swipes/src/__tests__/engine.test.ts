import { describe, test, expect } from "bun:test";
import {
  SwipeNext,
  SwipePrev,
  SwipeTo,
  Settle,
  EVENTS,
  StageGraphBuilder,
} from "../domain/index";
import { SwipeEngine } from "../application/index";
import type { SwipeScript, EngineEvent } from "../domain/index";

// ─── Helpers ───────────────────────────────────────────────────

const threeStageScript: SwipeScript = {
  name: "test-flow",
  stages: [
    { id: "greet", undoable: false },
    { id: "select", undoable: true },
    { id: "record", undoable: false },
  ],
};

// ─── Tests ─────────────────────────────────────────────────────

describe("SwipeEngine", () => {
  test("fromScript creates engine with correct initial state", () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    expect(engine.state.currentStage).toBe("greet");
    expect(engine.state.history).toEqual(["greet"]);
    expect(engine.state.maxReached).toBe("greet");
    expect(engine.stageIds).toEqual(["greet", "select", "record"]);
  });

  test("SwipeNext advances to next stage", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    const ok = await engine.dispatch(SwipeNext());
    expect(ok).toBe(true);
    expect(engine.state.currentStage).toBe("select");
    expect(engine.state.history).toEqual(["greet", "select"]);
    expect(engine.state.maxReached).toBe("select");
  });

  test("SwipePrev goes back", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    await engine.dispatch(SwipeNext());
    const ok = await engine.dispatch(SwipePrev());
    expect(ok).toBe(true);
    expect(engine.state.currentStage).toBe("greet");
  });

  test("SwipePrev rejected at root", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    const ok = await engine.dispatch(SwipePrev());
    expect(ok).toBe(false);
    expect(engine.state.currentStage).toBe("greet");
  });

  test("SwipeNext rejected at last stage", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    await engine.dispatch(SwipeNext());
    await engine.dispatch(SwipeNext());
    expect(engine.state.currentStage).toBe("record");
    const ok = await engine.dispatch(SwipeNext());
    expect(ok).toBe(false);
  });

  test("SwipeTo jumps to arbitrary stage", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    await engine.dispatch(SwipeTo("record"));
    expect(engine.state.currentStage).toBe("record");
    expect(engine.state.maxReached).toBe("record");
  });

  test("Settle marks stage as settled", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    expect(engine.state.settled).toBe(false);
    await engine.dispatch(Settle());
    expect(engine.state.settled).toBe(true);
  });

  test("settled resets on transition", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    await engine.dispatch(Settle());
    expect(engine.state.settled).toBe(true);
    await engine.dispatch(SwipeNext());
    expect(engine.state.settled).toBe(false);
  });

  test("undo reverses last undoable command", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    await engine.dispatch(SwipeNext()); // greet → select
    await engine.dispatch(SwipeNext()); // select → record

    // SwipeNext undo checks if the *previous* stage was undoable.
    // We came from "select" which is undoable.
    const undone = await engine.undo();
    expect(undone).toBe(true);
    expect(engine.state.currentStage).toBe("select");
  });

  test("canUndo reflects undo state", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    expect(engine.canUndo).toBe(false);
    await engine.dispatch(SwipeNext()); // to select (undoable)
    // SwipeNext captures previousStage=greet, but greet.undoable=false
    expect(engine.canUndo).toBe(false);

    await engine.dispatch(SwipeNext()); // to record, prev=select (undoable)
    expect(engine.canUndo).toBe(true);
  });

  test("stageData get/set works", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    // Use a command that sets stage data
    await engine.dispatch({
      id: "test:set-data",
      execute(ctx) {
        ctx.setStageData("greet", { name: "Kagurame" });
      },
    });
    expect(engine.state.stageData["greet"]).toEqual({ name: "Kagurame" });
  });

  test("events fire on transitions", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    const events: EngineEvent[] = [];
    engine.onAny((e) => events.push(e));

    engine.start();
    await engine.dispatch(SwipeNext());

    const types = events.map((e) => e.type);
    expect(types).toContain(EVENTS.STAGE_ENTERED);
    expect(types).toContain(EVENTS.STAGE_EXITED);
    expect(types).toContain(EVENTS.COMMAND_EXECUTED);
    expect(types).toContain(EVENTS.ENGINE_READY);
  });

  test("onStage fires only for matching stage", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    const entered: string[] = [];
    engine.onStage("select", "entered", () => entered.push("select"));
    engine.onStage("greet", "entered", () => entered.push("greet"));

    engine.start(); // fires greet entered
    await engine.dispatch(SwipeNext()); // fires select entered

    expect(entered).toEqual(["greet", "select"]);
  });

  test("maxReached only ratchets up", async () => {
    const engine = SwipeEngine.fromScript(threeStageScript);
    await engine.dispatch(SwipeNext()); // select
    await engine.dispatch(SwipeNext()); // record
    expect(engine.state.maxReached).toBe("record");

    await engine.dispatch(SwipePrev()); // back to select
    expect(engine.state.maxReached).toBe("record"); // still record
  });

  test("branches are evaluated", async () => {
    const script: SwipeScript = {
      name: "branching",
      stages: [
        {
          id: "start",
          branches: [
            { when: (ctx) => ctx.getStageData<string>("start") === "a", to: "a" },
            { when: (ctx) => ctx.getStageData<string>("start") === "b", to: "b" },
          ],
          next: "fallback",
        },
        { id: "a" },
        { id: "b" },
        { id: "fallback" },
      ],
    };
    const engine = SwipeEngine.fromScript(script);

    // Set data to trigger branch "b"
    await engine.dispatch({
      id: "test:set",
      execute(ctx) {
        ctx.setStageData("start", "b");
      },
    });

    await engine.dispatch(SwipeNext());
    expect(engine.state.currentStage).toBe("b");
  });
});

describe("StageGraphBuilder", () => {
  test("linear() creates a chain", () => {
    const graph = new StageGraphBuilder()
      .linear(["a", "b", "c"])
      .build();

    expect(graph.root).toBe("a");
    expect(graph.stages.get("a")?.transitions.next).toBe("b");
    expect(graph.stages.get("b")?.transitions.prev).toBe("a");
    expect(graph.stages.get("c")?.transitions.prev).toBe("b");
    expect(graph.stages.get("c")?.transitions.next).toBeUndefined();
  });

  test("rejects duplicate stage ids", () => {
    expect(() =>
      new StageGraphBuilder().stage({ id: "a", undoable: false, transitions: {} }).stage({ id: "a", undoable: false, transitions: {} }),
    ).toThrow('Duplicate stage id: "a"');
  });

  test("rejects unknown transition targets", () => {
    expect(() =>
      new StageGraphBuilder()
        .stage({ id: "a", undoable: false, transitions: { next: "ghost" } })
        .build(),
    ).toThrow('unknown next stage "ghost"');
  });

  test("rejects orphaned stages", () => {
    expect(() =>
      new StageGraphBuilder()
        .stage({ id: "a", undoable: false, transitions: {} })
        .stage({ id: "orphan", undoable: false, transitions: {} })
        .build(),
    ).toThrow("Unreachable stages");
  });
});
