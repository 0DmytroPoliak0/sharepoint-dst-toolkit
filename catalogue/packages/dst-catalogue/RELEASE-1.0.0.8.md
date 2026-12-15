**Current implementation:** [Browse 1.0.0.9 — library-backed connector](RELEASE-1.0.0.9.md). The search-backed setup discussion below is historical; use the current guide for new configuration.

# DST catalogue browse — 1.0.0.8 test candidate

Prepared 17 November 2026. Solution **1.0.0.8**, components **0.0.9**. Replaces the 1.0.0.7 candidate for subsequent testing/deployment requests.

## Change

The alphabetical-setup notice now appears only in page edit mode. Readers of the saved/published page see the results without that sentence. The title-sort setting explains the remaining configuration. Business-ID setting help explains why a missing returned ID produces plain text.

This change does not implement alphabetical sorting or alter requests, pagination, IDs or links. A blank title-sort setting still uses stable DocId order. Do not accept that as A–Z ordering.

## Confirmed so far

- HealthBC preview: 875 matches/50 rows; Type returned 13 visible records; a result opened the correct details/Power App record.
- FHA test tenant, installed 1.0.0.7: connector selected and 11 rows displayed on the normal published Browse URL, without debug parameters in that URL.
- FHA test tenant, user-reported upgrade to 1.0.0.8: the normal published Browse page shows populated rows and clickable titles without the alphabetical-setup notice. This confirms reader presentation, not completion of title/date sorting.
- FHA test links appeared after the user changed the Business ID setting to **FHDSTIDOWSNMBR**. HealthBC uses its explicit **FHDSTID** property. Keep the matching setting for each tenant.
- First-letter managed property has been created/reindexed; successful letter/# results remain unreported.

Remaining known configuration: **sortable title**, **sortable Released Date/Time** and **sortable Revised Date/Time** managed properties, entered in the three source settings. The latest screenshots show all three settings blank. Existing auto-generated Text date properties are not confirmation of Date/Time sorting support. Reuse suitable existing properties or agree appropriate built-in-property mappings before schema changes. A new custom Text property cannot be made sortable in SharePoint Online.

### FHA test schema evidence, 17 November 2026

User screenshots `3021dab2-e4ce-4cf4-b230-0b288d2a9860`, `0a483725-1126-4a72-bd24-e5a8c59235a1`, `fad5675e-7f66-426a-a24e-ca9b0e06cefe` and `e2f5dec0-830e-4b91-ad36-634ca6e4ea00` show:

| Managed-property search | Observed result | Conclusion |
| --- | --- | --- |
| `Title` | `Title`: Text, Query/Search/Retrieve enabled, Sort `-`. | The current display property does not provide title sorting. |
| `Title` | `DMSDocTitle`: Text, Retrieve and Sort enabled, mapped to `ows_DMSDocTitle`. | A sortable candidate exists, but its values have not been shown to match the catalogue's displayed titles. Do not repurpose its mapping or treat it as a verified title sort. |
| `InitialReleasedOn` | Gray `FHDSTInitialReleasedOnOWSDATE` and `FHDSTInitialReleasedOnOWSTDATE`, both Text. | No suitable sortable Date/Time property established by these rows. Gray capability/mapping columns are hidden settings, not proof of absent mappings. |
| `LastRevisedDate` | No matching managed properties. | No revised-date managed property found under this name in this test site. This does not prove the library column is absent or exclude a differently named mapping. |

Follow-up crawled-property screenshots `2d4e0324-0af2-43ca-8535-f9a4bbae8a0c`, `57802e4a-f883-41c2-943f-c3e42cb26d9b` and `682f5409-3995-48f6-9d8d-2d9729ad642b` establish:

- `ows_Title` explicitly maps to `Title`, whose Sort setting above is disabled. No existing mapping from this source to `DMSDocTitle` is shown.
- `ows_FHDSTInitialReleasedOn` and `ows_q_DATE_FHDSTInitialReleasedOn` exist as gray crawled properties. No explicit target is shown in these rows; do not infer that their implicit mappings are absent. The typed name is consistent with a Date site-column source, not proof of a sortable Date/Time managed property.
- Searching `Revised` returns `ows_FHDSTRevisedReleased`, with no displayed target. This is a different internal field name from HealthBC's `FHDSTLastRevisedDate`. Its column type, meaning and any calculation are not established. Do not use it as the Revised date until the catalogue column definition is checked.

The subsequent column-settings screenshot `8058b0c2-9e34-4161-b0a5-ce0e14aa1d18` confirms that **FH DST Last revised date** exists in the test catalogue, has internal name **`FHDSTLastRevisedDate`** (`Field=FHDSTLastRevisedDate` in the address), and is **Date and Time**, displayed as **Date Only**. It is not a calculated column. Thus the revised source is established at the library level; do not substitute `FHDSTRevisedReleased`. A crawled property for the actual revision field has not appeared in the supplied search-schema inventory. The user confirmed all revision dates were initially blank. The later library screenshot `a3242c19-0dd5-47b3-91b7-38bbbffc8c6d` now shows saved test values: **JT - Corporate Policy** (list item 5) has **1 November 2026**, and **JT - Form** (list item 8) has **11 November 2026**. These list IDs identify fixtures only and are not substitutes for business IDs in links. Allow these saved values to be crawled, then configure the sortable Date/Time mapping once the actual revision source is exposed. The library screenshot establishes saved data, not PnP sorting or search-index completion. Revised-mode acceptance must put JT - Form before JT - Corporate Policy.

Jen's preference is to reuse existing properties and avoid allocating refinable properties where possible. No suitable sortable mapping for these catalogue values has been established by this inventory. For the current server-paged search design, the proposed fallback remains one unused sortable Text property for `ows_Title` and two unused sortable Date/Time properties for `FHDSTInitialReleasedOn` and the confirmed `FHDSTLastRevisedDate` sources. This is a proposal, not an applied mapping. Check the title values before selecting `DMSDocTitle`; do not repurpose its existing mapping. No refinable slots or aliases have been allocated or confirmed free. Keep the HealthBC inventory separate; these observations apply to the FHA test site only.

### Alternative if new refinable allocations are to be avoided

Do not describe refinable properties as the only possible implementation. They are a supported configuration route for the **current search-backed connector** when suitable existing sortable properties are unavailable. Newly created custom managed properties cannot supply sorting, and aliases still use the underlying built-in slots.

A viable alternative is to change the included custom data source to read the **catalogue library directly**, for example through SharePoint's `RenderListDataAsStream` API with CAML filtering and ordering. The service can use the actual `Title`, `FHDSTInitialReleasedOn` and `FHDSTLastRevisedDate` list fields rather than search managed properties. Keep the same PnP data-source registration and normalized table contract. This would require implementing the library-backed request and response path, verifying taxonomy filtering, counts, paging, dates, content-type scope and reader permissions, and producing a new Browse package. The existing PnP and Query Bridge packages need no change. This alternative has **not** been implemented or validated in 1.0.0.8; it is not a property-pane switch. It avoids new search-schema allocations for Browse but still needs an appropriate list query/indexing design as the library grows.

Fetching all matching search rows and sorting the complete collection in the browser is another possible implementation, with additional initial loading and memory costs as the catalogue grows. Sorting only the current page does not establish alphabetical/date order across the catalogue. Neither alternative has been selected by the user. The fastest remaining configuration route uses the existing search-backed package; a firm preference to avoid refinable allocations calls for considering the library-backed implementation instead of claiming no alternative exists.

The browser-sort alternative could retain the existing search filters and content-type scope: fetch **all matching metadata**, normalize the title/date values, sort the complete collection in the connector, then paginate that ordered collection for PnP. It avoids needing sortable managed properties but still requires retrievable values, complete-results fetching, an explicit growth/size policy and tested counts/paging/loading. It is not achieved by sorting the HTML's current `@root.data.items`, which in the current implementation is only the requested page (normally 50 rows). The 11-item test library fitting on one page would mask this problem for the 875-result HealthBC preview. No browser-sort implementation has been added to 1.0.0.8.

The current connector already restricts the catalogue path to **`ContentType="FH DST Catalogue"`** (`src/libraries/dstPnp/browseRequest.ts`). This is separate from the `FHDSTType` taxonomy classification. A new content type is not a prerequisite for sorting. Either alternative must preserve this content-type scope; a library-backed implementation can discover and use the actual library content-type ID without hardcoding an unverified tenant ID. Content-type membership does not make a search managed property sortable.

References: [SharePoint search-schema limitations](https://learn.microsoft.com/en-us/sharepoint/manage-search-schema#create-a-new-managed-property), [direct library queries, managed metadata and sorting](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest#retrieve-items-as-a-stream).

### Configuration sequence if retaining the current search-backed connector

The user applies tenant changes. No new code build is required for these settings.

1. Revision test data is now saved: **JT - Corporate Policy, 1 November 2026** and **JT - Form, 11 November 2026**. Keep these known fixtures for the final integrated test; no need to enter them again.
2. If the proposed fallback is used, confirm the selected built-in properties have no existing mappings or conflicting aliases before assigning them. Suggested slots are `RefinableString01`, `RefinableDate00` and `RefinableDate01`; these are not confirmed allocations. Preserve all existing `Title` mappings.
3. The title mapping can use `ows_Title`, with a unique alias such as `FHDSTTitleSort`. The release mapping can use the existing `ows_FHDSTInitialReleasedOn`, with a unique alias such as `FHDSTReleasedSort`. Verify these values against the catalogue when indexed.
4. Allow the saved revision values to be crawled and locate the actual `FHDSTLastRevisedDate` crawled property. If `ows_FHDSTLastRevisedDate` appears, map that source to the selected sortable Date/Time slot, using a unique alias such as `FHDSTRevisedSort`. Do not substitute `ows_FHDSTRevisedReleased` or modify the auto-generated `ows_q_DATE_...` mapping. If discovery needs a separate reindex before this mapping is possible, a later reindex is still required for the final mapping change.
5. After all mappings are saved, request the catalogue-library reindex and enter the actual selected managed-property names or aliases into the three PnP sort settings. Indexing completes asynchronously.
6. Use one saved PnP configuration for the complete acceptance journey below. **JT - Form (11 November)** must precede **JT - Corporate Policy (1 November)** in Revised mode. Restore 50 items per page after the small-library paging check.

## Deploy only the Browse package

1. Preserve the currently deployed package for rollback.
2. Replace the Browse app in the target App Catalogue using `sl-pulse-dst-catalogue.sppkg`; select **Only enable this app** (`skipFeatureDeployment: false`).
3. Upgrade the app on the target site to **1.0.0.8**. App Catalogue upload alone does not upgrade an existing site installation.
4. Keep the existing PnP and Query Bridge packages. Neither needs redeployment. Keep the working PnP instance and page settings; do not recreate it unnecessarily.

## PnP page settings

- Extensibility library enabled: **87fb79cb-87b2-4eef-80b2-b264a5f42868**.
- Data source: **DST catalogue browse**.
- Catalogue: `catalogue`, or the correct same-site library.
- Details page: blank for this site's `SitePages/DST.aspx`.
- Display title: `Title`.
- Business ID: **FHDSTIDOWSNMBR in FHA test**, **FHDSTID in HealthBC DSTdevFH** (both based on the tenant-specific evidence above).
- First letter: `FHDSTFirstLetter`.
- Program: `owstaxIdFHDSTImpacted`; Type: `owstaxIdFHDSTType`.
- Status: `owstaxIdFHDSTStatus`; Lead: `owstaxIdFHDSTLead`.
- Population: `FHDSTPopulationOWSCHCM`; Sites: `owstaxIdFHDSTApplicableSites`.
- Title sort: the agreed **sortable title** property; currently unresolved.
- Released date: the agreed **sortable, retrievable Date/Time** property for Initial Released On; currently unresolved.
- Revised date: the agreed **sortable, retrievable Date/Time** property for Last Revised Date; currently unresolved.
- Custom layout: included `dst-pnp-results.html`. It is unchanged from the 1.0.0.7 handoff; keep it if already pasted.
- Pagination on, 50 items per page. To verify page 2 with the small 11-item FHA test library, temporarily use 5 items per page, then restore 50.

## Acceptance before the production ticket

Keep one saved configuration for all choices. Use the actual Browse Buttons with the normal Browse page destination, no `debugManifestsFile`, `loadSPFX` or `noredir`, and the local server stopped.

1. Confirm readers no longer see the setup notice. It remains visible to authors in edit mode while the title-sort field is blank.
2. Test All, Type and Program selections, correct headings and relevant records.
3. After indexing, test a letter and #0–9, including a zero-result choice where applicable.
4. Configure title sorting and verify A–Z order across pages. Configure both date settings and verify each date choice is newest first across the complete result set.
5. Verify page 2 contains different rows, Back/Forward works, and a title opens the corresponding business ID on the details page and Power App.
6. Verify as an ordinary reader after publishing when ready.

Do not submit the production ticket until required behavior is accepted. Removing a notice does not complete missing sorting configuration. Property/page settings can be completed without a further code build.

## Local build

Build in an isolated directory to avoid disrupting the preview server:

```powershell
npm.cmd exec -- heft test --production
node .\scripts\Test-DstPnpContract.cjs '..\..\..\pnp-modern-search-healthbc\search-parts'
npm.cmd exec -- heft package-solution --production
```

Production build, **27 tests**, the local PnP compatibility check and packaging passed. See [build verification](BUILD-VERIFICATION-1.0.0.8.md) and the delivered `PACKAGE-VERIFICATION.json`. No assistant tool has accessed or changed SharePoint.

Rollback requires the previous Browse package and the corresponding previous page/source/layout settings. Merely removing debug parameters does not roll back saved PnP configuration.

References: [Microsoft search-schema limitations](https://learn.microsoft.com/en-us/sharepoint/manage-search-schema#create-a-new-managed-property), [PnP extensibility registration](https://microsoft-search.github.io/pnp-modern-search/extensibility/#register-your-extensibility-library-with-a-web-part).
