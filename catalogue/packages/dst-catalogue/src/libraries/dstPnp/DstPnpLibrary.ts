import { ServiceKey } from '@microsoft/sp-core-library';
import { DstBrowseDataSource } from './DstBrowseDataSource';

/** Public entry point discovered by PnP's extensibility-library loader. */
export class DstPnpLibrary {
  public getCustomDataSources(): { key: string; name: string; iconName: string; serviceKey: ServiceKey<DstBrowseDataSource> }[] {
    return [{ key: 'PulseDstCatalogueBrowse', name: 'DST catalogue browse', iconName: 'ViewList',
      serviceKey: ServiceKey.create<DstBrowseDataSource>('Pulse:DstCatalogueBrowse', DstBrowseDataSource) }];
  }
  public getCustomLayouts(): never[] { return []; }
  public getCustomWebComponents(): never[] { return []; }
  public getCustomSuggestionProviders(): never[] { return []; }
  public getCustomQueryModifiers(): never[] { return []; }
  public invokeCardAction(): void { /* No custom Adaptive Card actions. */ }
}
