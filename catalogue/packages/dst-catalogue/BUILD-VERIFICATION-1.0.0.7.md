# Build verification — 1.0.0.7

Built 17 November 2026 as a **test deployment candidate**. Tenant acceptance is still required; follow `RELEASE-1.0.0.7.md`.

- Source: `feature/dst-catalogue-browse`, including its current uncommitted changes. All 43 copied build inputs were checked against the source after the build; their hashes are in `BUILD-INPUTS-SHA256.json` in the handoff.
- Environment: Node 22.14.0, npm 10.9.2; existing locked project dependencies reused from an isolated build directory.
- Production build and Jest: **26 passed, 0 failed**, four suites; exit code 0.
- Local compatibility: actual HealthBC PnP 4.23.3 discovery/lifecycle and template extraction/rendering checks passed; exit code 0. Includes 13 populated rows, pagination, escaping and missing business IDs.
- SPFx production packaging: passed; exit code 0.
- One lint warning: `searchFailure.ts` accepts `string | null` because the browser's `Headers.get()` can return null. It is a type-style warning, not a failed build or runtime test.

## Artifact

- File: `sl-pulse-dst-catalogue.sppkg`
- Solution version: **1.0.0.7**
- Component version: **0.0.8**
- Size: **33,212 bytes**
- SHA-256: `B0D2D71815CF357DEF2518E742565853B4A69B5DA51D3F3C376456648EF5DCB1`
- Existing solution and component IDs preserved; three unique component features, no feature/solution ID collision.
- Includes Browse Buttons, the PnP library and the retained experimental Browse Results component. Use existing PnP Search Results for this rollout.
- All four JavaScript assets embedded and referenced by packaged manifests. No localhost or test/HealthBC tenant URL found in the shipped JavaScript. Component asset URLs point to SharePoint's client-side asset library.
- `skipFeatureDeployment: false`; select **Only enable this app**.
- Previous local 1.0.0.6 artifact preserved under `sharepoint/solution/previous`. That earlier candidate is not a replacement for the currently deployed package's rollback copy.

No PnP, Query Bridge or Power App package was rebuilt or changed. No SharePoint action was performed by the assistant.

## Remaining acceptance

First-letter indexing, sortable title/date property settings, and deployed-page tests with localhost stopped are outstanding. A successful local build does not verify those tenant settings. Run the complete button → Browse results → details page → Power App journey before requesting production deployment.
