# Pulse DST catalogue — package guide

Two packages support the current DST catalogue: **DST Catalogue Browse Buttons** and **Power Apps Query Bridge**. They share this repository but are built and deployed separately. The repository's `DSTPanelOpener` name comes from the original implementation.

## Current packages

| Package | Where its source lives | What it does | Build output |
| --- | --- | --- | --- |
| **DST Catalogue Browse Buttons** | **`main` → [packages/dst-catalogue](packages/dst-catalogue)** | Browse buttons and the included data-source connector for the existing PnP Search Results web part | `sl-pulse-dst-catalogue.sppkg` |
| **Power Apps Query Bridge** | **[`release/power-apps-query-bridge`](https://github.com/0DmytroPoliak0) → repository root** | Embeds the Power App on the DST details page and passes the selected business ID to it | `pulse-power-apps-query-bridge.sppkg` |

**“Power Apps Query String” is the bridge's earlier name/implementation.** Use Query Bridge for current work. It retains the earlier solution and web part IDs for upgrades.

The Browse connector ships inside the Browse Buttons package. PnP itself is an existing, separate installation; a Browse change does not require rebuilding PnP.

## How the page works

```mermaid
flowchart LR
    B["Browse Buttons"] -->|Selection in page URL| R["Browse page: PnP Results + Browse connector"]
    L["Catalogue library"] -->|Records and metadata| R
    R -->|Business ID in detail link| D["DST details page: Query Bridge"]
    D -->|Configured app parameter| A["Power App"]
```

The connector reads the library directly, applies the selected filter/sort and supplies rows to PnP. The HTML template controls the table's appearance. A saved library view and refinable search-property mappings are not used by this Browse implementation.

## Start here

| Task | Guide |
| --- | --- |
| Configure Browse Buttons, PnP and catalogue fields | [Browse setup](docs/BROWSE-SETUP.md) |
| Find the right source file, make a fix, test and release it | [Maintenance guide](docs/MAINTENANCE.md) |
| Build the Browse package | [Browse package README](packages/dst-catalogue/README.md) |
| Configure or deploy Query Bridge | [Query Bridge deployment guide](https://github.com/0DmytroPoliak0) |
| Review the Browse 1.0.0.9 build and acceptance record | [Build verification](packages/dst-catalogue/BUILD-VERIFICATION-1.0.0.9.md) · [Acceptance](packages/dst-catalogue/TEST-ACCEPTANCE-1.0.0.9.md) |

## Layout on `main`

```text
README.md                     Package map and starting points
docs/
  BROWSE-SETUP.md              Page settings and library fields
  MAINTENANCE.md               Fix locations, checks and deployment steps
packages/
  dst-catalogue/               Current Browse Buttons + included PnP connector
    src/                      TypeScript/React source and tests
    templates/                PnP custom HTML table
    config/                   SPFx build and solution configuration
  panel-opener/               Original popup implementation; reference only
```

Query Bridge's release branch has its own standalone `src/`, `config/` and `docs/` at the repository root. Use a separate checkout for that branch. Read package versions from its `config/package-solution.json` and `package.json`.

Build from the selected package's directory using Node.js **>=22.14 and <23**: `npm ci`, then `npm run build`. The Browse package output is under `packages/dst-catalogue/sharepoint/solution/`; Query Bridge's output is under `sharepoint/solution/` on its branch. The root `main` build script also builds the old Panel Opener, so use the package-specific instructions for current work.

Generated `.sppkg` files and build output are excluded from Git. The Browse table template is saved separately in the PnP web part; upgrading the app does not replace that HTML.

## Older implementations — reference only

| Implementation | Source | Why it is retained |
| --- | --- | --- |
| Panel Opener | [`main/packages/panel-opener`](packages/panel-opener) | Original library extension that opened a Power App in a popup |
| Page Opener | [`feature/powerapps-query-string-webpart/packages/dst-page-opener`](https://github.com/0DmytroPoliak0) | Redirecting library-link alternative, replaced in the selected rollout by calculated-column navigation |
| Power Apps Query String | [`feature/powerapps-query-string-webpart/packages/powerapps-query-string`](https://github.com/0DmytroPoliak0) | Predecessor of the current Query Bridge |

The additional `dstBrowseResults` web part and search-backed helpers inside the Browse package are earlier approaches retained for compatibility/history. The selected Browse page uses **PnP Search Results + the included library-backed connector**. Older package notes document that investigation; use the guides above for current work.
