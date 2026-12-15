# SharePoint Document Catalogue and Power Apps Query Bridge

SPFx tools for SharePoint document catalogue browsing, large-library pagination, a details panel, and passing SharePoint page query parameters into a Power Apps canvas app.

**Built with** TypeScript, SharePoint Framework (SPFx), PnPjs, Power Apps.

## Start here

- Start with the [catalogue packages](catalogue/packages/) for a document-library catalogue and details panel. Browse mode includes a continuation-based fallback for large lists that hit the SharePoint list view threshold.
- See the [Power Apps Query Bridge](query-bridge/README.md) for an SPFx web part that passes approved SharePoint page query parameters to an embedded canvas app. The iframe tests cover clipboard permissions.

This source snapshot uses example environment settings. Supply the development tenant and app registration required by the project. Review deployment scripts in a test environment and use preview or inventory modes where available.

## Source folders

- [catalogue](catalogue/)
- [query-bridge](query-bridge/)

## Related projects

- [SharePoint developer workstation](https://github.com/0DmytroPoliak0/sharepoint-dev-workstation)
