**Current implementation:** [Browse 1.0.0.9 — library-backed connector](RELEASE-1.0.0.9.md). The search-backed setup discussion below is historical; use the current guide for new configuration.

# Deployment ticket draft

Submit after the deployed-package acceptance checks in `RELEASE-1.0.0.8.md` pass. This draft does not establish production readiness.

**Subject:** Microsoft 365 - SharePoint - Update DST catalogue Browse Buttons package

Hello,

To support the Pulse migration, please update the existing **FraserHealth Pulse DST Catalogue Browse Buttons** solution in the HealthBC SharePoint App Catalogue to version **1.0.0.8**, using the attached `sl-pulse-dst-catalogue.sppkg`.

This update includes the Browse Buttons and its connector for the existing PnP Search Results web part. No PnP or Power Apps Query Bridge package update is required.

For App Availability, please select **Only enable this app**. The app will be installed or upgraded only on the required Pulse sites.

The ticketing system does not support `.sppkg` files, so the package is provided in a ZIP. Please extract and deploy the included `.sppkg`. The accompanying template and setup guide are for page configuration.

Please contact me at user-f5e08bed@example.org if assistance is required.

Thank you.
