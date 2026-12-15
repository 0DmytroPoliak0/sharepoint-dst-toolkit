# Power Apps query bridge

Embeds a Power App in a SharePoint page and passes URL query-string parameters from the hosting page to the app.

This branch contains only the standalone query bridge web part. The original DST solutions are available through the repository guide on main and the preserved feature branch.

## Build

Use Node.js >=22.14 and <23 (the existing SPFx 1.22.2 toolchain).

```powershell
npm ci
npm run build
```

Run these commands at the repository root on branch release/power-apps-query-bridge. The build runs TypeScript, lint, automated tests, production bundling and SharePoint packaging.

Compatible transitive security patches are pinned under `overrides` in package.json. Keep those overrides when regenerating the lockfile. The release's locked production dependency audit reported zero findings; see docs/RELEASE.md for the recorded scope and results.

Output: **sharepoint/solution/pulse-power-apps-query-bridge.sppkg**

| Item | Value |
| --- | --- |
| App catalogue title | FraserHealth Pulse Power Apps Query Bridge |
| Web part title | Power Apps query bridge |
| Solution version | 1.0.0.5 |
| Component version | 1.0.4 |
| Solution ID | 10fe7ebb-c053-4a11-8c58-881074dcfe5e |
| Site feature ID | dc40654e-a3f0-4694-8f47-b089b0a44889 |
| Web part ID | 426a7b97-bab1-420f-af9f-60cfc9965c00 |
| Deployment | Install on the selected site; all-sites deployment disabled |

The IDs and saved property names are unchanged from the tested query-string web part, allowing an upgrade of existing installations.

## Configure the page

Add **Power Apps query bridge** to a page and set:

| Setting | Purpose |
| --- | --- |
| Power App web link | Complete HTTPS apps.powerapps.com/play link, including its environment/tenant information |
| Page query parameter | Name to read from the SharePoint page URL; default dstID |
| Power App parameter | Name passed to the app; default DSTID |
| Require a positive whole-number ID | Optional validation for numeric IDs such as 3 or 303; turn off for text values |
| App frame title | Accessible name for the app frame |
| App height | Enter the height in pixels as a positive whole number, such as 723. The default is 700. |

Page links ending in `?dstID=303`, `?dstid=303` or `?DSTID=303` all work with the same setting. The app receives the exact parameter name configured in the web part, such as `Param("DSTID")` with the value `"303"`. This release supports **one** configured mapping.

The app link is configured on the page, not compiled into the package. No test/prod app URL or library lookup is built in. Jen's calculated-column links supply the page navigation; Panel Opener and its column-configuration scripts are not required.

## What this release changes

- Renames the web part to **Power Apps query bridge**, with Jen's supplied description.
- Removes the **Open app in a new tab** link below the embedded app.
- Provides standalone source/build configuration, without the other DST solutions.
- Accepts any capitalization of the page query parameter and uses the configured capitalization for the app parameter.
- Accepts individually entered pixel heights. Existing pages retain their saved height when upgraded.
- Allows the embedded Power Apps origin to write to the clipboard. See the [clipboard validation checklist](docs/CLIPBOARD-VERIFICATION.md).
- Keeps parameter encoding, numeric validation, missing/invalid-value handling and page navigation behavior.

The custom host uses a Power Apps iframe. Power Apps sharing, licensing, browser storage and authentication requirements still apply. This release does not change the sign-in mechanism.

## Source layout

- src/webparts/powerAppsQueryBridge: web part, manifest, settings and navigation tests.
- src/shared/AppFrame.ts: embedded-player rendering and lifecycle.
- src/shared/urls.ts: mapped-parameter URL generation and validation.
- config: SPFx build, test and solution packaging configuration.
- docs/DEPLOYMENT.md: operator instructions, upgrade and validation steps.
- docs/RELEASE.md: release notes and verification record.

Development: replace the example initialPage in config/serve.json with your SharePoint development page before running npm start. Local debug-server settings are not used by the production package.

Deploy using [the operator guide](docs/DEPLOYMENT.md). Main remains the repository map for the other solutions; do not merge this branch's intentional removal of those directories into main as a documentation update.

References: [Power Apps embedding](https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/embed-apps-dev), [Power Apps Param function](https://learn.microsoft.com/en-us/power-platform/power-fx/reference/function-param).
