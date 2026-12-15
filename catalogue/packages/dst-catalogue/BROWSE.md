**Current implementation:** [Browse 1.0.0.9 — library-backed connector](RELEASE-1.0.0.9.md). The search-backed setup discussion below is historical; use the current guide for new configuration.

# DST catalogue browse setup

**Current HealthBC rollout:** use **PnP Search Results** on `DSTdevFH/SitePages/Browse.aspx`. Follow [HEALTHBC-PNP-SETUP.md](HEALTHBC-PNP-SETUP.md) for the target setup plan and unfinished integration work. The companion Browse Results instructions below describe an experimental alternative, not the selected rollout or a validated end-to-end PnP configuration.

**Current test-deployment candidate 1.0.0.8:** [RELEASE-1.0.0.8.md](RELEASE-1.0.0.8.md) describes the included PnP connector, author-only setup notices, remaining search settings and acceptance. It preserves Browse Buttons URLs and does not modify shared PnP or Query Bridge code. Earlier package/version instructions below remain history for the experimental companion.

The **DST catalogue browse buttons** open `Browse.aspx` with the selected filter or sort in its URL. PnP Modern Search can read those values through query-string tokens. [PNP-TEST.md](PNP-TEST.md) records the source test and the next test against indexed catalogue content.

The package also includes a companion **DST catalogue browse results** web part. It queries the SharePoint search index and displays 50 FH DST Catalogue document sets per page, with the date choice controlling the sort for the whole catalogue. A result opens `DST.aspx?dstid=<FH DST ID>`, where the Power Apps Query Bridge passes the ID to the existing app. This guide describes that companion configuration. Both results options use the signed-in SharePoint reader's access.

## 1. Build and update the browse package

From this package directory on `feature/dst-catalogue-browse`, run `npm ci` and `npm run build` with Node 22. The build creates `sharepoint/solution/sl-pulse-dst-catalogue.sppkg`, version **1.0.0.5**. The existing Browse Buttons component keeps its ID and settings. Use the existing app catalogue upgrade process on the test environment and confirm both web parts appear in the picker.

Version 1.0.0.5 matches the font rules captured from Jen's actual Quick Links mockup and Important links heading on 13 November 2026. The visible button labels use `--fontFamilyCustomFont1100`, `--fontWeightCustomFont1100` with `--fontWeightSemibold` as fallback, `--fontSizeBase300`, `--lineHeightBase300` and `--fontStyleRegular`, matching `#QuicklinksItemTitle`. These label rules are separate from the native selector's typography. The title remains a semantic H3 and matches the captured RTE H3: CustomFont1100 family, Base600 size (24px), semibold (600) and line height 1.3. Font smoothing matches the reference's antialiased rendering. Values come from page variables where available, with defaults used only when a variable is absent. Compare the upgraded component with both references on the same page before signing off the visual match.

Version 1.0.0.4 introduced active outlines and keyboard focus from the site's `themePrimary` accent, independently of the link-text colour. Text/background colours follow the current section theme. It used the interactive font family for labels and the H3 font family for the title, while inheriting the remaining typography. Version 1.0.0.5 replaces that inheritance with the captured reference rules described above. BC Sans applies when configured in the site's font package; this web part does not load its own font files. See [Microsoft's Brand Center font slots](https://learn.microsoft.com/en-us/sharepoint/dev/design/use-brand-center-fonts-in-spfx-components).

Version 1.0.0.3 decodes CSOM term IDs such as `/Guid(...)/` before validating them. Version 1.0.0.2 could discard these valid terms and incorrectly display an empty-term-set message. Parent-term descendants and generated `TermId` links use the decoded GUID too. A failed or empty taxonomy read offers **Try again**; menus remain disabled until choices are available. Buttons use left-aligned body text, a larger chevron, rounded outline corners and the spacing in Jen's Quick Links example. Confirm their appearance on the test page after upgrading.

This package contains Browse Buttons and Browse Results. The DST detail page uses the separately deployed `pulse-power-apps-query-bridge.sppkg` from `release/power-apps-query-bridge`. Jen’s calculated column provides the detail links in library views and replaces the legacy DST Panel Opener in the catalogue rollout.

## 2. Verify the catalogue search mappings

Use a catalogue with representative indexed content. Get the library GUID from Library settings. In the SharePoint search schema, confirm these mappings before entering them in Browse Results. Reuse existing suitable managed properties. Ask the search administrator to map unused sortable or queryable properties when needed, then reindex the library and wait for the new values to appear in search.

| Browse Results setting | Indexed source |
| --- | --- |
| Title | A sortable, retrievable text property mapped to the human-readable document-set title. Use a free `RefinableString` if a mapping is needed. |
| FH DST First Letter | A queryable text property mapped to `FHDSTFirstLetter`. The catalogue groups numeric titles using the literal value `#`. |
| FH DST Impacted and FH DST Type | Queryable taxonomy properties for `FHDSTImpacted` and `FHDSTType`. Suggested starting names are `owstaxIdFHDSTImpacted` and `owstaxIdFHDSTType`. |
| FH DST ID | A retrievable property for the business ID. The default is `FHDSTIDOWSNMBR`. Confirm it returns the business ID on a migrated document set. |
| FH DST Initial released on and FH DST Last revised date | Two distinct sortable, retrievable date properties mapped to `FHDSTInitialReleasedOn` and `FHDSTLastRevisedDate`. Use free `RefinableDate` properties if needed. |
| Status, Lead, Population and Applicable sites | Retrievable properties mapped to `FHDSTStatus`, `FHDSTLead`, `FHDSTPopulation` and `FHDSTApplicableSites`. |

Browse Results restricts search by library GUID and exact content type name **FH DST Catalogue**. The DST link uses the title and business ID from the same result. This produces the equivalent detail link when the calculated `FHDSTLinkToPage` value or its JSON formatting is unavailable in search.

See [SharePoint search schema and reindexing](https://learn.microsoft.com/en-us/sharepoint/manage-search-schema) and [SharePoint Search REST](https://learn.microsoft.com/en-us/sharepoint/dev/general-development/sharepoint-search-rest-api-overview).

## 3. Configure the two pages

1. On the catalogue home, set the Browse Buttons title to **Browse DST catalogue** and point the buttons to `SitePages/Browse.aspx`. A blank Browse page URL uses that default on the current site.
2. Set the **Program term set or parent term ID** to the environment's Impacted entry and **Type term set or parent term ID** to its Type of DST entry. The notes identify Impacted as `fbf8297f-67e4-4a78-9494-335c86992722` and Type as `a9f8981c-e788-42ce-974b-fa0b8d6270ca`. Confirm both in the target term store. The loader uses the site taxonomy session and supports a whole term set or the descendants of a parent term, retaining the original saved setting names.
3. On Browse, add **DST catalogue browse results** to the results section and add a second **DST catalogue browse buttons** instance where users can switch modes. Configure both button instances with the same Browse URL and term set IDs.
4. In Browse Results, set the catalogue library GUID and managed properties from step 2. Set the destination to `SitePages/DST.aspx` or leave the setting blank to use that default. Enter the same term set IDs if existing links such as `?FilterField1=FHDSTType&FilterValue1=Form` need to work. Links generated by the buttons include the term GUID.
5. Publish the test pages and confirm the Query Bridge on the details page reads `dstid` and forwards the app's configured parameter name.

## 4. Verify the journey with a reader

| Choice | Expected result |
| --- | --- |
| All | Clean Browse URL and all indexed catalogue document sets ordered by title. |
| A letter such as P | The selected letter appears above the table and every title begins with it. |
| #0-9 | The URL ends in `FilterField1=FHDSTFirstLetter&FilterValue1=%23` and matches the catalogue's `#` first-letter group. |
| A program and a type | One choice at a time. Check an Impacted term on an item tagged with multiple terms and a label containing spaces. |
| Released date and Revised date | Each choice orders the full catalogue by its own date, newest first. |
| A result with a migrated ID | Opens the correct DST in Power Apps, even when its SharePoint item ID differs from its FH DST ID. |

On the same pages, check narrow and wide layouts, native menu behavior near the bottom of the viewport, Back and Forward, the next 50 results, and the no-results state. Sign in as a reader to confirm term access and that search only returns items that reader can access. Verify the keyword search route separately.
