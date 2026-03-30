---
name: citizenship-quest
description: Peregrini asks about advancing to Civis tier — demonstrates all block types
tier: peregrini
---

# Ave, {name}

Welcome back. The empire has noted your presence.

:::dialogue
- kagurame: "You stand at the gates, Peregrini."
- kagurame: "What would you ask of the empire?"
:::

:::cards
- ave Apollo | Ask the guide about citizenship.
- ave claude | Load governance. Begin session.
- {free} | speak freely...
:::

:::act id="1" phase="1" trigger="cards[0]"
name: citizenship_request
from_tier: peregrini
to_tier: peregrini
requires:
  - provincial_pass equipped
  - forum_service: 0/1 completed
grants_on_complete:
  - tier: civis
  - item: toga_civis
:::

---

:::free
How do I gain citizenship? I have completed the greeting.
---
AGENT-SUGGESTIONS:
- Complete one Act of service in the forum tier.
- Equip a provincial_pass before requesting senate_access.
- Speak `ave oKtavian` to address the Emperor directly.
:::

---

:::memo
- What items does {name} have equipped?
- What is the current session history?

:::items
- iron_sword | equipped | slot: right_hand
- legion_cloak | equipped | slot: body
- provincial_pass | inventory | slot: none
:::

:::history
- [t=0] lobby entered | name: Peregrini
- [t=1] ave Apollo invoked
- [t=2] free: "how do I gain tier?"
- [t=3] citizenship_request act created
:::
:::
