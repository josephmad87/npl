# NPL Zimbabwe 1.1.0

This folder is the complete Expo SDK 58 project for both platforms. It is self-contained and uses the existing package and signing identities. It does not need the website, an API server or new credentials.

## Verification

Use Node 24 with npm. Install with `npm ci` on a clean checkout. Run `npm test`, `node scripts/check-teams.cjs`, `npm run typecheck` and `npx expo lint --no-cache`. To check JavaScript assets without invoking cloud builds, use `npx expo export -p android -p ios`.

## Store builds

Use the mobile subdirectory of this checkout. Select only the requested platform and leave automatic submission off. Confirm each version code is still unused before requesting a build. Avoid duplicates by looking at build history first.

| Platform | Version | Expo profile | Output |
| --- | --- | --- | --- |
| Android | 1.1.0 (14) | android-closed | Signed app bundle |
| iOS | 1.1.0 (10) | archive-only | Signed store archive |

The table records source versions. The earlier Android build 14 and iOS build 9 use the mobile source at `1562d1e0`. The current source includes the iOS build 10 safe-area changes from `2fcd9719`. Keep the original build branches for release provenance. Never re-upload a used version number.

Keep the archive online and the live API paused. This release locks production to the public archive, even if the configuration advertises live mode. No new push credentials are needed. A future season requires a separate release and testing before live functions can be re-enabled.

## Release checks on real devices

- Fresh install and upgrade from 1.0.9. Check Skip tour, Replay tutorial and direct scorecard links. Existing installations with cached content should start with the regular feed.
- Follow the tour from the 17 October final to its second innings and My NPL. Check the seven-wicket victory against SOGO Rangers and Ashley Mufandauya’s 85.
- Check Android Home Back with buttons and gestures, Stay, Exit, tab history, gallery dismissal and preference persistence after relaunch. Keep native iOS swipe navigation.
- Review and cancel a feedback email. Try without a mail app and copy the support address. Test story, team, photo, match and YouTube shares.
- Test VoiceOver, TalkBack, 200% text, reduced motion, network loss and retry. Check that archive dates remain visible and every paused feature remains unavailable.
- Hold distribution for crashes, wrong results, broken navigation or unexpected access to paused services.
