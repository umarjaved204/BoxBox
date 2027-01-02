# When a fitted value replaces a hand-picked one

Written before the fit was run on any real race. It does not change afterwards.

**The fit** uses 2023 and 2024. 2025 is only used for the test in step 3.

A value is replaced only if it passes all three steps:

1. **Small uncertainty.** The 95% range comes from fitting 2,000 random sets of whole races. "±" always means half the width of that range: a range from 0.040 to 0.060 is ±0.010. It can be at most:
   - ±0.010 s per lap for wear
   - ±0.15 s for the medium and hard offsets
2. **Order.** In at least 95% of those sets, soft, medium and hard keep their order: softer is faster when new, and wears faster. This is checked on the mix that would go in the game, fitted and hand-picked values together. If the order of the offsets fails, no offset changes. If the order of the wear values fails, no wear value changes.
3. **Better on 2025.** That mix must predict the 2025 laps with a smaller error than today's values, and than a model with no wear. It must win both in at least 95% of 2,000 random sets of 2025 races. If it does not, nothing changes.

All three steps are run with fuel at 0.030, 0.025 and 0.035 s per kg. A value is replaced only if it passes with all three. The value used is the one fitted at 0.030.

**The final mix.** If only some values pass, the rest stay hand-picked. That final mix must itself pass steps 2 and 3 with all three fuel values, including beating today's set on 2025. If it does not, nothing changes.

## Why these limits

They are half the smallest gap between two compounds today: 0.020 s per lap between medium and hard wear, and 0.3 s between medium and hard offsets. With a wider range, neighbouring compounds could swap places.

## What the fit never changes

- **Cliffs.** Teams stop before the cliff, and the long stints that exist come from tyres that were doing well. So the fit only uses laps up to today's cliffs (14, 23 and 34 laps). Laps past them are reported, not fitted.
- **Rain tyres**, because only dry races are used.
- **Fuel in the game**, because it is the same for every car.
