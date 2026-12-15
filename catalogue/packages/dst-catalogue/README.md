# DST Catalogue Browse Buttons

This is the current **Browse Buttons** package, maintained on `main`. It includes the **DST catalogue browse** connector used by the existing PnP Search Results web part. Current solution version: **1.0.0.9**.

| Need to… | Open |
| --- | --- |
| Configure a Browse page | [Browse setup](../../docs/BROWSE-SETUP.md) |
| Find the code for a fix, test it or release it | [Maintenance](../../docs/MAINTENANCE.md) |
| Find Query Bridge or an older implementation | [Repository package map](../../README.md) |
| Review build and deployment history | [1.0.0.9 release](RELEASE-1.0.0.9.md), [build verification](BUILD-VERIFICATION-1.0.0.9.md), [acceptance](TEST-ACCEPTANCE-1.0.0.9.md) |

## Build this package

From this directory, with Node.js **>=22.14 and <23**:

```powershell
npm ci
npm run build
```

Output: `sharepoint/solution/sl-pulse-dst-catalogue.sppkg`. The build runs TypeScript, lint, tests, production bundling and packaging. Generated output is excluded from Git.

## Source map

| Path | Purpose |
| --- | --- |
| `src/webparts/dstCatalogue/` | Browse Buttons UI and page properties |
| `src/libraries/dstPnp/` | Included PnP extension; `libraryBrowse.ts` implements the active library-backed source |
| `src/shared/` | URL contract, taxonomy options, theme and shared metadata/link helpers |
| `templates/dst-pnp-results.html` | PnP's saved custom table: columns, wrapping and date display |
| `config/` | SPFx build and solution configuration |
| `scripts/Test-DstPnpContract.cjs` | Offline compatibility check against the HealthBC PnP source |
| `src/webparts/dstBrowseResults/` | Earlier standalone results implementation; not selected for the current page |

The other Markdown files in this folder preserve investigation, release and site-specific notes. Use the setup and maintenance links above for current instructions. A template-only change is applied through PnP's HTML editor; it does not require another app package deployment.
