# Scout design specification

Primary full-screen concept: generated with the built-in imagegen tool. Prompt: an editorial research workspace, warm paper canvas, thin borders, orange asterisk and action controls, serif headline, a left navigation rail, an open research composer, three suggested prompts, and a three-step workflow.

- Canvas #faf9f6; sidebar #f2f1ec; surface white; ink #242424; secondary #797975; border #e2dfd8; accent #d7653e.
- Instrument Serif for logo, headline, and suggestion titles. DM Sans for body, navigation, controls, and all chrome. Self-hosted fonts via Fontsource.
- Desktop rail 248px. Main content maximum 980px with 48px gutters. Mobile rail becomes an accessible slide-out menu.
- Heading 48–56px, body 15px, metadata 12px, controls 13px. Buttons 9px radius, composer 18px, suggestion rows 12px. Restrained focus and hover states.
- Families: navigation links, history rows, composer (empty and follow-up), suggestion buttons, tool activity timeline, source rows, markdown answer, connection modal.
- Required functional extensions use the same tokens: source-linked result with Answer/Sources/Activity tabs, saved library, connection diagnostics and mobile navigation.
- No fabricated initial history: show an honest empty history until the first completed research run. Personal workspace uses a neutral S avatar rather than invented user identity.
- Icons: Lucide, outline, 1.5px stroke. Brand asterisk is code-native SVG, matching the concept.
- Motion: 180ms hover/focus, gentle enter transition, spinner only while work is actually in progress. Honor reduced motion.
- No raster imagery is needed by the app itself; the generated concept is a design reference, not a background asset.
