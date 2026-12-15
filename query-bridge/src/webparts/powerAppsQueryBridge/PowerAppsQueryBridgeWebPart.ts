import { DisplayMode } from '@microsoft/sp-core-library';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { IPropertyPaneConfiguration, PropertyPaneTextField, PropertyPaneToggle } from '@microsoft/sp-property-pane';
import { IAppSettings, powerAppUrl } from '../../shared/urls';
import { AppFrame, parseFrameHeight } from '../../shared/AppFrame';

export interface IPowerAppsQueryBridgeProperties extends IAppSettings {
  frameTitle: string;
  height: number | string;
}

export default class PowerAppsQueryBridgeWebPart extends BaseClientSideWebPart<IPowerAppsQueryBridgeProperties> {
  private player: AppFrame | undefined;
  private readonly pageChanged = (): void => { this.render(); };

  protected async onInit(): Promise<void> {
    await super.onInit();
    // SharePoint's page environment reports query updates during in-page navigation.
    this.context.dynamicDataProvider.registerPropertyChanged('PageContext', 'UrlData', this.pageChanged);
    window.addEventListener('popstate', this.pageChanged);
  }

  public render(): void {
    if (!this.player) this.player = new AppFrame(this.domElement);
    if (this.displayMode === DisplayMode.Edit) {
      this.player.message('Power Apps query bridge: configure the app link and parameter names in this web part’s settings. Save the page to test the app.');
      return;
    }
    try {
      const url = powerAppUrl(this.properties, window.location.href);
      if (!url) {
        this.player.message('Select an item to view its details.');
      } else {
        this.player.show(url, this.properties.frameTitle, this.properties.height);
      }
    } catch (error) {
      this.player.message(error instanceof Error ? error.message : 'Unable to open the app. Check this web part’s settings.');
    }
  }

  protected onDispose(): void {
    this.context.dynamicDataProvider.unregisterPropertyChanged('PageContext', 'UrlData', this.pageChanged);
    window.removeEventListener('popstate', this.pageChanged);
    this.domElement.textContent = '';
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return { pages: [{ header: { description: 'The page parameter matches any capitalization. The app receives the parameter name exactly as entered here.' }, groups: [{
      groupName: 'App and parameter mapping',
      groupFields: [
        PropertyPaneTextField('appUrl', { label: 'Power App web link', description: 'Paste the complete apps.powerapps.com/play link, including the tenant and environment.' }),
        PropertyPaneTextField('pageParameter', { label: 'Page query parameter (e.g. dstID)' }),
        PropertyPaneTextField('appParameter', { label: 'Power App parameter (e.g. DSTID)' }),
        PropertyPaneToggle('numericId', { label: 'Require a positive whole-number ID', onText: 'Yes', offText: 'No' }),
        PropertyPaneTextField('frameTitle', { label: 'App frame title (accessibility)' }),
        PropertyPaneTextField('height', {
          label: 'App height in pixels',
          value: String(this.properties.height ?? 700),
          description: 'Enter a positive whole number of pixels, such as 723.',
          onGetErrorMessage: value => parseFrameHeight(value) === undefined ? 'Enter a whole number greater than 0.' : ''
        })
      ]
    }] }] };
  }
}
