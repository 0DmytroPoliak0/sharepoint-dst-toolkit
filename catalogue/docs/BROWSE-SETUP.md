# Configure the Browse page

Use the current [Browse Buttons package](../packages/dst-catalogue/README.md) and the site's existing **PnP Search Results** web part. The Browse package includes the custom data source; it does not require a PnP package update. The connector reads the catalogue library directly, without a saved library view, new refinable properties or a search reindex.

## 1. Install or upgrade Browse Buttons

Deploy `sl-pulse-dst-catalogue.sppkg` through the normal App Catalogue process: **Replace it** for an existing package, then **Only enable this app**. Install or upgrade the app on the intended site. Keep the existing PnP and Query Bridge installations.

## 2. Configure Browse Buttons

Add **DST catalogue browse buttons** (default heading: **Browse DST catalogue**) or edit its existing instance. Set **Browse page URL** to the intended page, for example `/sites/DSTdevFH/SitePages/Browse.aspx`. Use the normal HTTPS page URL without debug parameters.

Set **Type term set or parent term ID** and **Program term set or parent term ID** to the actual taxonomy GUIDs for that tenant. Existing working GUIDs can stay; do not copy test-tenant taxonomy IDs into another tenant. The catalogue's first-letter column must already contain the values used by A–Z/# filtering.

## 3. Enable the included data source in PnP

Edit the existing PnP Search Results web part that should display the Browse table. In **Configure extensibility libraries to load at startup**, add or reuse this row:

| Setting | Value |
| --- | --- |
| Name/Purpose | DST catalogue browse |
| Manifest GUID | `87fb79cb-87b2-4eef-80b2-b264a5f42868` |
| Enabled | On |

Save the library settings. If the source does not appear immediately, save/exit the page, refresh and reopen its settings. Under **Available data sources**, select **DST catalogue browse**. Use this same instance for all browse choices; a dynamic web part connection is not needed for the URL-driven source.

## 4. Set the library fields

Enter actual **library column internal names**, not search managed-property names. These defaults match the current catalogue; change them only if the target library uses different definitions.

| PnP source setting | Value |
| --- | --- |
| Catalogue library URL | `catalogue` — relative to this site |
| Catalogue content type name or ID | `FH DST Catalogue` |
| DST details page URL | Blank for this site's `SitePages/DST.aspx`, or the intended details-page URL |
| Display title field | `Title` |
| Title sort field | `Title` |
| Business ID field | `FHDSTID` |
| First-letter field | `FHDSTFirstLetter` |
| Program/network/profession field | `FHDSTImpacted` |
| Type field | `FHDSTType` |
| Released date field | `FHDSTInitialReleasedOn` |
| Revised date field | `FHDSTLastRevisedDate` |
| Status field | `FHDSTStatus` |
| Lead field | `FHDSTLead` |
| Population field | `FHDSTPopulation` |
| Applicable sites field | `FHDSTApplicableSites` |
| Maximum matching records | `20000` |
| Refresh results after (seconds) | `60` — `0` disables reuse between page requests |

The connector resolves the content type from the library. Title sorting requires a single-line text or single-choice field; both date fields must be **Date and Time** columns. Date Only display is valid. Type and Program filtering require managed metadata fields. Blank dates remain blank, and records without a valid business ID remain plain text.

## 5. Apply the table and paging

Choose the PnP custom layout. Copy the entire [current HTML template](../packages/dst-catalogue/templates/dst-pnp-results.html) into its template editor, including the `<content>` sections and HTML comments. The supplied row-loop comments are required for PnP's HTML parsing. Enable pagination, normally **50 items per page**.

The template displays DST, Type, Status, Lead, Population, Applicable sites, Released and Revised. It wraps long text within fixed column widths and formats dates as **Mar 19, 2014**. Updating an app package does not replace the template saved in a PnP instance; apply template changes here separately.

## 6. Check the details page and publish

Browse result links pass the **FHDSTID business ID** as `dstid`, for example `SitePages/DST.aspx?dstid=303`. On that page, configure the existing Query Bridge instance's page parameter to **dstid** and its app parameter to the name used in the Power App, for example **DSTID** for `Param("DSTID")`. Set the complete target Power App play URL in the bridge's properties. See its [deployment guide](https://github.com/0DmytroPoliak0) for the remaining settings.

Save and review the draft, remove old mockup headings/placeholders, then publish. Confirm All, Type, Program, letter/# and both date choices; check another result page and open a known record. Choosing another browse option replaces the previous selection. Test the published journey with an ordinary reader and representative library volume before rollout.

For errors or code changes, use [Maintenance](MAINTENANCE.md). The [HealthBC DSTdevFH note](../packages/dst-catalogue/HEALTHBC-LIBRARY-SETUP-1.0.0.9.md) records that site's specific configuration; [release/build/acceptance notes](../packages/dst-catalogue/RELEASE-1.0.0.9.md) retain the delivery history.
