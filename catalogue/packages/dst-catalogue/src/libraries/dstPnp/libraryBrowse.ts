import { SPHttpClient } from '@microsoft/sp-http';
import { browseFields, cataloguePage, isGuid, readBrowseSelection } from '../../shared/browse';
import { dstDetailUrl, metadataLabels } from '../../shared/browseSearch';
import { searchFailure } from './searchFailure';

export interface ILibrarySettings {
  settingsVersion: number;
  libraryUrl: string;
  contentType: string;
  detailsPageUrl: string;
  titleProperty: string;
  titleSortProperty: string;
  firstLetterProperty: string;
  programProperty: string;
  typeProperty: string;
  idProperty: string;
  statusProperty: string;
  leadProperty: string;
  populationProperty: string;
  sitesProperty: string;
  releasedProperty: string;
  revisedProperty: string;
  maxMatches: number;
  refreshSeconds: number;
}

export function libraryDefaults(): ILibrarySettings {
  return { settingsVersion: 2, libraryUrl: 'catalogue', contentType: 'FH DST Catalogue', detailsPageUrl: '',
    titleProperty: 'Title', titleSortProperty: 'Title', firstLetterProperty: 'FHDSTFirstLetter',
    programProperty: 'FHDSTImpacted', typeProperty: 'FHDSTType', idProperty: 'FHDSTID',
    statusProperty: 'FHDSTStatus', leadProperty: 'FHDSTLead', populationProperty: 'FHDSTPopulation',
    sitesProperty: 'FHDSTApplicableSites', releasedProperty: 'FHDSTInitialReleasedOn',
    revisedProperty: 'FHDSTLastRevisedDate', maxMatches: 20000, refreshSeconds: 60 };
}

/** Upgrade the known search settings once; subsequent edits are actual list internal names. */
export function librarySettings(saved: Partial<ILibrarySettings>): ILibrarySettings {
  const settings = { ...libraryDefaults(), ...saved };
  if (saved.settingsVersion !== 2) {
    const oldNames: Partial<Record<keyof ILibrarySettings, string[]>> = {
      idProperty: ['FHDSTIDOWSNMBR'], programProperty: ['owstaxIdFHDSTImpacted'],
      typeProperty: ['owstaxIdFHDSTType'], statusProperty: ['owstaxIdFHDSTStatus'],
      leadProperty: ['owstaxIdFHDSTLead'], populationProperty: ['FHDSTPopulationOWSCHCM'],
      sitesProperty: ['owstaxIdFHDSTApplicableSites']
    };
    Object.keys(oldNames).forEach(name => {
      const key = name as keyof typeof oldNames;
      if ((oldNames[key] || []).indexOf(String(settings[key])) !== -1) (settings as unknown as Record<string, unknown>)[key] = libraryDefaults()[key];
    });
    // These were optional managed-property mappings, not source column names.
    settings.titleSortProperty = 'Title';
    settings.firstLetterProperty = saved.firstLetterProperty || 'FHDSTFirstLetter';
    settings.releasedProperty = 'FHDSTInitialReleasedOn';
    settings.revisedProperty = 'FHDSTLastRevisedDate';
    settings.settingsVersion = 2;
  }
  settings.maxMatches = Number(settings.maxMatches);
  settings.refreshSeconds = Number(settings.refreshSeconds);
  if (!Number.isSafeInteger(settings.maxMatches) || settings.maxMatches < 50 || settings.maxMatches > 100000) {
    throw new Error('Set Maximum matching records to a whole number between 50 and 100000.');
  }
  if (!Number.isSafeInteger(settings.refreshSeconds) || settings.refreshSeconds < 0 || settings.refreshSeconds > 300) {
    throw new Error('Set Refresh results after to a whole number between 0 and 300 seconds.');
  }
  return settings;
}

export interface ILibraryField { InternalName: string; TypeAsString: string; Title?: string; }
interface IContentType { Name: string; Id?: string | { StringValue: string }; StringId?: string; }
export interface ILibraryInfo { fields: ILibraryField[]; contentTypes: IContentType[]; }
export interface ILibraryPlan {
  api: string; where: string; orderBy: string; titleSortField: string; dateSortField?: string;
  heading: string; fields: string[]; warnings: string[];
}
export interface ILibraryPage { items: Record<string, string>[]; total: number; heading: string; warnings: string[]; }
interface ICache<T> { expires: number; promise: Promise<T>; }
interface ILibraryIndex { ids: number[]; orderBy: string; }

const idOrder = '<FieldRef Name="ID" Ascending="TRUE"/>';
const orderById = `<OrderBy>${idOrder}</OrderBy>`;
// An ID range this wide can contain at most this many library items, including folders.
const idRangeSize = 500;

export function xml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function fieldName(value: string): string {
  const name = (value || '').trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Use a library column internal name in each configured field.');
  return name;
}
function and(left: string, right: string): string { return `<And>${left}${right}</And>`; }
function or(values: string[]): string {
  if (!values.length) throw new Error('SharePoint did not return the configured catalogue content type.');
  return values.reduce((left, right) => `<Or>${left}${right}</Or>`);
}
function eq(name: string, type: string, value: string): string {
  return `<Eq><FieldRef Name="${fieldName(name)}"/><Value Type="${type}">${xml(value)}</Value></Eq>`;
}
function contentId(type: IContentType): string { return typeof type.Id === 'string' ? type.Id : type.Id?.StringValue || type.StringId || ''; }
export function libraryApi(webUrl: string, configured: string): string {
  const web = new URL(webUrl);
  const library = new URL((configured || '').trim(), `${webUrl.replace(/\/$/, '')}/`);
  if (!configured?.trim() || library.origin !== web.origin || library.protocol !== 'https:' ||
      library.username || library.password || library.search || library.hash ||
      !library.pathname.toLowerCase().startsWith(`${web.pathname.replace(/\/$/, '').toLowerCase()}/`)) {
    throw new Error('Enter the catalogue library URL within this SharePoint site.');
  }
  const url = new URL(`${webUrl.replace(/\/$/, '')}/_api/web/GetList(@listUrl)`);
  url.searchParams.set('@listUrl', `'${decodeURIComponent(library.pathname.replace(/\/$/, '')).replace(/'/g, "''")}'`);
  return url.href;
}
function endpoint(api: string, action: string, select?: string[]): string {
  const url = new URL(api);
  url.pathname += `/${action}`;
  if (select) url.searchParams.set('$select', select.join(','));
  return url.href;
}

export function buildLibraryPlan(webUrl: string, pageUrl: string, settings: ILibrarySettings, info: ILibraryInfo, termIds: number[] = []): ILibraryPlan {
  const api = libraryApi(webUrl, settings.libraryUrl);
  // Validate the details destination before making any item requests.
  cataloguePage(webUrl, settings.detailsPageUrl, 'DST');
  const selection = readBrowseSelection(pageUrl);
  const configuredType = settings.contentType.trim();
  if (!configuredType) throw new Error('Configure the catalogue content type name or ID.');
  const byId = /^0x[0-9a-f]+$/i.test(configuredType);
  const types = info.contentTypes.filter(type => byId ? contentId(type).toLowerCase().startsWith(configuredType.toLowerCase())
    : (type.Name || '').toLowerCase() === configuredType.toLowerCase());
  const ids = Array.from(new Set(types.map(contentId)));
  if (!ids.length || ids.some(id => !/^0x[0-9a-f]+$/i.test(id))) {
    throw new Error(`The catalogue library has no content type matching "${configuredType}". Check its name or ID.`);
  }
  let where = or(ids.map(id => eq('ContentTypeId', 'ContentTypeId', id)));
  const warnings: string[] = [];
  const find = (configured: string, required: boolean): ILibraryField | undefined => {
    const name = fieldName(configured);
    const field = info.fields.find(item => item.InternalName.toLowerCase() === name.toLowerCase());
    if (!field && required) throw new Error(`The catalogue library has no column with internal name "${name}". Configure the source field.`);
    if (!field) warnings.push(`The configured column "${name}" is not in this library.`);
    return field;
  };
  const title = find(settings.titleProperty, true) as ILibraryField;
  const sortTitle = find(settings.titleSortProperty || settings.titleProperty, true) as ILibraryField;
  if (['Text', 'Choice'].indexOf(sortTitle.TypeAsString) === -1) throw new Error('Choose a single-line text or single-choice column for Title sort field.');
  let heading = 'Browse all DSTs';
  if (selection.kind === 'letter') {
    const field = find(settings.firstLetterProperty, true) as ILibraryField;
    where = and(where, eq(field.InternalName, 'Text', selection.value));
    heading = `Browse DSTs by title: ${selection.value === '#' ? '#0-9' : selection.value}`;
  } else if (selection.kind === 'term') {
    if (!selection.termId || !isGuid(selection.termId)) throw new Error('Choose the term again using the browse buttons.');
    const isType = selection.field === browseFields.type;
    const field = find(isType ? settings.typeProperty : settings.programProperty, true) as ILibraryField;
    if (['TaxonomyFieldType', 'TaxonomyFieldTypeMulti'].indexOf(field.TypeAsString) === -1) {
      throw new Error(`The column "${field.InternalName}" must be a managed metadata column for term filtering.`);
    }
    if (termIds.some(id => !Number.isSafeInteger(id) || id < 1)) throw new Error('SharePoint returned an invalid taxonomy lookup ID.');
    const operator = field.TypeAsString === 'TaxonomyFieldTypeMulti' ? 'Includes' : 'Eq';
    // An unused term must yield no matches; never fall back to matching its label.
    const terms = termIds.length ? or(termIds.map(id => `<${operator}><FieldRef Name="${xml(field.InternalName)}" LookupId="TRUE"/><Value Type="Integer">${id}</Value></${operator}>`)) : eq('ID', 'Counter', '0');
    where = and(where, terms);
    heading = `Browse DSTs by ${isType ? 'type' : 'program/network/profession'}: ${selection.label}`;
  }
  let dateSortField: string | undefined;
  if (selection.kind === 'date') {
    const released = selection.field === browseFields.released;
    const field = find(released ? settings.releasedProperty : settings.revisedProperty, true) as ILibraryField;
    if (field.TypeAsString !== 'DateTime') throw new Error(`The column "${field.InternalName}" must be Date and Time for date ordering.`);
    dateSortField = field.InternalName;
    heading = `Browse DSTs by ${released ? 'released' : 'revised'} date: newest first`;
  }
  const displayKeys: (keyof ILibrarySettings)[] = ['idProperty', 'typeProperty', 'statusProperty', 'leadProperty', 'populationProperty', 'sitesProperty', 'releasedProperty', 'revisedProperty'];
  const fields = ['ID', 'ContentTypeId', title.InternalName, ...displayKeys.filter(key => String(settings[key]).trim())
    .map(key => find(String(settings[key]), false)?.InternalName).filter((name): name is string => Boolean(name))];
  const dateSort = dateSortField ? `<FieldRef Name="${xml(dateSortField)}" Ascending="FALSE"/>` : '';
  return { api, where, orderBy: `<OrderBy>${dateSort}<FieldRef Name="${xml(sortTitle.InternalName)}" Ascending="TRUE"/>${idOrder}</OrderBy>`,
    titleSortField: sortTitle.InternalName, dateSortField,
    heading, fields: Array.from(new Set(fields)), warnings: Array.from(new Set(warnings)) };
}

export function viewXml(plan: ILibraryPlan, fields: string[], rowLimit: number, itemIds?: number[]): string {
  let where = plan.where;
  if (itemIds) {
    if (!itemIds.length || itemIds.some(id => !Number.isSafeInteger(id) || id < 1)) throw new Error('Invalid catalogue page IDs.');
    // Put the indexed ID restriction first for the small metadata-page lookup.
    where = and(`<In><FieldRef Name="ID"/><Values>${itemIds.map(id => `<Value Type="Counter">${id}</Value>`).join('')}</Values></In>`, where);
  }
  return `<View Scope="RecursiveAll"><Query><Where>${where}</Where>${plan.orderBy}</Query><ViewFields>${fields.map(name => `<FieldRef Name="${fieldName(name)}"/>`).join('')}</ViewFields><RowLimit Paged="TRUE">${rowLimit}</RowLimit></View>`;
}
function property(row: Record<string, unknown>, name: string): unknown {
  return row[Object.keys(row).find(key => key.toLowerCase() === name.toLowerCase()) || name];
}
function scalar(value: unknown): string { return typeof value === 'string' || typeof value === 'number' ? String(value) : ''; }
function libraryDate(row: Record<string, unknown>, name: string): string {
  const result = scalar(property(row, name));
  if (result && (!/^\d{4}-\d{2}-\d{2}T/.test(result) || !Number.isFinite(Date.parse(result)))) {
    throw new Error(`SharePoint returned an unreadable date for "${name}".`);
  }
  return result;
}
function labels(value: unknown): string {
  if (Array.isArray(value)) return value.map(labels).filter(Boolean).join('; ');
  if (value && typeof value === 'object') {
    const row = value as Record<string, unknown>;
    if (Array.isArray(row.results)) return labels(row.results);
    return scalar(property(row, 'Label') ?? property(row, 'LookupValue'));
  }
  const text = scalar(value);
  if (/(?:L0|GP0|GPP|GTSet)\|#/.test(text)) return metadataLabels(text);
  return text.split(';#').filter(Boolean).map(token => token.replace(/\|[0-9a-f-]{36}$/i, '')).join('; ');
}
export function libraryResult(row: Record<string, unknown>, settings: ILibrarySettings, webUrl: string): Record<string, string> {
  const value = (key: keyof ILibrarySettings): unknown => property(row, String(settings[key]));
  const raw = scalar(value('titleProperty'));
  const title = raw.includes('|~|') ? raw.slice(raw.indexOf('|~|') + 3) : raw;
  const id = scalar(value('idProperty'));
  const link = dstDetailUrl(cataloguePage(webUrl, settings.detailsPageUrl, 'DST'), id) || '';
  const asText = property(row, 'FieldValuesAsText');
  const label = (key: keyof ILibrarySettings): string => {
    const display = asText && typeof asText === 'object' ? property(asText as Record<string, unknown>, String(settings[key])) : undefined;
    return labels(display === undefined ? value(key) : display);
  };
  return { Title: title, DSTTitle: title, Path: link, DefaultEncodingURL: link, DSTUrl: link, DSTId: id,
    DocId: scalar(property(row, 'ID')), ContentTypeId: scalar(property(row, 'ContentTypeId')),
    DSTType: label('typeProperty'), DSTStatus: label('statusProperty'), DSTLead: label('leadProperty'),
    DSTPopulation: label('populationProperty'), DSTSites: label('sitesProperty'),
    DSTReleased: libraryDate(row, String(settings.releasedProperty)), DSTRevised: libraryDate(row, String(settings.revisedProperty)) };
}
function collection(json: unknown): Record<string, unknown>[] {
  const envelope = json as { value?: unknown; d?: { results?: unknown } };
  const rows = Array.isArray(json) ? json : envelope?.value ?? envelope?.d?.results;
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object')) throw new Error('SharePoint did not return a readable catalogue collection.');
  return rows as Record<string, unknown>[];
}
function itemId(row: Record<string, unknown>): number {
  const id = Number(property(row, 'ID'));
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('SharePoint returned an unreadable catalogue item ID.');
  return id;
}
export function pagingToken(href: string, webUrl: string): string {
  if (!href) return '';
  if (href.startsWith('?')) return href.slice(1).replace(/&amp;/g, '&');
  if (href.startsWith('Paged=')) return href;
  const url = new URL(href, `${webUrl.replace(/\/$/, '')}/`);
  const web = new URL(webUrl);
  if (url.origin !== web.origin || !url.pathname.toLowerCase().startsWith(`${web.pathname.replace(/\/$/, '').toLowerCase()}/`)) {
    throw new Error('SharePoint returned a paging address outside this site.');
  }
  if (!url.search) throw new Error('SharePoint returned an unreadable catalogue paging address.');
  return url.search.slice(1).replace(/&amp;/g, '&');
}

/** Per-source, per-reader memory only. The index contains server-ordered IDs, not full catalogue metadata. */
export class LibraryBrowseClient {
  private schemas = new Map<string, ICache<ILibraryInfo>>();
  private indexes = new Map<string, ICache<ILibraryIndex>>();
  public constructor(private client: SPHttpClient, private webUrl: string, private siteUrl: string) { }
  public clear(): void { this.schemas.clear(); this.indexes.clear(); }

  private async json(url: string, body?: unknown): Promise<unknown> {
    const options = { headers: { accept: 'application/json;odata=nometadata', 'odata-version': '3.0',
      ...(body === undefined ? {} : { 'content-type': 'application/json;odata=nometadata' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) };
    const response = body === undefined ? await this.client.get(url, SPHttpClient.configurations.v1, options)
      : await this.client.post(url, SPHttpClient.configurations.v1, options);
    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      const error = searchFailure(response.status, bodyText, response.headers.get('SPRequestGuid'), 'DST catalogue library');
      const listViewThreshold = response.status === 500 && /SPQueryThrottledException|list view threshold/i.test(bodyText);
      throw Object.assign(error, { listViewThreshold });
    }
    return response.json();
  }
  private memo<T>(cache: Map<string, ICache<T>>, key: string, seconds: number, load: () => Promise<T>): Promise<T> {
    const existing = cache.get(key);
    if (existing && existing.expires > Date.now()) { cache.delete(key); cache.set(key, existing); return existing.promise; }
    const entry = { expires: Date.now() + seconds * 1000, promise: Promise.resolve().then(load) };
    cache.set(key, entry);
    while (cache.size > 6) cache.delete(cache.keys().next().value as string);
    entry.promise.catch(() => { if (cache.get(key) === entry) cache.delete(key); });
    return entry.promise;
  }
  private info(api: string): Promise<ILibraryInfo> {
    return this.memo(this.schemas, api, 300, async () => {
      const [fields, types] = await Promise.all([
        this.json(endpoint(api, 'Fields', ['InternalName', 'Title', 'TypeAsString'])),
        this.json(endpoint(api, 'ContentTypes', ['Name', 'Id']))
      ]);
      return { fields: collection(fields) as unknown as ILibraryField[], contentTypes: collection(types) as unknown as IContentType[] };
    });
  }
  private async termIds(pageUrl: string): Promise<number[]> {
    const selection = readBrowseSelection(pageUrl);
    if (selection.kind !== 'term') return [];
    if (!selection.termId || !isGuid(selection.termId)) throw new Error('Choose the term again using the browse buttons.');
    const url = new URL(`${this.siteUrl.replace(/\/$/, '')}/_api/web/lists/GetByTitle('TaxonomyHiddenList')/items`);
    url.searchParams.set('$select', 'Id,IdForTerm');
    url.searchParams.set('$filter', `IdForTerm eq '${selection.termId.toLowerCase()}'`);
    url.searchParams.set('$top', '100');
    const json = await this.json(url.href);
    const rows = collection(json);
    // More than one WssId may represent the same term in this site collection.
    const envelope = json as { 'odata.nextLink'?: string; '@odata.nextLink'?: string; d?: { __next?: string } };
    if (rows.length >= 100 || envelope['odata.nextLink'] || envelope['@odata.nextLink'] || envelope.d?.__next) {
      throw new Error('This taxonomy term has too many local mappings. Review its TaxonomyHiddenList entries.');
    }
    if (rows.some(row => scalar(property(row, 'IdForTerm')).replace(/[{}]/g, '').toLowerCase() !== selection.termId?.toLowerCase())) {
      throw new Error('SharePoint returned an unexpected taxonomy term mapping.');
    }
    return Array.from(new Set(rows.map(itemId)));
  }
  private async orderedIds(plan: ILibraryPlan, settings: ILibrarySettings): Promise<number[]> {
    const ids: number[] = [];
    const seenIds = new Set<number>();
    const seenTokens = new Set<string>();
    let paging = '';
    for (let page = 0; page < 200; page++) {
      const json = await this.json(endpoint(plan.api, 'RenderListDataAsStream'), { parameters: {
        ViewXml: viewXml(plan, ['ID'], 1000), RenderOptions: 2, AddRequiredFields: false, DatesInUtc: true,
        ...(paging ? { Paging: paging } : {})
      } }) as { Row?: Record<string, unknown>[]; NextHref?: string; ListData?: { Row?: Record<string, unknown>[]; NextHref?: string } };
      const data = json.ListData || json;
      if (!Array.isArray(data.Row)) throw new Error('SharePoint did not return the catalogue ID index.');
      for (const row of data.Row) {
        const id = itemId(row);
        if (seenIds.has(id)) throw new Error('The catalogue changed while its pages were loading. Refresh the page to try again.');
        seenIds.add(id); ids.push(id);
        if (ids.length > settings.maxMatches) throw new Error(`More than ${settings.maxMatches} DSTs match this selection. Choose a narrower browse option or review Maximum matching records.`);
      }
      if (!data.NextHref) return ids;
      paging = pagingToken(data.NextHref, this.webUrl);
      if (seenTokens.has(paging)) throw new Error('SharePoint repeated a catalogue paging token. Refresh the page to try again.');
      seenTokens.add(paging);
    }
    throw new Error('The catalogue needs too many index requests. Choose a narrower browse option.');
  }

  private async makeIndex(plan: ILibraryPlan, settings: ILibrarySettings): Promise<ILibraryIndex> {
    try {
      return { ids: await this.orderedIds(plan, settings), orderBy: plan.orderBy };
    } catch (error) {
      if (!(error instanceof Error) || !('listViewThreshold' in error) || !error.listViewThreshold) throw error;
    }

    // Keep each read within a bounded ID range before applying the catalogue filter.
    const lastItemUrl = new URL(endpoint(plan.api, 'items', ['ID']));
    lastItemUrl.searchParams.set('$orderby', 'ID desc');
    lastItemUrl.searchParams.set('$top', '1');
    const [lastItem] = collection(await this.json(lastItemUrl.href));
    if (!lastItem) return { ids: [], orderBy: orderById };
    const lastId = itemId(lastItem);
    const fields = Array.from(new Set(['ID', plan.titleSortField, ...(plan.dateSortField ? [plan.dateSortField] : [])]));
    const items: { id: number; title: string; date: number }[] = [];
    const seenIds = new Set<number>();
    for (let lower = 1; lower <= lastId; lower += idRangeSize) {
      const upper = Math.min(lower + idRangeSize - 1, lastId);
      const range = and(`<Geq><FieldRef Name="ID"/><Value Type="Counter">${lower}</Value></Geq>`,
        `<Leq><FieldRef Name="ID"/><Value Type="Counter">${upper}</Value></Leq>`);
      const batchPlan = { ...plan, where: and(range, plan.where), orderBy: orderById };
      const url = new URL(endpoint(plan.api, 'GetItems', fields));
      url.searchParams.set('$top', String(idRangeSize));
      const json = await this.json(url.href, { query: {
        ViewXml: viewXml(batchPlan, fields, idRangeSize), DatesInUtc: true
      } }) as { 'odata.nextLink'?: string; '@odata.nextLink'?: string; d?: { __next?: string } };
      if (json['odata.nextLink'] || json['@odata.nextLink'] || json.d?.__next) {
        throw new Error('SharePoint returned an incomplete catalogue ID range. Refresh the page to try again.');
      }
      for (const row of collection(json)) {
        const id = itemId(row);
        if (id < lower || id > upper || seenIds.has(id)) {
          throw new Error('SharePoint returned an unexpected catalogue item ID. Refresh the page to try again.');
        }
        seenIds.add(id);
        const date = plan.dateSortField ? libraryDate(row, plan.dateSortField) : '';
        items.push({ id, title: scalar(property(row, plan.titleSortField)), date: date ? Date.parse(date) : -Infinity });
        if (items.length > settings.maxMatches) throw new Error(`More than ${settings.maxMatches} DSTs match this selection. Choose a narrower browse option or review Maximum matching records.`);
      }
    }
    items.sort((left, right) => left.date === right.date
      ? left.title.localeCompare(right.title) || left.id - right.id
      : right.date - left.date);
    return { ids: items.map(item => item.id), orderBy: orderById };
  }

  public async page(pageUrl: string, settings: ILibrarySettings, pageNumber: number, pageSize: number): Promise<ILibraryPage> {
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 500) {
      throw new Error('Enter a valid PnP page size between 1 and 500 and a positive page number.');
    }
    const api = libraryApi(this.webUrl, settings.libraryUrl);
    const [info, terms] = await Promise.all([this.info(api), this.termIds(pageUrl)]);
    const plan = buildLibraryPlan(this.webUrl, pageUrl, settings, info, terms);
    if (readBrowseSelection(pageUrl).kind === 'term' && !terms.length) return { items: [], total: 0, heading: plan.heading, warnings: plan.warnings };
    const key = JSON.stringify([api, plan.where, plan.orderBy, settings.maxMatches]);
    for (let attempt = 0; attempt < 2; attempt++) {
      const { ids, orderBy } = await this.memo(this.indexes, key, settings.refreshSeconds, () => this.makeIndex(plan, settings));
      const pageIds = ids.slice((pageNumber - 1) * pageSize, pageNumber * pageSize);
      if (!pageIds.length) return { items: [], total: ids.length, heading: plan.heading, warnings: plan.warnings };
      // GetItems returns raw ISO dates and taxonomy values, independent of the site's display locale.
      const itemsUrl = new URL(endpoint(api, 'GetItems', [...plan.fields, 'FieldValuesAsText']));
      itemsUrl.searchParams.set('$expand', 'FieldValuesAsText');
      const json = await this.json(itemsUrl.href, { query: {
        ViewXml: viewXml({ ...plan, orderBy }, plan.fields, pageSize, pageIds), DatesInUtc: true
      } });
      const rows = collection(json);
      const byId = new Map(rows.map(row => [itemId(row), row]));
      if (byId.size !== pageIds.length || rows.length !== byId.size || rows.some(row => pageIds.indexOf(itemId(row)) === -1)) {
        this.indexes.delete(key);
        if (!attempt) continue;
        throw new Error('The catalogue changed while the results were loading. Refresh the page to try again.');
      }
      return { items: pageIds.map(id => libraryResult(byId.get(id) as Record<string, unknown>, settings, this.webUrl)),
        total: ids.length, heading: plan.heading, warnings: plan.warnings };
    }
    throw new Error('The catalogue could not be loaded.');
  }
}
