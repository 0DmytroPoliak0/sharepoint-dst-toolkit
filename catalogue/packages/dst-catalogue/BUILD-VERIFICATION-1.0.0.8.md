# Build verification — 1.0.0.8

Built 17 November 2026 as a **test deployment candidate**. Follow `RELEASE-1.0.0.8.md`; remaining search configuration and tenant acceptance are not established by a local build.

- Production build and Jest: **27 passed, 0 failed**, four suites; exit code 0.
- New regression check: readers receive no setup notices; authors do receive them; changing edit mode does not change returned item links or the search request.
- Compatibility against actual local HealthBC PnP 4.23.3 discovery/lifecycle and template extraction/rendering passed; exit code 0. Includes populated 13-row table, escaping, missing-ID behavior and pagination values.
- Production SPFx packaging passed; exit code 0.
- Existing lint warning remains: the service-error helper describes the browser API's nullable `Headers.get()` return with `string | null`. No runtime failure or failed test.
- All copied build inputs checked against the source; hashes supplied as `BUILD-INPUTS-SHA256.json`.

## Artifact

- `sl-pulse-dst-catalogue.sppkg`
- Solution version **1.0.0.8**; component version **0.0.9**.
- Size **33,332 bytes**.
- SHA-256: `599E3ACADC75160FCAFA66699AD839BB9DAC717DF7632C6D8DDC876721E8BC6B`.
- Solution/component IDs unchanged; three unique component features with no solution/feature collision.
- All four referenced JavaScript assets embedded. No localhost or FHA test/HealthBC tenant URL found in shipped JavaScript. Asset bases point to SharePoint's client-side asset library.
- Compiled library inspected: setup notices guarded by `editMode`; prior OData, error-detail and DocId-sort fixes retained.
- `skipFeatureDeployment: false`; select **Only enable this app** and upgrade only required sites.
- Template unchanged from the 1.0.0.7 handoff. Existing working custom template can be retained.

Only the Browse package was built. No PnP or Query Bridge package changed, no preview server was stopped, and no SharePoint action was performed by the assistant.
