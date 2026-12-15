import * as React from 'react';
import * as ReactDom from 'react-dom';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { IPropertyPaneConfiguration, PropertyPaneTextField } from '@microsoft/sp-property-pane';
import { cataloguePage, readBrowseSelection } from '../../shared/browse';
import { IBrowseSearchSettings, propertyFields } from '../../shared/browseSearch';
import { DstBrowseResults } from './components/DstBrowseResults';

interface IDstBrowseResultsWebPartProps extends IBrowseSearchSettings {
  detailsPageUrl: string;
}

export default class DstBrowseResultsWebPart extends BaseClientSideWebPart<IDstBrowseResultsWebPartProps> {
  private readonly onPageUrlChanged = (): void => this.render();

  protected async onInit(): Promise<void> {
    await super.onInit();
    this.context.dynamicDataProvider.registerPropertyChanged('PageContext', 'UrlData', this.onPageUrlChanged);
    window.addEventListener('popstate', this.onPageUrlChanged);
  }

  public render(): void {
    const webUrl = this.context.pageContext.web.absoluteUrl;
    const currentUrl = window.location.href;
    let content: React.ReactElement;
    try {
      content = <DstBrowseResults
        key={currentUrl}
        client={this.context.spHttpClient}
        webUrl={webUrl}
        settings={this.properties}
        selection={readBrowseSelection(currentUrl)}
        detailsPage={cataloguePage(webUrl, this.properties.detailsPageUrl || '', 'DST')}
      />;
    } catch (error) {
      content = <p role="alert">{(error as Error).message}</p>;
    }
    ReactDom.render(content, this.domElement);
  }

  protected onDispose(): void {
    this.context.dynamicDataProvider.unregisterPropertyChanged('PageContext', 'UrlData', this.onPageUrlChanged);
    window.removeEventListener('popstate', this.onPageUrlChanged);
    ReactDom.unmountComponentAtNode(this.domElement);
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return {
      pages: [{
        header: { description: 'Show FH DST Catalogue document sets from one library using the filter or sort in the page URL.' },
        groups: [
          {
            groupName: 'Catalogue and details page',
            groupFields: [
              PropertyPaneTextField('libraryId', { label: 'Catalogue library ID (GUID)' }),
              PropertyPaneTextField('detailsPageUrl', { label: 'DST details page URL', placeholder: 'SitePages/DST.aspx' }),
              PropertyPaneTextField('programTermSetId', { label: 'Impacted term set ID for label-only links' }),
              PropertyPaneTextField('typeTermSetId', { label: 'Type term set ID for label-only links' })
            ]
          },
          {
            groupName: 'SharePoint search managed properties',
            groupFields: propertyFields.map(([name, label]) => PropertyPaneTextField(name, { label }))
          }
        ]
      }]
    };
  }
}
