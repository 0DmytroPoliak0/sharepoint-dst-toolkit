**Current implementation:** [Browse 1.0.0.9 — library-backed connector](RELEASE-1.0.0.9.md). The search-backed setup discussion below is historical; use the current guide for new configuration.

# Message for Jen

The Browse Buttons now work with our existing PnP Search Results through a small connector included in the Browse Buttons package. The connector reads the selected filter from the page URL and returns the matching DSTs to PnP. Clicking a result opens the correct record through the Power Apps Query Bridge.

We used this approach to keep the existing PnP package unchanged. Only the Browse Buttons package needs an update; PnP needs page configuration only.

The connector now loads on the normal test page and displays results; links work after using the test tenant’s existing business-ID search property. Version 1.0.0.8 hides setup notices from readers. Alphabetical/date sorting still needs its search-property settings, followed by the final button-to-Power-App checks before the production request.

The current connector uses SharePoint Search. Our inventory has not established suitable existing sortable properties for the catalogue title and both dates. One supported route is to reserve and document one unused RefinableString and two RefinableDate properties for those values. Creating new custom managed properties does not provide sorting, and aliases would still use the underlying refinable slots.

There is an alternative: change our connector to query the catalogue library directly and sort its actual title/date columns. That avoids these new search mappings for Browse and keeps the existing PnP package unchanged, but requires further connector implementation, a new Browse package and another integrated test pass, including taxonomy filters, counts, paging and reader access. It has not been implemented in 1.0.0.8. Refinable properties are therefore the smaller change for the current design, not the only possible approach. The choice remains open; this draft does not state that either approach has been approved or that production acceptance is complete.
