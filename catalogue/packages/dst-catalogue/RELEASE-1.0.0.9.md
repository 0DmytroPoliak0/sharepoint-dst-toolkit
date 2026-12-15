# DST catalogue Browse 1.0.0.9 — library-backed test candidate

For day-to-day work, use the short [Browse setup](../../docs/BROWSE-SETUP.md) and [maintenance](../../docs/MAINTENANCE.md) guides. This file retains the release design and verification context.

**Template update, 19 November 2026:** the current [PnP table template](templates/dst-pnp-results.html) uses fixed table widths, wrapping text and short Released/Revised dates such as **Mar 19, 2014**. Apply it by replacing the page's saved custom HTML. This is independent of the deployed 1.0.0.9 package; the original deployment ZIP and binary are unchanged. See [HealthBC setup](HEALTHBC-LIBRARY-SETUP-1.0.0.9.md).

This release replaces the search-backed Browse connector in 1.0.0.8. Dmytro reported the installed FHA test-tenant functional journey as working on 17 November 2026, including the correct record links. See TEST-ACCEPTANCE-1.0.0.9.md for the current status. The same binary is ready for the controlled HealthBC deployment request; page cleanup, ordinary-reader access and representative-volume checks remain before live rollout. The original test-candidate ZIP and build verification preserve their build-time status.

## Result

Browse Buttons still open the Browse page with the same URLs. The included **DST catalogue browse** data source now reads the catalogue library directly. The existing PnP Search Results web part and its working HTML table remain the display layer. Result links still use the **FH DST business ID** to open the existing DST details page and Power Apps Query Bridge.

- No new RefinableString, RefinableDate or other search managed-property mappings are required for Browse.
- The actual **FHDSTFirstLetter library column** is still used for letter/# filtering. Its search managed property is no longer needed by this connector. Leave existing mappings in place for any other consumers; deletion is not part of this release.
- Title and date ordering happen in the library query before page boundaries are determined. The HTML template does not sort only the current page.
- The content-type scope is preserved: by default, **FH DST Catalogue** is resolved to its actual ID in the configured library. Document-set entries are included; unrelated nested documents are excluded by content type.
- Type and Program filtering resolve the selected term GUID to its site-collection WssIds and use the configured taxonomy field. Equal labels on different terms do not match accidentally. Terms without local mappings return zero results.
- Full metadata is requested only for the current page. A small, server-ordered ID index provides exact snapshot counts and first/last/arbitrary-page navigation. No search-index count is mixed with live library rows.
- Date values come from the raw library API, with display labels obtained through FieldValuesAsText where available. Missing business-ID values remain plain text; SharePoint list item IDs are never substituted in detail links.

Only the Browse package changes. The existing PnP and Query Bridge packages need no redeployment. There is no new external server, Graph permission or app-only reader identity.

## Install in the test site

1. Back up the current Browse package **and saved PnP source/page settings**. Restoring an older package alone does not restore the earlier search-property settings.
2. Upload/replace **sl-pulse-dst-catalogue.sppkg**, solution **1.0.0.9**, in the App Catalogue. Select **Only enable this app** (`skipFeatureDeployment: false`).
3. Upgrade the existing Browse app on the test site to **1.0.0.9**. App Catalogue upload alone does not upgrade an existing site installation.
4. Open the normal Browse page without localhost/debug parameters. Edit the existing working PnP instance; keep its library registration and selected source.
5. Review the source fields below, save and publish. Known earlier search defaults are migrated in memory, including FHA test's FHDSTIDOWSNMBR to the actual FHDSTID column. Review and save the settings to persist the upgrade. Unknown custom managed-property aliases cannot be inferred automatically.

The unchanged registration is **87fb79cb-87b2-4eef-80b2-b264a5f42868**. The source remains **DST catalogue browse**, key **PulseDstCatalogueBrowse**. Its property group now says **DST catalogue browse — library fields**, which also confirms the new implementation loaded.

## PnP source settings

These values are **library column internal names**, not managed-property names. The defaults match the catalogue definitions supplied during this investigation. If another site uses different column names, configure that site's actual internal names.

| Setting | Value |
| --- | --- |
| Catalogue library URL | catalogue |
| Catalogue content type name or ID | FH DST Catalogue |
| DST details page URL | Blank for this site's SitePages/DST.aspx |
| Display title field | Title |
| Title sort field | Title |
| Business ID field | FHDSTID |
| First-letter field | FHDSTFirstLetter |
| Program/network/profession field | FHDSTImpacted |
| Type field | FHDSTType |
| Released date field | FHDSTInitialReleasedOn |
| Revised date field | FHDSTLastRevisedDate |
| Status field | FHDSTStatus |
| Lead field | FHDSTLead |
| Population field | FHDSTPopulation |
| Applicable sites field | FHDSTApplicableSites |
| Maximum matching records | 20000 |
| Refresh results after (seconds) | 60 |

The title-sort column must be single-line text or single-choice. The two date-sort columns must be **Date and Time**; Date Only display is valid. Empty dates remain blank. Do not substitute FHDSTRevisedReleased, Created or Modified for the confirmed revision field.

The default content-type **name** selects the matching list content type(s). Supplying a content-type **ID prefix** selects the attached list content types in that family; use a sufficiently specific ID. The connector discovers IDs from the current library rather than using an ID copied from another tenant.

Use the current **templates/dst-pnp-results.html** template, including its separate 19 November layout/date update described above. Enable PnP pagination, normally **50** items per page. Unrelated keyword-search web parts can keep their existing SharePoint Search data source.

## One combined acceptance pass

Use the installed package, published page, normal button destinations and one saved PnP configuration throughout. No debug server is required. Do not replace the query between choices.

1. **All:** count and records belong to this catalogue content type; titles are alphabetically ordered across page boundaries. Nested files of another content type must not appear as DST entries.
2. **Type and Program:** use the actual Browse Buttons. Check the heading, relevant records and count, then switch back to All. Include a multi-value Program example and a zero-result selection where available.
3. **A–Z and #0–9:** verify the library first-letter values drive the selected group. New/changed metadata should be available after a fresh page load, without a search reindex.
4. **Released/Revised:** verify newest first and blank-date handling. The saved test fixtures are **JT - Form, 11 November 2026**, and **JT - Corporate Policy, 1 November 2026** for Revised. Form must precede Corporate Policy. Check Released independently with known release dates; a blank date cannot prove ordering.
5. **Paging:** temporarily use **5** items per page for the 11-record test library. Verify next/back/last, different rows on each page, consistent count and ordering, and return to All after another selection. Restore 50 afterward. Repeat with representative catalogue volume before production acceptance; local fixtures cover more than one service batch.
6. **Details:** open a title and verify the corresponding business ID and Power App record. A missing/invalid business ID must produce plain text, not a link using the list ID.
7. **Reader:** repeat the published journey with an ordinary reader, including Type and Program. The connector reads the library, its schema/content types and the site-collection TaxonomyHiddenList using the current user's permissions. A 403 must be investigated with its service response/request ID; no permission changes are performed by this package.
8. Remove the old static/mockup headings and placeholders. Keep the dynamic heading from the template and put the actual Browse Buttons in the sidebar if that is the agreed final page layout.

## Freshness, growth and failure behavior

The ordered-ID snapshot is cached **only in the current source instance's memory**, for 60 seconds by default, with at most six cached selections. It is not persisted to localStorage or shared between readers. Reloading the page or changing source properties clears/replaces the relevant instance data. Set refresh seconds to 0 when verifying immediate edits. A count represents the same ordered-ID snapshot used to select its result page, not a count obtained from another system.

The index is retrieved in pages of up to 1000 IDs. Only the requested page's full fields are then read. A missing record during page retrieval triggers one fresh enumeration; repeated inconsistency produces a clear error. Repeated paging tokens, bad dates, invalid fields, access errors and record limits fail explicitly rather than silently showing an incomplete catalogue.

**Maximum matching records** defaults to 20000 and can be configured from 50 to 100000. This is an application guard, not a promise to bypass SharePoint's list-view threshold. Full ID enumeration is needed for the exact count and PnP's arbitrary-page navigation; initial work increases with the number of matches.

Plan appropriate **library indexes**, particularly for the title and date ordering, as the library grows. SharePoint thresholds depend on the items a query must process, including nested library contents. Calculated and multi-value taxonomy fields cannot simply be indexed like text/date columns. Test representative library volume and filter selectivity; do not assume the 11-item test site establishes large-library performance. The connector does not create indexes, alter columns or bypass throttling. An actual threshold error remains visible with the service's reason and request ID.

## Verification and production request

See **BUILD-VERIFICATION-1.0.0.9.md** and the handoff's **PACKAGE-VERIFICATION.json** for final local checks and artifact identity. See **TEST-ACCEPTANCE-1.0.0.9.md** for subsequent user-reported functional acceptance and remaining live-rollout checks. No assistant tool has accessed or modified SharePoint. Submit the controlled-deployment request for the known HealthBC development site; live rollout follows the remaining reader/volume and page checks.

References: [Microsoft direct library API](https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/working-with-lists-and-list-items-with-rest#retrieve-items-as-a-stream), [PnP's published CAML and stream API usage](https://pnp.github.io/pnpjs/sp/lists/), [SharePoint list-view threshold and indexing](https://learn.microsoft.com/en-us/troubleshoot/sharepoint/lists-and-libraries/fails-filtering-sharepoint-column).
