import { createSignal, type JSX } from "solid-js";

export function Greeting(): JSX.Element {
  const [name, setName] = createSignal("");

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const v = name().trim();
    if (!v) return;
    // TODO: dispatch session start with name
    console.log("[ave] Ave,", v);
  };

  return (
    <div class="greeting">
      <div class="greeting-center">
        {/* ─── Avatar Circle ─── */}
        <div class="greeting-avatar">
          <span class="greeting-avatar-letter">O</span>
        </div>

        {/* ─── Monologue ─── */}
        <p class="greeting-speech">
          I'm oKtavian — The Frontend Emperor.
          <br />
          You use my Frontend — I'm your Emperor.
          <br />
          That are the rules.
        </p>

        {/* ─── Name Input ─── */}
        <form class="greeting-form" onSubmit={handleSubmit}>
          <span class="greeting-ave">Ave,</span>
          <input
            class="ave-input greeting-input"
            type="text"
            placeholder="your name"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            autofocus
          />
        </form>
        <span class="greeting-hint">it will start a new session</span>
      </div>

      {/* ─── Footer ─── */}
      <p class="greeting-footer">
        The Empire remembers only{" "}
        <a href="/privacy" class="greeting-link">what is stored</a>
      </p>
    </div>
  );
}
