# Power Apps query bridge — deployment

## Package to hand over

- File: `pulse-power-apps-query-bridge.sppkg`, built under `sharepoint/solution/`.
- App catalogue title: **FraserHealth Pulse Power Apps Query Bridge**.
- Web part title: **Power Apps query bridge**.
- Solution version **1.0.0.5**, component version **1.0.4**.
- Solution/product ID: `10fe7ebb-c053-4a11-8c58-881074dcfe5e`.

This package deploys the Query Bridge on the DST detail page. Browse Buttons and Browse Results ship in `sl-pulse-dst-catalogue.sppkg` from `feature/dst-catalogue-browse`. Jen’s calculated column provides the detail links in library views and replaces the legacy DST Panel Opener in the catalogue rollout.

## Upload and install

Use the production team's normal app-catalog deployment process. Upload the package, deploy it with **all-sites availability disabled**, and install it on the intended site. The package includes its own client-side assets; it does not use localhost or an external custom asset host.

PowerShell alternative, from this branch's repository root, using the operator's approved PnP/Entra connection:

```powershell
$siteUrl = 'https://example.sharepoint.com/sites/sample-297df15c'
$clientId = 'YOUR-APPROVED-PNP-CLIENT-ID'
Connect-PnPOnline -Url $siteUrl -Interactive -ClientId $clientId -ErrorAction Stop

$app = Add-PnPApp -Path '.\sharepoint\solution\pulse-power-apps-query-bridge.sppkg' -Scope Tenant -Overwrite -Publish -SkipFeatureDeployment:$false -ErrorAction Stop
$app | Format-List Id,Title,AppCatalogVersion,InstalledVersion
```

For the first installation on that site:

```powershell
Install-PnPApp -Identity $app.Id -Scope Tenant -Wait -ErrorAction Stop
```

For an existing installation, including an upgrade from the earlier **Power Apps query string** version, use this instead:

```powershell
Update-PnPApp -Identity $app.Id -Scope Tenant -ErrorAction Stop
```

Use the catalogue item ID returned in `$app.Id`; it can differ between tenants. Do not substitute the ID of a DST Panel Opener app. The solution, feature and web part IDs are retained, as are saved property names, so existing page configurations can continue through the upgrade.

Verify:

```powershell
Get-PnPApp -Identity $app.Id -Scope Tenant |
    Format-List Title,AppCatalogVersion,InstalledVersion

Invoke-PnPSPRestMethod -Url "/_api/web/tenantappcatalog/AvailableApps/GetById('$($app.Id)')" -Method Get -ErrorAction Stop |
    Format-List SkipDeploymentFeature,IsPackageDefaultSkipFeatureDeployment
```

Expect catalogue and installed version **1.0.0.5**, with both skip flags false. An existing page may need a full browser refresh after an upgrade.

## Configure the destination page

1. Edit the selected SharePoint page and add **Power Apps query bridge**. For an existing instance, verify its properties after the app upgrade.
2. Set **Power App web link** to the real production app's complete play URL. The package intentionally has no preset app link.
3. Set the page parameter and app parameter using the names agreed with the link source and the app. The bridge matches the page parameter regardless of capitalization. Enter the app parameter exactly as it appears in the app's `Param()` formula.
4. Keep positive whole-number validation enabled for numeric DST IDs. Turn it off for a different app that expects text values.
5. Set the frame title and enter a positive whole-number height in pixels, such as 723. The default is 700. Existing numeric heights carry through the upgrade. Save/publish the page. The editor displays setup instructions, and the player loads in published/read mode.

The page author controls the app URL and mapping. Other page query values are not forwarded automatically. The app receives the parameter as text through `Param("DSTID")`; the real app performs its own lookup using the business FHDSTID.

## Validate the release

First update the existing test-site installation and confirm that its saved properties still work.

Complete the [clipboard test in the signed-in test tenant](CLIPBOARD-VERIFICATION.md#test-tenant-acceptance) before production rollout.

On the target site:

- Follow two calculated-column links with different known FHDSTID values. Confirm the destination URL and app record correspond to each ID.
- Open the same DST with `dstID`, `dstid` and `DSTID` in the page URL. Confirm that each link opens the same record.
- Confirm an existing page retains its saved height. Enter a height such as 723, publish, refresh and check that exact height is applied. Invalid input should show a validation message in the settings.
- Refresh a direct bookmark, then test Back/Forward and another item selection.
- With numeric validation enabled, a missing/invalid ID must not leave the previous record visible.
- Confirm the intended page/app access and sign-in experience with an ordinary reader, including a return visit. App sharing, licensing, browser storage rules and tenant authentication policies still apply.
- Confirm the package works without debug parameters and with all-sites deployment disabled.

The query bridge does not look up catalogue items or replace the real app's record-access checks. It passes the configured parameter into the app.

## Recovery and source

For a page-level issue, remove the query bridge instance or restore the prior page version using the production team's normal process. Keep the previous package and page-property record. A code rollback can be built from the previous source with a higher package version for a normal app upgrade; coordinate that with the deployment team rather than assuming a package downgrade.

Source branch: **release/power-apps-query-bridge**. The repository's main README points to this branch and to the preserved DST implementations. Build changes here with `npm ci` and `npm run build`; there are no dependencies on another solution directory.
