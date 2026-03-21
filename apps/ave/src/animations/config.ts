// Animation timing constants — single source of truth for both JS and CSS comments

export const TRANSITION = {
  greetingExitMs:    350,  // exit-up-fade duration
  screenSwapMs:      300,  // delay before currentSwipe flips (mid-exit)
  screenSettleMs:    420,  // total window before focus fires
  focusDeferMs:       50,  // defer after settle before card[0].focus()
  cardSelectMs:      280,  // delay between card selection and executed state
  fadeUpMs:          400,  // standard fade-up entrance
  fadeUpSubtitleMs:  150,  // subtitle entry delay on greeting screen
} as const;
