# Split package verification — 29 October 2026

| Package | Solution version | SHA-256 |
| --- | --- | --- |
| Power Apps Query String | 1.0.0.1 | `C086320816EBA259638687F7A0D8180FF353C579FD18C3DB68248AB3D4A8705D` |
| DST Catalogue Page Opener | 1.0.0.0 | `F1F14E22EA20DCBCE6276CA47ED164CF2A557CEEF5E50161BE298817AE6DA0F1` |

The split changes deployment/source layout and solution metadata. It retains the exact runtime code and production JS bundles from the implementation that passed 31 automated tests. Source contents were compared against that tested build's inline source maps, including the relocated extension and its URL helpers. A new full compilation was not run for this packaging-only change.

The installed SPFx solution packager validated and generated both archives separately. Each archive was inspected for:

- Correct distinct solution ID/version and site feature association.
- Exactly one component manifest of the expected type and exactly one production JS bundle.
- Packaged JS identical to its tested release bundle.
- All-sites deployment disabled and no compiled test app/localhost URL.
- Matching package.json/package-lock metadata for each standalone project.

The setup/rollback script test passed in the relocated Page Opener package: dry run, binding, preserving/restoring view fields, rejecting another extension without explicit replacement, and wrong-site rejection.

## Test-tenant results

On 29 October 2026, Dmytro installed the two separate packages on the DST test site, configured the page web part and library redirect, and reported that the end-to-end flow worked in his testing. The supplied page screenshot shows `dstID=3` in the SharePoint URL and `DSTID received: 3` in the custom web part. The final library-to-page result is user-reported; a separate screenshot or command trace of that navigation was not supplied.

This confirms the tested ID-handoff flow with the echo app: library item → details page with FHDSTID in the query string → custom web part → Power App parameter. The latest report does not separately document every edge case from the runbook or a business ID different from the built-in item ID.

The screenshots also showed a Power Apps sign-in prompt. Jen's assessment of that experience and validation against the real Power App's record lookup/display remain follow-ups; the echo app does not test the business-record lookup. Production acceptance has not been declared.

Follow [the current test runbook](DST-Page-Test.md) for repeat testing. The earlier combined 1.0.0.0 prototype and its hash are superseded.
