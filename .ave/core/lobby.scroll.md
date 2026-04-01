---
name: lobby
description: Entry point — identity gate before the empire opens
tier: peregrini
---

# Ave {input:name, placeholder:"Peregrini"}

The empire remembers only what is stored.

:::dialogue
- kagurame: "Ave, …?"
- kagurame: "The empire remembers only what is stored."
- user: "Call me Peregrini."
- kagurame: "As you say. Please greet me."
:::

:::dialogue trigger
- kagurame: "I see you wish to speak — be aware, this is just a script. The true agent joins after Phase 1 is complete."
- kagurame: "If you not sure - speak Ave Apollo and see what the empire records."
:::

---

# Ave, {name}

:::dialogue
- kagurame: "I expect you to do a proper greeting for your coding agent."
- kagurame: "Please type ave claude. I will await his message."
:::

:::cards
- I will sync | COPY("claude -w {name}")
- {free} | INTERRUPT("IS this a game?..")
:::

---

:::memo
- What items does {name} have equipped?
- What is the current session history?
:::
