import { ServiceScope } from '@microsoft/sp-core-library';
import { IPropertyPaneGroup, PropertyPaneTextField } from '@microsoft/sp-property-pane';
import type { WebPartContext } from '@microsoft/sp-webpart-base';
import { ILibrarySettings, LibraryBrowseClient, librarySettings } from './libraryBrowse';

interface IDataContext { pageNumber: number; itemsCountPerPage: number; }
interface IData { items: Record<string, string>[]; [key: string]: unknown; }

/** Same public PnP contract and registration; all Browse data now comes from the catalogue library. */
export class DstBrowseDataSource {
  public properties!: ILibrarySettings;
  public context!: WebPartContext;
  public editMode = false;
  public render!: () => void;
  public serviceKeys: unknown;
  private total = 0;
  private requestNumber = 0;
  private client?: LibraryBrowseClient;
  private latest?: Promise<IData>;

  public constructor(_scope: ServiceScope) { /* PnP supplies the context and saved source properties. */ }
  public onInit(): void {
    this.properties = this.properties || {} as ILibrarySettings;
    Object.assign(this.properties, librarySettings(this.properties));
  }
  public getData(dataContext?: IDataContext): Promise<IData> {
    const requestNumber = ++this.requestNumber;
    this.total = 0;
    const webUrl = this.context.pageContext.web.absoluteUrl;
    this.client = this.client || new LibraryBrowseClient(this.context.spHttpClient, webUrl, this.context.pageContext.site?.absoluteUrl || webUrl);
    const settings = librarySettings(this.properties);
    const pageUrl = window.location.href;
    const work = async (): Promise<IData> => {
      try {
        const result = await (this.client as LibraryBrowseClient).page(pageUrl, settings,
          dataContext?.pageNumber ?? 1, dataContext?.itemsCountPerPage ?? 50);
        // A slower previous selection must not overwrite the latest selection's rows or count.
        if (requestNumber !== this.requestNumber && this.latest) return this.latest;
        this.total = result.total;
        return { items: result.items, filters: [], browseHeading: result.heading,
          browseWarnings: this.editMode ? result.warnings : [], queryModification: { source: 'catalogue library' } };
      } catch (error) {
        if (requestNumber !== this.requestNumber && this.latest) return this.latest;
        this.total = 0;
        throw error;
      }
    };
    this.latest = work();
    return this.latest;
  }
  public getPropertyPaneGroupsConfiguration(): IPropertyPaneGroup[] {
    const field = (key: keyof ILibrarySettings, label: string, description?: string): ReturnType<typeof PropertyPaneTextField> =>
      PropertyPaneTextField('dataSourceProperties.' + key, { label, description });
    return [{ groupName: 'DST catalogue browse — library fields', groupFields: [
      field('libraryUrl', 'Catalogue library URL', 'Relative to this site, or an absolute URL within this site.'),
      field('contentType', 'Catalogue content type name or ID', 'Defaults to FH DST Catalogue. The connector resolves the content type from this library.'),
      field('detailsPageUrl', 'DST details page URL', 'Leave blank for this site’s SitePages/DST.aspx.'),
      field('titleProperty', 'Display title field', 'Use library column internal names below, not search managed properties.'),
      field('titleSortProperty', 'Title sort field', 'A single-line text column, normally Title. Ordering applies across all result pages.'),
      field('idProperty', 'Business ID field', 'Normally FHDSTID. Entries with no valid business ID remain plain text.'),
      field('firstLetterProperty', 'First-letter field', 'Normally FHDSTFirstLetter. No search mapping is needed.'),
      field('programProperty', 'Program/network/profession field'), field('typeProperty', 'Type field'),
      field('releasedProperty', 'Released date field', 'Normally FHDSTInitialReleasedOn; must be a Date and Time column.'),
      field('revisedProperty', 'Revised date field', 'Normally FHDSTLastRevisedDate; must be a Date and Time column.'),
      field('statusProperty', 'Status field'), field('leadProperty', 'Lead field'),
      field('populationProperty', 'Population field'), field('sitesProperty', 'Applicable sites field'),
      field('maxMatches', 'Maximum matching records', 'Default 20000. Stops with a clear message rather than displaying incomplete results.'),
      field('refreshSeconds', 'Refresh results after (seconds)', 'Default 60; 0 disables reuse between page requests. Results are kept only in this page’s memory.')
    ] }];
  }
  public onPropertyUpdate(): void { this.client?.clear(); }
  public onDispose(): void { this.client?.clear(); }
  public getPagingBehavior(): string { return 'dynamic'; }
  public getFilterBehavior(): string { return 'dynamic'; }
  public getAppliedFilters(): never[] { return []; }
  public getItemCount(): number { return this.total; }
  public getSortableFields(): string[] { return []; }
  public getTemplateSlots(): { slotName: string; slotField: string }[] {
    return [{ slotName: 'Title', slotField: 'DSTTitle' }, { slotName: 'Path', slotField: 'DSTUrl' }, { slotName: 'Id', slotField: 'DocId' }];
  }
  public async getItemsPreview(data: IData): Promise<IData> { return data; }
}
