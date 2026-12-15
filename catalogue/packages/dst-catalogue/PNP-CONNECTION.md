**Current implementation:** [Browse 1.0.0.9 — library-backed connector](RELEASE-1.0.0.9.md). The search-backed setup discussion below is historical; use the current guide for new configuration.

# Connect the DST buttons to PnP

**Current release (17 November):** follow [RELEASE-1.0.0.8.md](RELEASE-1.0.0.8.md) for the current test candidate, author-only setup notices and remaining sort configuration. The notes below record the earlier 1.0.0.6 preview and artifact; that artifact is superseded. The installed connector and table now load on the test site's normal page; its links work with `FHDSTIDOWSNMBR`. Type → populated table → details → Power App has been confirmed in HealthBC preview.

## Status

The development package adds a **PnP v4 extensibility library** to the existing Browse solution. It does not replace or modify the shared PnP solution, change existing Browse Buttons URLs/settings, or change the Power Apps Query Bridge. It supplies PnP Search Results with one **DST catalogue browse** data source handling every current button choice. Site configuration and live end-to-end validation are still required; no assistant tool has accessed SharePoint.

Target: `https://example.sharepoint.com/sites/sample-66810588/SitePages/Browse.aspx`.

### Current preview checkpoint

The user's page now discovers and selects **DST catalogue browse**. After the initial HTTP 400, the local source was corrected to use plain `docid:ascending` ([Microsoft's current REST pagination example](https://learn.microsoft.com/en-us/sharepoint/dev/general-development/pagination-for-large-result-sets)), an explicit OData `3.0` header matching the working HealthBC PnP search service, and SharePoint's JSON/XML error reason and request ID. On 16 November the user's pasted live response confirmed the unfiltered catalogue request succeeded: **875 total matches, 50 returned rows**, no parse exception and no partial response. The response alone does not isolate which correction resolved the prior HTTP 400.

All 50 pasted rows also passed through the current result normalizer locally: **48 detail links** use `FHDSTID`; the two test records `Title-Update-Item-Test` and `HelloWorld` have no returned business ID and correctly remain plain text. Example: `Death Record - Acute Care - Form` links to `SitePages/DST.aspx?dstid=4524`. The user's actual **Provincial DST** button now reaches the preview and produces its dynamic heading and **13-match count**. This confirms that navigation reaches the selected mode; visible result membership, Program, pagination, detail navigation, letter/date sorting and reader acceptance still require connected verification.

The first pasted table showed a header and one empty row. This was reproduced locally using the real PnP `getTemplateMarkup` method: HTML parsing moves naked Handlebars iteration markers out of `tbody` before rendering. The corrected template keeps those markers in HTML comments. The expanded contract check now runs **PnP HTML extraction before Handlebars**, proving 13 populated rows and links, escaped labels, missing-ID behavior and the empty state. The user has now pasted the updated template and supplied a screenshot of the populated 13-result table, and confirmed a result title opens the correct Power App record through the details page. This confirms **Type button → filtered visible table → details page → Power App** in local preview. Program navigation and paging have not yet been reported as tested. Alphabetical ordering, letters and date sorting remain incomplete configuration. Do not create FirstLetter to troubleshoot the now-successful All request.

### Permanent deployment handoff

The connector is bundled in the existing Browse app, alongside the Browse Buttons; it does not need a server or a replacement PnP package once deployed. Build the latest source into a fresh `.sppkg` before handing it off: the previous artifact predates the request corrections. `includeClientSideAssets` is enabled, and `skipFeatureDeployment` is now explicitly **false** to match the site's installation model. Have the deployment team update the existing Browse app using **Only enable this app**, then upgrade its installation on DSTdevFH. Retain the PnP library registration, selected source, property mappings and updated inline table template. Restore the Browse Buttons destination to `/sites/DSTdevFH/SitePages/Browse.aspx`; remove localhost/debug parameters. Stop the development server and retest the same journey in a fresh browser session using clean URLs before publishing to readers. The Power Apps Query Bridge needs no change for this connector deployment. Creating a first-letter property also requires the correct crawled-property mapping, a completed recrawl, and setting that managed-property name in the source; alphabetical and date sorting need their own suitable sortable properties.

Keep the user's local server running, wait for its rebuild and refresh the same debug page. If the request still fails, copy the new red error text or the failed `search/query` request's Network Response. Once results return, apply the table template and continue actual button navigation with the same settings. The existing `.sppkg` below predates these request corrections and **must be rebuilt before deployment**; the running local preview uses source updates directly.

After this correction: **all 9 connector tests passed**, TypeScript checking passed, and the offline PnP loader/lifecycle/template contract check passed. These checks do not establish live SharePoint acceptance.

## Start with one connected setup, before creating missing mappings

The user has explicitly deferred FirstLetter creation and wants to see the same page/configuration handle actual button clicks. **All, Type, Program, paging and business-ID detail links can run with the existing mappings.** Leave first letter, dates and title sort blank initially. Without a title sort the source uses stable DocId order for server paging, and the supplied template displays **Alphabetical ordering has not been configured yet**. This is an explicit unfinished feature, not alphabetical-order acceptance. An attempted letter/date choice reports its own missing setting; it does not prevent unrelated modes from running. Date sorting can run without a title tie-breaker once the appropriate date property exists.

### Local preview without another catalogue deployment

PnP supports debugging an extensibility library from an SPFx local server. Use the same real HealthBC Browse page and catalogue; this is not an isolated-query test. Keep its configuration as a draft and do not publish local-preview settings to readers.

1. From this package directory run `npm.cmd exec -- heft start --nobrowser --serve-config dstPnp`, and keep it running. The `dstPnp` serve configuration targets HealthBC Browse and contains no legacy Panel Opener registration. `--nobrowser` prevents automatic browser navigation.
2. Open `https://example.sharepoint.com/sites/sample-66810588/SitePages/Browse.aspx` and accept loading the local debug scripts.
3. Register the extension ID and select the source as described in step 3 below. Use the existing mappings/defaults, 50 items per page, and the supplied custom results template. Leave missing letter/date/title-sort settings empty.
4. **For the Browse Buttons instance used for this preview only**, temporarily set its Browse page URL to that complete preview URL. `browseUrl` preserves the debug parameters while replacing the selected filter/sort. This keeps every actual button click on the same local connection rather than losing it on the next navigation. Save as a draft.
5. Click All → a Type → a Program → a result, then return and switch choices. Do not edit the PnP query between these choices. Record the incomplete letter/date/order checks separately.
6. After live preview works and the package is deployed, restore the button destination to the clean Browse URL, remove the local debug parameters, and verify the deployed package independently before publishing. Removing the preview query string alone does not undo source settings saved on the draft.

The assistant's local serve attempt on 16 November stopped before becoming available: Heft found an untrusted development certificate and received EPERM when attempting to replace `workspace` outside the permitted workspace. The failed watcher was stopped. The user can run `npm.cmd exec -- heft trust-dev-cert` from their own terminal (this trusts the local SPFx development certificate in Windows), then the start command above. Neither successful preview startup nor live page behavior has been observed yet. Do not report that a preview server is running.

## 1. Record four search properties for full acceptance

| Setting | Required mapped/indexed value and capability |
| --- | --- |
| Title sort property | The displayed DST title, **sortable**. Do not assume built-in `Title` is sortable. Optional during initial connected preview, required for final alphabetical ordering. |
| First-letter property | `FHDSTFirstLetter`, **queryable**. Bare `J` and calculated `string;#J` representations are both supported. |
| Released date property | `FHDSTInitialReleasedOn`, **Date/Time, sortable and retrievable**. |
| Revised date property | `FHDSTLastRevisedDate`, **Date/Time, sortable and retrievable**. |

Reuse suitable existing properties. A date-like name on a **Text** property does not establish date sorting. Do not change auto-generated properties just because their implicit mappings are hidden. If the required capabilities are absent, agree the specific schema change before allocating an unused built-in sortable property. Newly created custom SharePoint Online text/Yes-No properties cannot be made sortable. This is a search-service requirement, not something a PnP adapter can bypass. Request one library reindex after agreed mappings are complete, then allow the index to update.

Other starting mappings, from the user's HealthBC screenshots:

- ID: `FHDSTID` (already explicitly mapped; used instead of SharePoint item ID).
- Program: `owstaxIdFHDSTImpacted`; Type: `owstaxIdFHDSTType`.
- Status: `owstaxIdFHDSTStatus`; Lead: `owstaxIdFHDSTLead`.
- Population: `FHDSTPopulationOWSCHCM`; Applicable sites: `owstaxIdFHDSTApplicableSites`.
- Display title: `Title`, pending comparison with the intended label. If the calculated `FHDSTLinkToPage` is supplied through a retrievable property instead, the source extracts the label after `|~|`. Configure a separate sortable title value; do not sort the URL prefix.

The presence of a property name is not proof of complete indexed values. Optional display properties can be left blank while confirming them. The first-letter and date sort settings fail with an explicit configuration message if absent; the source never silently returns an unfiltered set for a missing filter setting.

## 2. Build and upgrade the existing Browse app

Package: `sharepoint/solution/sl-pulse-dst-catalogue.sppkg`, solution **1.0.0.6**, component version **0.0.7**. Follow the team's existing app-catalogue update process, selecting **Only enable this app**, then upgrade the existing site installation. This is a development candidate; it has not passed live tenant acceptance. Keep the prior deployed package for rollback.

No change is required to the deployed Power Apps Query Bridge or the retired Panel Opener. The extension is a library inside the Browse package, not another visible page web part.

## 3. Connect the existing PnP Search Results instance

1. Keep the Browse page as a saved draft. Record the existing PnP settings before switching source: PnP clears source-specific settings on a source change. The old base query is retained in `HEALTHBC-PNP-SETUP.md`.
2. On the **last property-pane page**, open **Extensibility configuration** and add/enable the library manifest ID:

   `87fb79cb-87b2-4eef-80b2-b264a5f42868`

3. Return to the first pane page and select the new **DST catalogue browse** data source. Do not keep **SharePoint Search** selected: that is the standard source, which does not contain this adapter's mode switching.
4. Set **Catalogue library URL** to `catalogue`, **DST details page URL** to `/sites/DSTdevFH/SitePages/DST.aspx`, and fill the four property names from step 1. Verify the other mappings above. Set **50 items per page** and enable pagination. The source uses the PnP page number/page size to request only that page from SharePoint.
5. Use **Custom** layout and paste `templates/dst-pnp-results.html` into the layout editor. It supplies the selected-choice heading and the eight requested columns: DST, Type, Status, Lead, Population, Applicable sites, Released, Revised. PnP still owns rendering and pagination.
6. Save and exit. There is **no per-choice query template to paste** for this source. The fixed scope and selected filter/sort are built by the source, using only allowed button modes and configured property names.

If the data source is not listed, stop at the extension-registration step and inspect the PnP extension loading error/version. Do not change SharePoint item values or request another reindex to fix a library-loading problem. The offline contract test uses local HealthBC PnP **4.23.3**; compatibility with the actual deployed build must be confirmed on the page.

## 4. Test the actual journey

Start each check from the real Browse Buttons. Keep their Browse page URL `/sites/DSTdevFH/SitePages/Browse.aspx` and configure taxonomy IDs from this tenant.

| Choice | Expected behavior |
| --- | --- |
| By title a-z → All | Whole catalogue scope, displayed title ascending. |
| A letter / #0-9 | Only the matching first-letter group, title ascending. |
| One type | Exact selected Type term GUID, title ascending. |
| One program/network/profession | Exact selected Impacted term GUID, title ascending. |
| Released / Revised | Complete catalogue sorted newest first by the corresponding date; title and DocId break ties. |
| Result title | `DST.aspx?dstid=<that result's FHDSTID>`; Query Bridge passes the same ID to the app. Missing/invalid IDs render as plain text. |

Check a second results page, change a selection, Back/Forward, an empty result and a multi-tagged record. Compare results with actual library metadata, not a test-tenant count. Publish only when ready for reader testing; ordinary readers need access to the published page, catalogue and app. This adapter does not change Power Apps authentication prompts.

Rollback: select **SharePoint Search**, restore the scoped query/settings, disable this extension on the PnP instance and save. Existing Browse Buttons remain unchanged.

## Local verification

Verified on 16 November 2026: **25 tests passed**, including one configuration switching between All/Type/Program with missing letter/date/title-sort mappings. The real local HealthBC PnP 4.23.3 library loader/lifecycle check and Handlebars rendering/escaping checks also passed. The production development-candidate package is **1.0.0.6**, **32,817 bytes**, SHA-256 `648F4744ECDD4DD01E02118BB8276BD98C61870F3E1F2EEFAF5713F06758EC02`. Its previous deployed 1.0.0.5 artifact was preserved under `sharepoint/solution/previous/`. None of these local checks establishes live SharePoint acceptance.

From this package directory:

```powershell
npm.cmd exec -- heft test --production
npm.cmd exec -- heft package-solution --production
node .\scripts\Test-DstPnpContract.cjs '..\..\..\pnp-modern-search-healthbc\search-parts'
```

The tests exercise actual generated Browse URLs, exclusive taxonomy restrictions, calculated letters/#, both server-side date sorts, paging, invalid inputs, ID-based result links and the data-source lifecycle. The contract probe invokes the real local PnP library-discovery method and lifecycle validator; it does not connect to SharePoint.

References: [PnP custom data sources](https://microsoft-search.github.io/pnp-modern-search/extensibility/custom_data_sources/), [PnP extensibility registration](https://microsoft-search.github.io/pnp-modern-search/extensibility/), [Microsoft search schema capabilities](https://learn.microsoft.com/en-us/sharepoint/manage-search-schema).
