jest.mock('@microsoft/sp-core-library', () => ({ DisplayMode: { Read: 1, Edit: 2 } }));
jest.mock('@microsoft/sp-webpart-base', () => ({ BaseClientSideWebPart: class { public onInit(): Promise<void> { return Promise.resolve(); } } }));
jest.mock('@microsoft/sp-property-pane', () => ({
  PropertyPaneTextField: (targetProperty: string, properties: unknown) => ({ targetProperty, properties }),
  PropertyPaneToggle: (targetProperty: string, properties: unknown) => ({ targetProperty, properties })
}));

import type { IPropertyPaneConfiguration, IPropertyPaneGroup, IPropertyPaneTextFieldProps } from '@microsoft/sp-property-pane';
import PowerAppsQueryBridgeWebPart, { IPowerAppsQueryBridgeProperties } from './PowerAppsQueryBridgeWebPart';

class TestWebPart extends PowerAppsQueryBridgeWebPart {
  public initialize(): Promise<void> { return this.onInit(); }
  public disposeTest(): void { this.onDispose(); }
  public settingsTest(): IPropertyPaneConfiguration {
    return this.getPropertyPaneConfiguration();
  }
}

describe('SharePoint page query navigation', () => {
  it('edits a saved numeric height through the text field and resizes the running app', () => {
    const root = document.createElement('div');
    const properties: IPowerAppsQueryBridgeProperties = {
      appUrl: 'https://apps.powerapps.com/play/app?tenantId=test',
      pageParameter: 'dstID', appParameter: 'DSTID', numericId: true, height: 850, frameTitle: 'DST'
    };
    const part = new TestWebPart();
    Object.defineProperties(part, {
      domElement: { value: root }, displayMode: { value: 1 }, properties: { value: properties }
    });
    const group = part.settingsTest().pages[0].groups[0] as IPropertyPaneGroup;
    const height = group.groupFields.find(field => field.targetProperty === 'height')?.properties as IPropertyPaneTextFieldProps;
    expect(height.value).toBe('850');
    expect(height.onGetErrorMessage?.('723')).toBe('');
    expect(height.onGetErrorMessage?.('1801')).toBe('');
    expect(height.onGetErrorMessage?.('0')).toBe('Enter a whole number greater than 0.');
    expect(height.onGetErrorMessage?.('text')).toBe('Enter a whole number greater than 0.');
    window.history.replaceState({}, '', '/SitePages/DST.aspx?dstid=3');
    part.render();
    const frame = root.querySelector('iframe');
    expect(frame?.style.height).toBe('850px');
    properties.height = '723';
    part.render();
    expect(root.querySelector('iframe')).toBe(frame);
    expect(frame?.style.height).toBe('723px');
    expect(frame?.src).toContain('DSTID=3');
  });
  it('responds to page query changes and Back/Forward events, then unsubscribes', async () => {
    const root = document.createElement('div');
    const provider = {
      registerPropertyChanged: jest.fn<void, [string, string, () => void]>(),
      unregisterPropertyChanged: jest.fn<void, [string, string, () => void]>()
    };
    const part = new TestWebPart();
    Object.defineProperties(part, {
      context: { value: { dynamicDataProvider: provider } },
      domElement: { value: root },
      displayMode: { value: 1 },
      properties: { value: {
        appUrl: 'https://apps.powerapps.com/play/app?tenantId=test',
        pageParameter: 'dstID', appParameter: 'DSTID', numericId: true, height: 700, frameTitle: 'DST'
      } }
    });
    window.history.replaceState({}, '', '/SitePages/DST.aspx?dstID=3');
    await part.initialize();
    part.render();
    expect(root.querySelector('iframe')?.src).toContain('DSTID=3');
    expect(provider.registerPropertyChanged.mock.calls[0].slice(0, 2)).toEqual(['PageContext', 'UrlData']);
    const notify = provider.registerPropertyChanged.mock.calls[0][2];
    window.history.replaceState({}, '', '/SitePages/DST.aspx?dstid=6');
    notify();
    expect(root.querySelector('iframe')?.src).toContain('DSTID=6');
    const second = root.querySelector('iframe');
    notify();
    expect(root.querySelector('iframe')).toBe(second);
    window.history.replaceState({}, '', '/SitePages/DST.aspx?DSTID=3');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(root.querySelector('iframe')?.src).toContain('DSTID=3');
    window.history.replaceState({}, '', '/SitePages/DST.aspx');
    notify();
    expect(root.querySelector('iframe')).toBeNull();
    part.disposeTest();
    expect(provider.unregisterPropertyChanged).toHaveBeenCalledWith('PageContext', 'UrlData', notify);
    window.history.replaceState({}, '', '/SitePages/DST.aspx?dstID=6');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(root.textContent).toBe('');
  });
});
