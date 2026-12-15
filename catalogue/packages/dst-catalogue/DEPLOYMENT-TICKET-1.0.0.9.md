# Production deployment ticket draft

FHA test-tenant functional testing was reported as passed by Dmytro on 17 November 2026, including correct detail/Power App links. This requests App Catalogue distribution for a controlled rollout. Ordinary-reader access, representative library volume and page cleanup remain live-rollout checks; this draft does not claim they have already passed.

**Subject:** Microsoft 365 - SharePoint - Update DST catalogue Browse Buttons to 1.0.0.9

Hello,

Please update the existing **FraserHealth Pulse DST Catalogue Browse Buttons** solution in the HealthBC SharePoint App Catalogue to **1.0.0.9**, using the attached **sl-pulse-dst-catalogue.sppkg**.

This release includes the Browse Buttons and its library-backed connector for our existing PnP Search Results web part. It reads and sorts the actual catalogue columns without requiring new refinable search-property mappings. No PnP or Power Apps Query Bridge package update is required. The solution and component IDs are unchanged.

The production build passed 39 local tests and the existing HealthBC PnP compatibility checks. Functional testing of the installed package in the FHA test tenant has also been reported as successful, including opening the correct records.

For App Availability, please select **Only enable this app**. We will install/upgrade the app and apply the page settings on the agreed target sites after deployment. Existing deployments must be upgraded on each required site; an App Catalogue upload alone does not upgrade them.

Our initial HealthBC validation site is **https://example.sharepoint.com/sites/sample-be7e86b8 We will confirm its configuration, ordinary-reader access and representative catalogue behavior before live rollout. This request does not select a new live target or request tenant-wide installation.

The package is supplied in a ZIP because the ticketing system does not support .sppkg files. Please extract and deploy the included .sppkg. The accompanying setup guide and template are for page configuration.

Please retain the previously deployed Browse package for rollback. Rollback must also restore the corresponding earlier PnP source/page settings; the new library field names differ from the previous search-property settings.

Please contact me at user-f5e08bed@example.org if assistance is required.

Thank you.
