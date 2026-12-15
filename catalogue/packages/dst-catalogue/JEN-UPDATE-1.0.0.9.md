# Message for Jen — library-backed Browse

We have changed the Browse connector to read the DST catalogue library directly. This avoids allocating RefinableString or RefinableDate search properties for Browse and lets us filter and sort the actual catalogue columns without waiting for search reindexing.

The existing PnP Search Results web part still displays the table, and the Browse Buttons and detail links keep the same user flow. The connector is included in our Browse Buttons package, so only that package needs to be updated. We do not need to modify or redeploy PnP or the Power Apps Query Bridge.

The connector preserves the catalogue content-type restriction, filters taxonomy selections by term ID, and sorts before selecting a result page. Version 1.0.0.9 passed 39 local tests and the existing HealthBC PnP compatibility checks. I have also tested the installed package in the FHA test tenant and the browse choices and correct record links are working.

The next step is the HealthBC App Catalogue deployment request for the same package. We will finish the page cleanup and confirm ordinary-reader access and behavior with the full catalogue on the HealthBC development site before live rollout. No further rebuild is planned unless that validation identifies a defect.

This is a draft for Dmytro to send; it has not been sent by the assistant.
