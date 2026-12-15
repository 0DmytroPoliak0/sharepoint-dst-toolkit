# DST catalogue browse — 1.0.0.7 test deployment candidate

Prepared 17 November 2026. Solution version **1.0.0.7**, component version **0.0.8**.

## What this release changes

The existing Browse app now includes a PnP extensibility library. Browse Buttons put the selected filter/sort in the page URL; the library's **DST catalogue browse** data source turns it into a scoped SharePoint search. The existing PnP Search Results web part renders the results. Titles open `SitePages/DST.aspx?dstid=<FHDSTID>`, where the existing Power Apps Query Bridge loads the app.

Only `sl-pulse-dst-catalogue.sppkg` is updated. **No PnP, Query Bridge, Power App or Panel Opener package update is required.** The legacy experimental Browse Results component remains packaged for compatibility; use PnP on the selected Browse page.

## Readiness

This is ready to install for acceptance testing, not a claim that every browse mode has passed in the deployed package.

| Area | Evidence / remaining work |
| --- | --- |
| All catalogue results | The user's HealthBC response returned 875 matches and 50 rows. |
| Type → table → DST page → Power App | Confirmed by the user in local preview, including 13 visible Provincial DST results. |
| First-letter property | User created queryable/retrievable Text `FHDSTFirstLetter`, mapped to `ows_FHDSTFirstLetter`, and requested a library reindex on 17 November. Index completion and A–Z/# results remain to be checked. Confirm the source's first-letter setting is filled. |
| Alphabetical ordering | A suitable **sortable title** property is still needed in the page settings. Without it the source reports the missing alphabetical ordering and uses stable DocId order. Creating FirstLetter does not configure alphabetical sorting. |
| Released / revised dates | Suitable **sortable, retrievable Date/Time** properties and the corresponding source settings remain to be confirmed/configured. The screenshots of auto-generated Text date properties do not establish sorting support. |
| Program, paging, Back/Forward, reader access | Code paths have local coverage; acceptance in the deployed page remains unreported. |
| Operation without localhost | Must be tested after updating the app/site installation, with the local server stopped and clean page URLs. |

Property mappings and page settings can be completed without another code build. If acceptance uncovers a code defect, fix it and rebuild before requesting production deployment. No assistant tool has accessed or changed SharePoint.

## 1. Update the Browse app

The `.sppkg` includes client-side assets and sets `skipFeatureDeployment` to **false**.

1. Retain the currently deployed Browse package for rollback.
2. Upload the new `.sppkg` to the chosen tenant App Catalogue, replacing the existing Browse app. Select **Only enable this app**.
3. Upgrade the Browse app installation on the target site. For a test site without this app, install it there instead.
4. Confirm the App Catalogue and installed solution both show **1.0.0.7**.

Use the target tenant's existing authorized connection and deployment process. Do not copy App Catalogue item IDs or authentication client IDs between tenants.

Confirmed HealthBC development site: `https://example.sharepoint.com/sites/sample-66810588`. If testing in FHA's separate test tenant instead, use that site's own catalogue, taxonomy GUIDs, search-property names and app configuration. The package is not tied to a tenant URL.

## 2. Keep/configure the existing PnP instance

On the existing Browse page, retain the settings already used during preview; there is no need to recreate the web part or switch back to standard SharePoint Search.

- Extensibility library ID, enabled: **87fb79cb-87b2-4eef-80b2-b264a5f42868**.
- Data source: **DST catalogue browse**.
- Catalogue library URL: `catalogue` (or the correct library in the target site).
- Details page: blank for the same site's `SitePages/DST.aspx`, or its explicit page URL.
- 50 items per page, with pagination enabled.
- Layout: **Custom** → **Edit results template** → paste the entire included `dst-pnp-results.html`.

Starting HealthBC mappings:

| Source setting | Managed property |
| --- | --- |
| Display title | `Title` |
| Business ID | `FHDSTID` |
| First letter | `FHDSTFirstLetter` |
| Program/network/profession | `owstaxIdFHDSTImpacted` |
| Type | `owstaxIdFHDSTType` |
| Status | `owstaxIdFHDSTStatus` |
| Lead | `owstaxIdFHDSTLead` |
| Population | `FHDSTPopulationOWSCHCM` |
| Applicable sites | `owstaxIdFHDSTApplicableSites` |
| Title sort | Enter the agreed sortable title property; not yet confirmed. |
| Released date | Enter the agreed sortable/retrievable Date/Time property. |
| Revised date | Enter the agreed sortable/retrievable Date/Time property. |

Do not assume built-in `Title` can be used as the title sort property. Reuse suitable existing mappings. New custom SharePoint Online Text properties cannot simply be made sortable. Agree any additional sortable-property allocation before changing schema, and allow reindexing to finish before accepting those modes.

## 3. Remove preview dependencies

1. Restore the Browse Buttons destination to the normal target Browse page. For DSTdevFH: `/sites/DSTdevFH/SitePages/Browse.aspx`.
2. Remove `loadSPFX`, `debugManifestsFile` and `noredir` from test links.
3. Stop the local development server. Open the clean page in a fresh browser session and test from the actual buttons.
4. Keep the pages as drafts until acceptance is complete; publish for reader testing when ready.

The library registration remains in PnP. After app deployment its code loads from SharePoint, instead of localhost.

## 4. Acceptance before the production ticket

Use one saved configuration for the entire journey; do not swap queries between choices.

- All → page 2 → different rows, 50 per page.
- Type and Program selections → correct heading and matching records, including a multi-tagged item.
- A letter and #0–9 → matching first-letter groups after indexing completes.
- Alphabetical order across pages, once the title-sort mapping is configured.
- Released and Revised → newest first across the complete result set, each using its own date property.
- Result title → correct business ID on the details page → correct Power App record.
- Back/Forward, empty results and an ordinary reader's access.

Records without a valid `FHDSTID` deliberately render as plain text. In the pasted 50-row response, the two test records `Title-Update-Item-Test` and `HelloWorld` had no returned business ID.

## Build and local validation

Use Node 22.14 or the project's supported Node 22 range. From `packages/dst-catalogue`:

```powershell
npm.cmd exec -- heft test --production
node .\scripts\Test-DstPnpContract.cjs '..\..\..\pnp-modern-search-healthbc\search-parts'
npm.cmd exec -- heft package-solution --production
```

The release is built in an isolated directory so the user's preview watcher is not interrupted. The PnP contract check runs the actual local HealthBC PnP 4.23.3 library-discovery/lifecycle methods and its HTML extraction before Handlebars. It checks populated table rows, 13-result rendering, escaping, missing IDs and pagination values. This is local compatibility evidence, not a substitute for the deployed-page checks above.

Package output: `sharepoint/solution/sl-pulse-dst-catalogue.sppkg`. Production build, all **26 tests**, the local PnP compatibility check and packaging passed. See [build verification](BUILD-VERIFICATION-1.0.0.7.md) and the delivered `PACKAGE-VERIFICATION.json` for the artifact hash and packaged components.

## Rollback

Retain the previous App Catalogue package and page settings. If rollback is needed, restore the previous Browse package and use the previous PnP source/layout configuration (standard SharePoint Search and the scoped base query below). Disable the custom library registration for that rolled-back PnP instance. Existing page/filter changes are not undone merely by removing debug parameters.

```text
Path:"https://example.sharepoint.com/sites/sample-66810588/catalogue" ContentType="FH DST Catalogue"
```

References: [PnP extensibility deployment](https://microsoft-search.github.io/pnp-modern-search/extensibility/#build-and-deploy), [SharePoint search schema](https://learn.microsoft.com/en-us/sharepoint/manage-search-schema).
