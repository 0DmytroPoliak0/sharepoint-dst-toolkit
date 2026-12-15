# Query Bridge clipboard investigation

Started 2 December 2026. Status: verified locally, awaiting signed-in test-tenant acceptance.

## Findings

- The DST canvas app reports a failed Copy link operation when embedded on the SharePoint details page.
- The release branch creates the player iframe in `src/shared/AppFrame.ts`. It enables fullscreen and currently omits clipboard Permissions Policy delegation.
- The clipboard symptom is consistent with a cross-origin policy denial. Microsoft also documents that Power Fx `Copy()` depends on the host and is unsupported in embedded scenarios such as SharePoint. A browser test can establish what the bridge permits. The signed-in canvas player must be tested separately.
- The starting checkout has local 1.0.0.3 case-insensitive page-parameter matching and 1.0.0.4 exact-height editing. The locally cached GitHub release tip is 1.0.0.2 at `7872bd1`. Preserve the newer behavior in the validation baseline and verify the upstream tip before publishing.
- Relevant references: [Power Fx Copy](https://learn.microsoft.com/en-us/power-platform/power-fx/reference/function-copy), [Permissions Policy iframe allow](https://www.w3.org/TR/permissions-policy/#iframe-allow-attribute), [Canvas app embedding](https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/embed-apps-dev).

## Implementation and verification plan

1. Check the GitHub release branch and existing issue/PR history. Record the plan in GitHub when access is available. Record the starting checkout and preserve the existing 1.0.0.4 package.
2. Run the existing suite on the local 1.0.0.4 baseline. Add `clipboard-write 'src'` when the bridge creates the iframe, before setting its source. The supported play URLs already constrain the delegated origin to `https://apps.powerapps.com`. Copy only needs write access.
3. Verify creation, iframe reuse, ID changes and Back/Forward. Re-run the URL validation and exact-height regressions. In Chromium, use a controlled cross-origin frame to compare clipboard write and read policy before and after the change and exercise a user-initiated write.
4. Build and inspect an upgrade candidate. Check the solution, feature and component IDs, packaged client bundle, site-scoped deployment flag and SHA-256. Keep the previous package available for recovery.
5. Validate in a signed-in test tenant. Compare a direct run of the echo app with baseline and candidate embeddings using a test-only Copy button. Confirm actual pasted text for two IDs, then verify the real DST Copy link and catalogue navigation. Capture browser policy errors and Power Fx error messages if the candidate fails.
6. Log the results in GitHub and keep the test-tenant acceptance status visible. A review branch should target `release/power-apps-query-bridge` with the tested 1.0.0.4 baseline accounted for.

## Work log

| Step | Status |
| --- | --- |
| Source trace | Confirmed the missing iframe delegation and reviewed URL validation, frame lifecycle and saved height handling. |
| GitHub access | The connector could not open the private repository. The authenticated GitHub CLI confirmed `7872bd1` is the release tip and opened [issue #4](https://github.com/0DmytroPoliak0). |
| Baseline | Preserved the original 1.0.0.4 package. Node 22.14.0 and SPFx 1.22.2 built the local 1.0.0.4 source and passed all 41 tests. |
| Implementation | Added one origin-scoped iframe directive and extended the existing iframe tests. Candidate package version 1.0.0.5 and component version 1.0.4 build on the local 1.0.0.4 source. |
| Regression suite | Production TypeScript, lint, Webpack and solution packaging passed with all 41 tests. Coverage includes URL validation, case-insensitive page keys, exact saved heights, frame reuse, navigation and disposal. |
| Browser | Headless Edge exited at startup. The cross-origin comparison passed in Chrome 158.0.8127.88. A trusted click on the baseline failed with `NotAllowedError`. The candidate copied the exact fixture text, confirmed by pasting. Clipboard read stayed blocked in both cases and fullscreen stayed enabled. |
| Package inspection | Confirmed the solution, site feature and component IDs, web feature scope, disabled all-sites availability, identical manifest property defaults, a single production bundle and the scoped clipboard directive. |
| GitHub review | [Draft PR #5](https://github.com/0DmytroPoliak0) targets the bridge release branch. The isolated PR checkout built and passed all 25 tests on the GitHub release baseline. GitHub reported no workflow runs for the branch. |
| Tenant test | Computer Use did not approve access to the signed-in Edge window. The test app and tenant still require the checks below. |

### Test candidate and recovery

- Test package `pulse-power-apps-query-bridge-1.0.0.5-test-candidate.sppkg`, 9,378 bytes, SHA-256 `DB8D0B29495485419C8E011DEB4CD8E438F8E1EA1972E43F97145FA32142C7EE`.
- Preserved 1.0.0.4 package SHA-256 `221C495A2D234F26C74BEE57192F103895CF603E89B3FB638D455B89918C60F1`. Back up test-page properties before an upgrade. Use the recovery steps in the deployment guide if the test needs to be reverted.
- Retained the baseline build, candidate build, Chrome result and package inspection in the workspace's verification output directory.

The clipboard patch can be reviewed against GitHub's 1.0.0.2 release tip. Sync the separately pending 1.0.0.4 source before releasing a GitHub-built package so it retains the current query matching and exact-height editor. The local 1.0.0.5 candidate already includes both.

## Test tenant acceptance

1. Add a temporary button labelled **Copy test text** to the DSTID echo app in the test environment. Leave its existing label and `Param("DSTID")` mapping in place. Set the button's `OnSelect` to the following and publish the test app in the test environment.

   ```powerfx
   IfError(
       Copy("DSTID received: " & Coalesce(Param("DSTID"), "(missing)")),
       Notify("Copy failed: " & FirstError.Message, NotificationType.Error),
       Notify("Copied test text", NotificationType.Success)
   )
   ```

2. In a signed-in Edge reader session, open the echo app directly with `DSTID=3`, click the button, and paste into a scratch field. Expect `DSTID received: 3`. Repeat on the test details page with its existing bridge before upgrade. Record the app notification, pasted text and any browser permission error.
3. Upgrade the bridge on the designated test site, reload the published test page, and confirm the iframe has `allow="clipboard-write 'src'"`. Repeat the same check with `?dstid=3` and `?DSTID=6`. Confirm the displayed and pasted values match, including after Back/Forward. Check the saved height and verify invalid or missing IDs clear the previous app.
4. With a test copy of the real DST app configured, follow two catalogue links using known FH DST business IDs. Click **Copy link** and paste each link into a scratch field. Confirm each URL opens the intended record in the same reader session. Repeat for a Browse/Search result that uses the same details page.
5. If a click fails on the candidate, record the direct/embedded comparison, frame origin, any Permissions Policy errors or parent policy restriction, and the Power Fx error. Treat a success notification accompanied by incorrect pasted text as a failure. Record outcomes in GitHub issue #4 before approving production rollout. If policy permits the write and only the embedded canvas app still fails, use that evidence to evaluate an app-level fallback.
