# Test the two independent packages

Run terminal commands from the repository root in PowerShell 7 with PnP.PowerShell. Test the page web part first, then our redirecting Panel Opener. PnP configuration belongs to its owning team.

## 1. Install the page web part

```powershell
$testSite = 'https://example.sharepoint.com/sites/sample-8ae6ff30'
Connect-PnPOnline -Url $testSite -Interactive -ClientId '00000000-0000-0000-0000-000000000000'
$webPartApp = Add-PnPApp -Path '.\packages\powerapps-query-string\sharepoint\solution\pulse-powerapps-query-string.sppkg' -Scope Tenant -Overwrite -Publish -SkipFeatureDeployment:$false -ErrorAction Stop
$webPartApp | Format-List Id,Title,AppCatalogVersion,InstalledVersion
Install-PnPApp -Identity $webPartApp.Id -Scope Tenant -Wait -ErrorAction Stop
```

Expected version: **1.0.0.1**. If you already installed the earlier combined 1.0.0.0 prototype on this site, use `Update-PnPApp -Identity $webPartApp.Id -Scope Tenant -ErrorAction Stop` instead of the last Install command. Complete that update before installing the separated Page Opener. Use the returned catalogue ID, not the old popup app's ID.

## 2. Prove the page-to-app connection

1. Edit `SitePages/DST.aspx`. Add **Power Apps query string** in an ordinary page section. Retain Jen's existing comparison web parts until review.
2. Paste this app link in the new web part settings:

```text
https://apps.powerapps.com/play/e/default-4d60c106-a759-5b25-9548-24e8ff9da5c3/a/c8c9cc18-8587-5054-8f47-0e6c17142262?tenantId=4d60c106-a759-5b25-9548-24e8ff9da5c3
```

3. Keep page parameter **dstID**, app parameter **DSTID**, and numeric validation on. Set the height and save/publish the test page. Edit mode displays instructions instead of loading the app.
4. Open [the page with ID 3](https://example.sharepoint.com/sites/sample-8ae6ff30/SitePages/DST.aspx). Expect **DSTID received: 3**. Change to `?dstID=6`; expect **DSTID received: 6**. Test refresh and Back/Forward.
5. Without a query, expect a choose-a-DST message. With `?dstID=abc`, expect an ID error and no stale app. Use ordinary page URLs without localhost/debug parameters.

The test app echoes `"DSTID received: " & Coalesce(Param("DSTID"), "(missing)")`. This tests parameter passing. A later test must verify the real app's lookup using FHDSTID and its missing/inaccessible-record handling.

## 3. Install our redirecting Panel Opener

After the page test passes, continue in the same session:

```powershell
$openerApp = Add-PnPApp -Path '.\packages\dst-page-opener\sharepoint\solution\pulse-dst-page-opener.sppkg' -Scope Tenant -Overwrite -Publish -SkipFeatureDeployment:$false -ErrorAction Stop
$openerApp | Format-List Id,Title,AppCatalogVersion,InstalledVersion
Install-PnPApp -Identity $openerApp.Id -Scope Tenant -Wait -ErrorAction Stop
```

Expected title/version: **FraserHealth Pulse DST Catalogue Page Opener / 1.0.0.0**. This has its own solution/catalogue identity. Subsequent versions use Update once installed.

## 4. Bind the library column and test its links

```powershell
.\packages\dst-page-opener\scripts\Configure-DstPageLink.ps1 -SiteUrl $testSite -List 'DST catalogue' -DetailsPageUrl "$testSite/SitePages/DST.aspx" -WhatIf
.\packages\dst-page-opener\scripts\Configure-DstPageLink.ps1 -SiteUrl $testSite -List 'DST catalogue' -DetailsPageUrl "$testSite/SitePages/DST.aspx"
```

The default creates `DSTPageLink` and adds it plus FHDSTID to the existing default view. It preserves the original popup column, creates no new view and populates no item values. Other views using the customizer must also include FHDSTID.

Refresh the library. Click a name under DSTPageLink. Expect navigation to `DST.aspx?dstID=<that row's FHDSTID>` and the same ID inside the app. Repeat for the second item. Verify one item whose FHDSTID differs from its built-in SharePoint ID.

The script prints a backup path. Restore with:

```powershell
.\packages\dst-page-opener\scripts\Restore-DstPageLink.ps1 -BackupFile 'FULL-PATH-TO-THE-PRINTED-BACKUP.json'
```

Restore retains a newly created empty column, detaches it and restores the old view fields. Review intervening view edits before restoring an older snapshot.

## 5. Check scope and reader experience

```powershell
Get-PnPApp -Identity $webPartApp.Id -Scope Tenant | Format-List Title,AppCatalogVersion,InstalledVersion
Get-PnPApp -Identity $openerApp.Id -Scope Tenant | Format-List Title,AppCatalogVersion,InstalledVersion
foreach ($catalogueId in @($webPartApp.Id, $openerApp.Id)) {
    Invoke-PnPSPRestMethod -Url "/_api/web/tenantappcatalog/AvailableApps/GetById('$catalogueId')" -Method Get |
        Format-List SkipDeploymentFeature,IsPackageDefaultSkipFeatureDeployment
}
```

Both skip flags must be false for both packages. Test ordinary Edge with a non-owner reader and a return visit; record sign-in behavior for Jen. InPrivate is a separate diagnostic. The custom host does not bypass Power Apps sharing, licensing, storage rules or tenant policies. Its new-tab link preserves the ID if embedded sign-in is blocked.

The two packages communicate through the page URL. PnP setup is separate; `docs/reference/dst-results.html` retains the earlier optional example. Production handoff follows successful page/library testing, acceptable reader authentication and validation of the real app's lookup/display.
