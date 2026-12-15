# Make a fix

Use this guide to find the code, check a change and identify what needs deployment. For page settings, start with [Browse setup](BROWSE-SETUP.md). The [repository README](../README.md) identifies current and historical packages.

## Choose the source

Browse fixes start from `main`, under `packages/dst-catalogue`, and return to `main` through a pull request. Query Bridge fixes start from and return to `release/power-apps-query-bridge`, where the package is at the repository root. Use a separate checkout for Query Bridge: its standalone branch intentionally has a different directory layout.

## Find the file

| Change | Source |
| --- | --- |
| Browse button labels, selectors or interaction | [DstCatalogue.tsx](../packages/dst-catalogue/src/webparts/dstCatalogue/components/DstCatalogue.tsx) |
| Browse button styles or theme | [DstCatalogue.module.scss](../packages/dst-catalogue/src/webparts/dstCatalogue/components/DstCatalogue.module.scss), [browseTheme.ts](../packages/dst-catalogue/src/shared/browseTheme.ts) |
| Browse web part properties | [DstCatalogueWebPart.ts](../packages/dst-catalogue/src/webparts/dstCatalogue/DstCatalogueWebPart.ts), [en-us.js](../packages/dst-catalogue/src/webparts/dstCatalogue/loc/en-us.js) |
| Browse URL parameters and selection parsing | [browse.ts](../packages/dst-catalogue/src/shared/browse.ts) |
| Taxonomy choices displayed by the buttons | [termStore.ts](../packages/dst-catalogue/src/shared/termStore.ts) |
| Library queries, content-type filtering, sorting, paging or cache | [libraryBrowse.ts](../packages/dst-catalogue/src/libraries/dstPnp/libraryBrowse.ts) |
| PnP source settings, lifecycle, count or result slots | [DstBrowseDataSource.ts](../packages/dst-catalogue/src/libraries/dstPnp/DstBrowseDataSource.ts) |
| PnP extension registration | [DstPnpLibrary.ts](../packages/dst-catalogue/src/libraries/dstPnp/DstPnpLibrary.ts) and its [manifest](../packages/dst-catalogue/src/libraries/dstPnp/DstPnpLibrary.manifest.json) |
| Detail links and shared metadata formatting | [browseSearch.ts](../packages/dst-catalogue/src/shared/browseSearch.ts); current row normalization also lives in `libraryBrowse.ts` |
| Table columns, wrapping, fonts or date display | [dst-pnp-results.html](../packages/dst-catalogue/templates/dst-pnp-results.html) |
| Query Bridge parameter names, URL encoding or ID validation | Release branch: [urls.ts](https://github.com/0DmytroPoliak0) |
| Query Bridge iframe rendering and lifecycle | Release branch: [AppFrame.ts](https://github.com/0DmytroPoliak0) |
| Query Bridge page properties or navigation events | Release branch: [PowerAppsQueryBridgeWebPart.ts](https://github.com/0DmytroPoliak0) |

`src/webparts/dstBrowseResults` is an older standalone results web part. `browseRequest.ts` contains the earlier search-backed request logic. Changes there do not fix the selected library-backed PnP source. `browseSearch.ts` still contains shared link/metadata helpers, so check its callers before removing code.

## Keep these behaviors

- One browse choice is active at a time. Choosing J replaces an earlier Type selection. Update the buttons and connector together if the URL contract changes.
- Library sorting happens before page boundaries are selected. Sorting rows in the HTML template would sort only the current page.
- Links use the positive whole-number **FHDSTID business ID**, never the SharePoint list item ID. Missing/invalid business IDs remain plain text.
- The connector emits `dstid` in detail links. Configure Query Bridge's page parameter to match it and its app parameter to match the Power App's `Param()` expression.
- PnP parses the template as HTML before Handlebars renders it. Keep the `{{#each}}` / `{{/each}}` row-loop markers inside their supplied HTML comments. Keep escaped `{{...}}` values for titles and metadata.
- Saved page properties survive upgrades. Review the `librarySettings()` migration when changing source defaults; retain solution/component IDs and existing property names for compatible upgrades.

## Build and check

For Browse, run from `packages/dst-catalogue` on a branch based on `main`. For Query Bridge, run from the root of its release-branch checkout:

```powershell
npm ci
npm run build
```

The build runs TypeScript, lint, automated tests, production bundling and packaging. For a test/build check without packaging, run `npm exec -- heft test --production`. Keep the package's lockfile and dependency overrides.

For a Browse data-source or template change, also run the offline PnP compatibility check from `packages/dst-catalogue`:

```powershell
node scripts/Test-DstPnpContract.cjs 'C:\path\to\healthbc-pnp\search-parts'
```

Supply the actual HealthBC PnP source checkout with its dependencies installed. This checks real PnP discovery, lifecycle and HTML extraction/rendering; it does not connect to SharePoint. It is not a request to modify, build or deploy PnP.

For documentation-only changes, check links, paths and commands against the source; no SPFx rebuild is needed.

## What to deploy

| Change | Apply it by |
| --- | --- |
| Browse TypeScript, React, CSS or extension manifest | Rebuild and upgrade **Browse Buttons** using `sl-pulse-dst-catalogue.sppkg` |
| PnP table HTML/CSS/date format only | Replace the saved custom HTML in the existing PnP Search Results instance; save and publish the page |
| Library field names, content type, term IDs or destination/app URLs | Change the relevant web part's page properties; save and publish |
| Query Bridge source | Rebuild and upgrade **Query Bridge** using `pulse-power-apps-query-bridge.sppkg` |
| README or documentation only | Merge the documentation change; no SharePoint deployment |

For a code release, increase the four-part solution version in `config/package-solution.json` and any explicit feature versions. Increase the component/package version in `package.json` and keep `package-lock.json` consistent; manifests using `"version": "*"` obtain that version. Preserve the existing solution, feature and component IDs.

Upload the rebuilt package to the appropriate App Catalogue, select **Replace it**, select **Only enable this app**, and confirm deployment. Install or upgrade the app on each intended site; an App Catalogue upload alone does not upgrade an existing site installation. Page-template and property changes are applied separately. Keep the previous package, template and page-property record for recovery. Use the deployment team's normal recovery process; do not assume a package downgrade will be accepted.

## Validate the changed behavior

Use the installed package and normal page URLs, with no local debug server. Check All, a Type, a Program, a letter/# choice, Released and Revised; confirm headings and matching rows. Use a small page size in test to check order and count across page boundaries, then restore the intended size, normally 50. Open two known business-ID links and confirm the corresponding app records. Check the published page with an ordinary reader and representative catalogue volume before rollout.

For a visual template change, check all eight columns at the intended page width, long titles/site lists, populated and blank dates, and a working result link.

## Common problems

| Symptom | Check first |
| --- | --- |
| “DST catalogue browse” is not offered in PnP | Site's Browse app upgrade, enabled startup library GUID, then save/exit and refresh the page. See [setup](BROWSE-SETUP.md). |
| Result count appears but rows are empty | Restore the current complete template, including the commented row-loop markers. |
| Dates absent or pushed off-screen | Apply the current fixed-width template; for blank cells, check the configured raw date fields and a record with saved dates. |
| Titles are plain text | Confirm **Business ID field = FHDSTID** and the returned value is a positive whole number. |
| Type/Program returns unexpected or zero results | Check this tenant's term GUIDs, metadata values and reader access to the catalogue and TaxonomyHiddenList. Matching uses term GUIDs/local WssIds, not labels alone. |
| Threshold, access or record-limit error | Capture the actual message and request ID; check library indexes, reader access and source limits. Increasing a limit does not bypass SharePoint thresholds. |
| “Allow debug scripts?” or a localhost manifest error | Open the page once with `?reset=true`, then return to its clean URL. Remove debug parameters from saved Browse destinations/links. |
| Correct detail URL, wrong or missing Power App record | Check Query Bridge's configured app URL, page/app parameter names and Power App lookup. Verify the selected bridge version's parameter-matching behavior. |
