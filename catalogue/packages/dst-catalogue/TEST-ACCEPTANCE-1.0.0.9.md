# Deployed Browse 1.0.0.9 acceptance status

This status note follows the user's test-tenant redeployment. It does not change the delivered package, ZIP or build verification.

## HealthBC rollout, 18 November 2026

Dmytro reports 1.0.0.9 deployed in the HealthBC tenant and confirms the existing DSTdevFH Browse page as the configuration target. App Catalogue deployment is user-reported complete; the site-app upgrade state and page configuration have not yet been observed. Follow HEALTHBC-LIBRARY-SETUP-1.0.0.9.md. Initial target-site data/reader/volume checks remain pending; do not request another PnP/package deployment or new managed properties as a default setup step.

## Functional acceptance reported

On 17 November 2026, Dmytro reported that he had tested everything and it works correctly, including opening the correct links. Earlier he reported that the button selections filter correctly, including J. Record the functional journey as **passed by user report**, not as an independent assistant-run tenant test.

The latest screenshot, codex-clipboard-d5263e92-5a3b-402c-ba42-f793ffb32e20.png, shows the published normal Browse URL in Released mode, the correct dynamic heading, 11 results, and a dated record above blank-date records. It also shows the remaining static Audiology heading and gray mockup placeholders. Those are page content, not a reason to rebuild the package.

## Observed in the deployed screenshot

Evidence: codex-clipboard-5842de94-2c35-4c36-8696-b3d9385f7d9e.png.

- The normal test Browse URL is in edit mode, without localhost or debug-manifest parameters.
- The new library-field labels and content-type setting are present.
- All mode shows 11 results, with visible titles in alphabetical order and clickable titles.
- Visible settings are correct: catalogue, FH DST Catalogue, blank default details page, Title display/sort, FHDSTID business ID, FHDSTFirstLetter and FHDSTImpacted.
- The screenshot does not establish the destination of a clicked link, both date orders, taxonomy filtering, cross-page ordering, ordinary-reader access or representative-volume behavior.
- The yellow disconnected-web-part advisory does not require a dynamic connection for this URL-driven source.

## Next action

Prepare the HealthBC App Catalogue deployment request using the **same 1.0.0.9 binary**. Finish page cleanup and confirm ordinary-reader access and representative library volume before live rollout. Do not repeat the completed functional checks unless a defect or configuration change warrants it. No new search properties or PnP package change are required.

| Check | Expected result | Status |
| --- | --- | --- |
| Browse selections, ordering and paging | One saved configuration supports the full functional journey; selecting another browse choice replaces the previous one. Simultaneous AND filters are not part of this design. | Passed by user's overall functional-test report |
| Detail link | A selected title opens its corresponding business-ID record in the details page/Power App. | Explicitly confirmed by user |
| Released view | Published Released mode has its dynamic heading and dated records ahead of blank dates. | Also observed in latest screenshot |
| Ordinary reader | Published All, Type and Program work for a reader; no admin-only dependency is assumed. | Not separately confirmed; retain as a rollout check |
| Representative library volume | Counts, page navigation and filtering/ordering work against realistic library volume, including nested contents. Local simulated 1205-record tests do not establish tenant threshold behavior. | Pending before live rollout |
| Page cleanup | Remove remaining mockup text/placeholders and install the actual Browse Buttons where required by the agreed layout. | Pending |

The binary is the intended production implementation, built in production mode and locally verified (39 tests and the real PnP compatibility path). FHA functional acceptance is now user-reported as passed. The deployment request can proceed while the remaining live-rollout checks are completed. Initial HealthBC validation remains the known DSTdevFH development site; no new live target has been chosen. Another rebuild is only needed if a defect/change is identified. Keep the target site's actual column/content-type configuration and scale considerations in RELEASE-1.0.0.9.md.
