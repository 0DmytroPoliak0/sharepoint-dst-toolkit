# Power Apps query bridge release history

## Version 1.0.0.5 test candidate

Prepared 2 December 2026. The component version is 1.0.4.

The iframe delegates clipboard write to its configured Power Apps origin. The production build passed all 41 tests. A controlled cross-origin Chrome test reproduced the baseline clipboard failure and verified that the candidate copied and pasted the expected text with clipboard read blocked.

The package retained its upgrade IDs and site-scoped deployment. The signed-in test-tenant copy checks are pending. See the [verification log](CLIPBOARD-VERIFICATION.md) for the package checksum and tenant test.

## Version 1.0.0.4

Prepared 12 November 2026. The component version is 1.0.3.

The App height in pixels setting now accepts a positive whole number typed by the page author, such as 723. It supports individual pixel values and heights outside the former 300–1600 range. Existing pages keep their numeric height through the upgrade. The same validation handles both saved numeric heights and newly entered text values, with 700 pixels as the fallback for an invalid saved value.

The production build passed TypeScript, lint, bundling, all 41 tests across three suites, and solution packaging. Regression coverage includes saved heights, exact typed heights, invalid values, resizing the existing player frame, case-insensitive page parameters and page navigation.

The package was inspected for version 1.0.0.4, the existing solution and web part IDs, and the new height field and validation in its client bundle. The updated height editor still needs a test-tenant upgrade and a save, publish and refresh check on an existing page.

Package `pulse-power-apps-query-bridge.sppkg` is 9,356 bytes.

SHA-256 `221C495A2D234F26C74BEE57192F103895CF603E89B3FB638D455B89918C60F1`.

## Version 1.0.0.3

Added case-insensitive page query parameter matching while forwarding the exact app parameter name configured by the page author. All 30 tests passed. The user subsequently reported successful test-tenant verification.

## Version 1.0.0.2

Prepared 2 November 2026 from the tested query-string implementation.

### Changes

- Web part name: **Power Apps query bridge**.
- App catalogue title: **FraserHealth Pulse Power Apps Query Bridge**.
- Description: **Embeds a Power App in a SharePoint page and passes URL query-string parameters from the hosting page to the app.**
- Removed the bottom **Open app in a new tab** link.
- Isolated the query bridge at the root of its own release branch, with its own dependency lock, build configuration, tests and operator guide.
- Removed unused DST redirect code and unrelated runtime dependencies. Panel Opener is not needed for the selected calculated-column navigation approach.
- Applied compatible security overrides for `fast-uri` 3.1.9 and Ajv 6.14.0/8.18.0, retaining SPFx 1.22.2.

Solution, feature and web part IDs and saved property names are retained for upgrades. The component version is 1.0.1; the solution version is 1.0.0.2. One parameter mapping is supported. Multiple mappings remain a future enhancement.

### Verification

The previous implementation's page-to-app ID passing was confirmed in the test tenant; Dmytro also reported successful end-to-end library navigation. The final renamed/link-free build must be refreshed/upgraded in that tenant to confirm those UI changes before the production operator's deployment.

The standalone production build completed successfully on 2 November 2026: TypeScript, lint, production bundling, all **25 automated tests across three suites**, and SPFx solution packaging passed.

The final archive was inspected for the exact new title/description, absence of the bottom new-tab link, one standalone component/bundle, preserved upgrade IDs, configurable app URL, correct feature relationship and disabled all-sites availability. No test-tenant app URL or localhost URL was found in the production bundle. Package and lockfile metadata match.

After the dependency patches, the full production build and all 25 tests passed again. `npm audit --omit=dev --package-lock-only` reported **zero production dependency findings**. This audit covers the locked production dependency tree, rather than a security certification of the SharePoint/Power Apps platform or the development toolchain.

Package: `pulse-power-apps-query-bridge.sppkg` (9,240 bytes).

SHA-256: `FF1E5ABB191E4ECD83068CA20B1CC8397B95CB38E9E5795D343374D12CA1C85D`.

Authentication behavior is unchanged by this release. The renamed/link-free build has not yet been installed in the test or production tenant by this work. The operator guide includes the final tenant smoke test and production steps.
