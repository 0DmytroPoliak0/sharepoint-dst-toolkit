# Build verification — 1.0.0.9

Built 17 November 2026 as a test deployment candidate. Solution 1.0.0.9; components 0.0.10. The remaining deployed-package acceptance is in RELEASE-1.0.0.9.md.

- Production SPFx build and Jest: **39 passed, 0 failed**, five suites, exit code 0; no build/lint warnings.
- **14 library-backed checks** cover all browse modes together; a 1205-record catalogue crossing a service batch and multiple display pages; exact snapshot counts; document-set scope; unrelated documents; simulated permission trimming; same-label/different-GUID taxonomy terms; multi-value Program selections; date order and blank dates; missing business IDs; cache invalidation/expiry; empty/repeated continuation pages; concurrent selection changes; service errors and explicit record limits.
- Existing Browse Buttons, URL parsing and theme checks passed. Legacy search-helper regressions remain covered but are not the active data-source backend.
- Compatibility against actual local **HealthBC PnP 4.23.3** discovery, lifecycle validation and HTML extraction/rendering passed. The actual new data source was driven with simulated library responses through the actual PnP template: 13 populated rows, dates, total count and correct business-ID links.
- Production packaging passed, exit code 0. All **45** copied build inputs matched the source; the hash manifest is included.
- The table template is byte-identical to the delivered 1.0.0.8 template. Keep the working page template.
- Solution, component and three unique feature IDs are preserved. None of the feature IDs equals the solution ID.
- Exactly four referenced JavaScript assets are embedded; unused intermediate build assets were excluded before the final package.
- The active compiled library contains the direct library API path and does not contain the SharePoint Search query endpoint.
- No localhost/debug server URL or FHA test/HealthBC tenant host was found in shipped JavaScript. The standard SPFx isServedFromLocalhost status identifier is not a server URL.
- Build and packaging ran in an isolated directory using existing dependencies. The user's preview server was not stopped. No PnP or Query Bridge package/source was modified.
- No assistant tool accessed or changed SharePoint. The API responses in the integration checks are simulated; actual reader permissions, tenant API responses, library volume and the complete deployed journey remain to be accepted.

## Artifact

- Package: sl-pulse-dst-catalogue.sppkg
- Size: **37353 bytes**
- SHA-256: **81291F08159BF58E268B2C998E23FEE7E46C83CF70F1B4A11129608501AFDED6**
- Active library asset: dst-pnp-library_bb64d047f34b28db270d.js
- App availability: **Only enable this app**; skipFeatureDeployment remains false.

The previous 1.0.0.8 package is preserved for rollback. Restoring its corresponding earlier page/source settings is also required. This report does not authorize or establish production deployment.
