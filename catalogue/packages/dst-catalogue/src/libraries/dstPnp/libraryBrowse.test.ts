jest.mock('@microsoft/sp-http', () => ({ SPHttpClient: { configurations: { v1: {} } } }));
jest.mock('@microsoft/sp-core-library', () => ({ ServiceKey: { create: (name: string, ctor: unknown) => ({ name, ctor }) } }));
jest.mock('@microsoft/sp-property-pane', () => ({ PropertyPaneTextField: (path: string, options: unknown) => ({ path, options }) }));

import type { ServiceScope } from '@microsoft/sp-core-library';
import type { SPHttpClient } from '@microsoft/sp-http';
import type { WebPartContext } from '@microsoft/sp-webpart-base';
import { browseFields, browseUrl, BrowseSelection } from '../../shared/browse';
import { buildLibraryPlan, ILibraryInfo, LibraryBrowseClient, libraryApi, libraryDefaults, libraryResult, librarySettings, pagingToken } from './libraryBrowse';
import { DstBrowseDataSource } from './DstBrowseDataSource';
import { DstPnpLibrary } from './DstPnpLibrary';

const web = 'https://example.sharepoint.com/sites/dst';
const site = 'https://example.sharepoint.com/sites';
const base = new URL(`${web}/SitePages/Browse.aspx`);
const typeId = '0x0120D52000AABB'; // Catalogue entries can be document sets, not just files.
const guidA = '11111111-2222-3333-4444-555555555555';
const guidB = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const programGuid = '99999999-8888-7777-6666-555555555555';
const defaults = libraryDefaults();
const info: ILibraryInfo = { contentTypes: [{ Name: 'FH DST Catalogue', Id: { StringValue: typeId } }], fields: [
  { InternalName: 'ID', TypeAsString: 'Counter' }, { InternalName: 'Title', TypeAsString: 'Text' },
  { InternalName: 'ContentTypeId', TypeAsString: 'ContentTypeId' }, { InternalName: 'FHDSTID', TypeAsString: 'Number' },
  { InternalName: 'FHDSTFirstLetter', TypeAsString: 'Calculated' }, { InternalName: 'FHDSTType', TypeAsString: 'TaxonomyFieldType' },
  { InternalName: 'FHDSTImpacted', TypeAsString: 'TaxonomyFieldTypeMulti' }, { InternalName: 'FHDSTStatus', TypeAsString: 'TaxonomyFieldType' },
  { InternalName: 'FHDSTLead', TypeAsString: 'TaxonomyFieldTypeMulti' }, { InternalName: 'FHDSTPopulation', TypeAsString: 'MultiChoice' },
  { InternalName: 'FHDSTApplicableSites', TypeAsString: 'TaxonomyFieldTypeMulti' },
  { InternalName: 'FHDSTInitialReleasedOn', TypeAsString: 'DateTime' }, { InternalName: 'FHDSTLastRevisedDate', TypeAsString: 'DateTime' }
] };
type Row = Record<string, unknown>;
const selectionUrl = (selection: BrowseSelection): string => browseUrl(base, selection);
const ok = (value: unknown): object => ({ ok: true, json: async () => value });
function parse(body: string): { xml: Document; parameters?: { Paging?: string }; query?: object } {
  const json = JSON.parse(body);
  return { ...json, xml: new DOMParser().parseFromString((json.parameters || json.query).ViewXml, 'application/xml') };
}
function values(value: unknown, lookup: boolean): unknown[] {
  if (value && typeof value === 'object' && 'results' in value) return (value as { results: unknown[] }).results.reduce<unknown[]>((all, item) => all.concat(values(item, lookup)), []);
  if (value && typeof value === 'object') return [lookup ? (value as { WssId: number }).WssId : (value as { Label: string }).Label];
  return [value];
}
/** A separate CAML evaluator stands in for the service; it evaluates the emitted filter and ordering together. */
function matches(node: Element, row: Row): boolean {
  if (node.tagName === 'And') return Array.from(node.children).every(child => matches(child, row));
  if (node.tagName === 'Or') return Array.from(node.children).some(child => matches(child, row));
  const ref = node.querySelector('FieldRef') as Element;
  const field = ref.getAttribute('Name') as string;
  const actual = values(row[field], ref.getAttribute('LookupId') === 'TRUE').map(String);
  const wanted = Array.from(node.querySelectorAll('Value')).map(value => value.textContent || '');
  if (node.tagName === 'Geq') return Number(actual[0]) >= Number(wanted[0]);
  if (node.tagName === 'Leq') return Number(actual[0]) <= Number(wanted[0]);
  return actual.some(value => wanted.indexOf(value) !== -1);
}
function applyQuery(document: Document, rows: Row[]): Row[] {
  const where = document.querySelector('Where')?.firstElementChild;
  const filtered = rows.filter(row => !row.Private && (!where || matches(where, row)));
  const order = Array.from(document.querySelectorAll('OrderBy > FieldRef'));
  return filtered.sort((left, right) => {
    for (const field of order) {
      const key = field.getAttribute('Name') as string;
      const a = left[key], b = right[key];
      const comparison = a === b ? 0 : a === null || a === undefined ? -1 : b === null || b === undefined ? 1
        : typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
      if (comparison) return field.getAttribute('Ascending') === 'FALSE' ? -comparison : comparison;
    }
    return 0;
  });
}
function fixture(size = 1205, failIndex = false): { rows: Row[]; get: jest.Mock; post: jest.Mock; source: DstBrowseDataSource; client: LibraryBrowseClient } {
  const rows: Row[] = Array.from({ length: size }, (_, index) => {
    const id = index + 1;
    const letter = id % 4 === 0 ? '#' : id % 3 === 0 ? 'J' : 'A';
    return { ID: id, ContentTypeId: typeId, FSObjType: 1, Title: `${letter === '#' ? '0' : letter} DST ${('0000' + String(size - index)).slice(-4)}`,
      FHDSTFirstLetter: letter, FHDSTID: 5000 + id,
      FHDSTType: { Label: 'Form', TermGuid: id % 2 ? guidA : guidB, WssId: id % 2 ? id % 5 ? 11 : 31 : 12 },
      FHDSTImpacted: { results: [{ Label: 'Network & services', TermGuid: programGuid, WssId: id % 3 ? 21 : 22 }] },
      FHDSTStatus: { Label: 'Released', TermGuid: guidA, WssId: 1 }, FHDSTLead: { results: [{ Label: 'Lead A', TermGuid: guidA, WssId: 1 }] },
      FHDSTPopulation: { results: ['Adult', 'Older adult'] }, FHDSTApplicableSites: { results: [{ Label: 'Regional', TermGuid: guidA, WssId: 1 }] },
      FHDSTInitialReleasedOn: id === 5 ? '2026-11-12T00:00:00Z' : id === 8 ? '2026-11-02T00:00:00Z' : null,
      FHDSTLastRevisedDate: id === 5 ? '2026-11-01T00:00:00Z' : id === 8 ? '2026-11-11T00:00:00Z' : null };
  });
  // Unrelated nested documents and permission-trimmed records must not inflate counts.
  rows.push({ ID: size + 1, ContentTypeId: '0x0101', Title: 'Other document' });
  rows.push({ ID: size + 2, ContentTypeId: typeId, Title: 'Private DST', Private: true });
  const get = jest.fn(async (address: string) => {
    const url = new URL(address);
    if (url.pathname.endsWith('/Fields')) return ok({ value: info.fields });
    if (url.pathname.endsWith('/ContentTypes')) return ok({ value: info.contentTypes });
    if (url.pathname.includes('TaxonomyHiddenList')) {
      expect(url.href.startsWith(site + '/_api/')).toBe(true);
      const filter = url.searchParams.get('$filter');
      const terms = filter?.includes(guidA) ? [11, 31] : filter?.includes(guidB) ? [12] : filter?.includes(programGuid) ? [21] : [];
      const guid = filter?.match(/'([^']+)'/)?.[1];
      return ok({ value: terms.map(Id => ({ Id, IdForTerm: guid })) });
    }
    if (url.pathname.endsWith('/items')) {
      expect(url.searchParams.get('$orderby')).toBe('ID desc');
      expect(url.searchParams.get('$top')).toBe('1');
      const maxVisibleId = Math.max(...rows.filter(row => !row.Private).map(row => Number(row.ID)));
      return ok({ value: [{ ID: maxVisibleId }] });
    }
    throw new Error('Unexpected GET: ' + url.href);
  });
  const post = jest.fn(async (address: string, _configuration: unknown, options: { body: string }) => {
    const request = parse(options.body);
    expect(request.xml.querySelector('parsererror')).toBe(null);
    const matching = applyQuery(request.xml, rows);
    if (new URL(address).pathname.endsWith('/RenderListDataAsStream')) {
      if (failIndex) return { ok: false, status: 500, headers: { get: () => 'request-500' },
        text: async () => JSON.stringify({ error: { code: 'Microsoft.SharePoint.SPQueryThrottledException', message: 'The attempted operation exceeds the list view threshold.' } }) };
      expect(Array.from(request.xml.querySelectorAll('ViewFields > FieldRef')).map(field => field.getAttribute('Name'))).toEqual(['ID']);
      const offset = Number(new URLSearchParams(request.parameters?.Paging).get('offset') || '0');
      const count = Number(request.xml.querySelector('RowLimit')?.textContent);
      const selected = matching.slice(offset, offset + count);
      return ok({ Row: selected.map(row => ({ ID: String(row.ID) })),
        ...(offset + count < matching.length ? { NextHref: `?Paged=TRUE&offset=${offset + count}` } : {}) });
    }
    expect(new URL(address).pathname.endsWith('/GetItems')).toBe(true);
    // REST response order must not be relied on; the server-ordered ID snapshot defines page boundaries.
    return ok({ value: matching.reverse() });
  });
  const http = { get, post } as unknown as SPHttpClient;
  const source = new DstBrowseDataSource({} as ServiceScope);
  source.properties = { ...defaults };
  source.context = { pageContext: { web: { absoluteUrl: web }, site: { absoluteUrl: site } }, spHttpClient: http } as unknown as WebPartContext;
  source.onInit();
  return { rows, get, post, source, client: new LibraryBrowseClient(http, web, site) };
}

describe('library-backed PnP browse', () => {
  beforeEach(() => { window.history.replaceState({}, '', '/SitePages/Browse.aspx'); });

  it('migrates known tenant search defaults to actual columns once without needing managed properties', () => {
    const migrated = librarySettings({ idProperty: 'FHDSTIDOWSNMBR', programProperty: 'owstaxIdFHDSTImpacted',
      typeProperty: 'owstaxIdFHDSTType', titleSortProperty: 'RefinableString01', firstLetterProperty: '',
      releasedProperty: 'RefinableDate00', revisedProperty: '' });
    expect(migrated).toMatchObject({ settingsVersion: 2, idProperty: 'FHDSTID', titleSortProperty: 'Title',
      programProperty: 'FHDSTImpacted', firstLetterProperty: 'FHDSTFirstLetter', releasedProperty: 'FHDSTInitialReleasedOn', revisedProperty: 'FHDSTLastRevisedDate' });
    expect(librarySettings({ ...migrated, revisedProperty: 'OtherDate' }).revisedProperty).toBe('OtherDate');
  });

  it('orders more than one service batch before pagination, counts document sets, and loads only the requested metadata page', async () => {
    const f = fixture();
    const expected = f.rows.filter(row => row.ContentTypeId === typeId && !row.Private).sort((a, b) => String(a.Title).localeCompare(String(b.Title)) || Number(a.ID) - Number(b.ID));
    const first = await f.source.getData({ pageNumber: 1, itemsCountPerPage: 50 });
    const second = await f.source.getData({ pageNumber: 2, itemsCountPerPage: 50 });
    const last = await f.source.getData({ pageNumber: 25, itemsCountPerPage: 50 });
    expect(f.source.getItemCount()).toBe(1205);
    expect(first.items.map(row => row.DSTTitle)).toEqual(expected.slice(0, 50).map(row => row.Title));
    expect(second.items.map(row => row.DSTTitle)).toEqual(expected.slice(50, 100).map(row => row.Title));
    expect(last.items.map(row => row.DSTTitle)).toEqual(expected.slice(1200).map(row => row.Title));
    const indexCalls = f.post.mock.calls.filter(call => call[0].includes('RenderListDataAsStream'));
    const itemCalls = f.post.mock.calls.filter(call => call[0].includes('GetItems'));
    expect(indexCalls).toHaveLength(2);
    expect(itemCalls).toHaveLength(3);
    expect(parse(itemCalls[0][2].body).xml.querySelectorAll('In Value')).toHaveLength(50);
    expect(f.get.mock.calls.some(call => new URL(call[0]).pathname.endsWith('/items'))).toBe(false);
    const serverOrder = '<OrderBy><FieldRef Name="Title" Ascending="TRUE"/><FieldRef Name="ID" Ascending="TRUE"/></OrderBy>';
    for (const [, , { body }] of [...indexCalls, ...itemCalls]) {
      const request = JSON.parse(body);
      expect((request.parameters || request.query).ViewXml).toContain(serverOrder);
    }
    expect(first.items[0].DSTUrl).toContain('dstid=');
    expect(first.browseWarnings).toEqual([]);
    expect([...f.get.mock.calls, ...f.post.mock.calls].every(call => !call[0].includes('/search/') && !call[0].includes('managedproperties'))).toBe(true);
    expect(f.source.getPagingBehavior()).toBe('dynamic');
    expect(f.source.getPropertyPaneGroupsConfiguration()[0].groupFields).toHaveLength(17);
    expect(new DstPnpLibrary().getCustomDataSources()[0].key).toBe('PulseDstCatalogueBrowse');
  });

  it('runs All, A–Z, numeric, both GUID taxonomy modes and both date modes through one configuration', async () => {
    const f = fixture(125);
    const selections: BrowseSelection[] = [{ kind: 'all' }, { kind: 'letter', value: 'A' }, { kind: 'letter', value: '#' },
      { kind: 'term', field: browseFields.type, label: 'Form', termId: guidA },
      { kind: 'term', field: browseFields.program, label: 'Network & services', termId: programGuid },
      { kind: 'date', field: browseFields.released }, { kind: 'date', field: browseFields.revised }];
    const results = [];
    for (const selection of selections) results.push(await f.client.page(selectionUrl(selection), defaults, 1, 50));
    expect(results[0].total).toBe(125);
    expect(results[1].total).toBe(f.rows.filter(row => row.FHDSTFirstLetter === 'A').length);
    expect(results[2].total).toBe(f.rows.filter(row => row.FHDSTFirstLetter === '#').length);
    expect(results[3].total).toBe(63); // Includes both WssIds for guidA; excludes the same label on guidB.
    expect(results[4].total).toBe(84);
    expect(results[5].items[0].DSTId).toBe('5005');
    expect(results[6].items[0].DSTId).toBe('5008');
    expect(results[6].items[1].DSTId).toBe('5005');
    expect(results[6].items[2].DSTRevised).toBe('');
    expect(results[3].items[0].DSTType).toBe('Form');
    expect(results[4].items[0].DSTLead).toBe('Lead A');
    expect(results[4].items[0].DSTPopulation).toBe('Adult; Older adult');
    expect(results[4].items[0].DSTSites).toBe('Regional');
    expect((await f.client.page(selectionUrl({ kind: 'letter', value: 'Z' }), defaults, 1, 50))).toMatchObject({ items: [], total: 0 });
    expect((await f.client.page(selectionUrl({ kind: 'term', field: browseFields.type, label: 'Form', termId: programGuid }), defaults, 1, 50)).total).toBe(0);
    expect((await f.client.page(base.href, defaults, 1, 50)).total).toBe(125);
  });

  it('recovers from a threshold error across a large library and sorts all matching ranges before paging', async () => {
    const f = fixture(6001, true);
    const url = selectionUrl({ kind: 'letter', value: 'A' });
    const expected = f.rows.filter(row => row.ContentTypeId === typeId && row.FHDSTFirstLetter === 'A')
      .sort((left, right) => String(left.Title).localeCompare(String(right.Title)));
    const first = await f.client.page(url, defaults, 1, 50);
    const second = await f.client.page(url, defaults, 2, 50);
    expect(first.total).toBe(expected.length);
    expect(second.total).toBe(expected.length);
    expect([...first.items, ...second.items].map(row => Number(row.DocId))).toEqual(expected.slice(0, 100).map(row => row.ID));

    const reads = f.post.mock.calls.map(call => parse(call[2].body).xml);
    const ranges = reads.filter(view => view.querySelector('Geq'));
    expect(ranges).toHaveLength(13);
    expect(ranges[0].querySelector('Geq Value')?.textContent).toBe('1');
    expect(ranges[0].querySelector('Leq Value')?.textContent).toBe('500');
    expect(ranges[12].querySelector('Leq Value')?.textContent).toBe('6002');
    expect(reads.filter(view => view.querySelector('OrderBy FieldRef[Name="Title"]'))).toHaveLength(1);
    expect(ranges.every(view => view.querySelector('Where FieldRef[Name="FHDSTFirstLetter"]'))).toBe(true);
  });

  it('preserves newest-first date ordering with blank dates last when the server sort is throttled', async () => {
    const f = fixture(550, true);
    f.rows[519].FHDSTLastRevisedDate = '2026-12-01T00:00:00Z';
    const url = selectionUrl({ kind: 'date', field: browseFields.revised });
    const result = await f.client.page(url, defaults, 1, 5);
    expect(result.total).toBe(550);
    expect(result.items.slice(0, 3).map(row => row.DocId)).toEqual(['520', '8', '5']);
    expect(result.items.slice(3).every(row => row.DSTRevised === '')).toBe(true);
  });

  it('preserves taxonomy GUID filtering and the ordered result across the threshold and normal paths', async () => {
    const normal = fixture(550);
    const throttled = fixture(550, true);
    const selection = selectionUrl({ kind: 'term', field: browseFields.program, label: 'Network & services', termId: programGuid });
    expect(await throttled.client.page(selection, defaults, 2, 50)).toEqual(await normal.client.page(selection, defaults, 2, 50));
  });

  it('preserves business-ID links, calculated labels and plain-text rows with missing or invalid business IDs', () => {
    const result = libraryResult({ ID: 8, Title: '/old|~|Correct title', FHDSTID: 2547, FHDSTType: { Label: 'Form', WssId: 1 } }, defaults, web);
    expect(result.DSTTitle).toBe('Correct title');
    expect(result.DSTUrl).toBe(`${web}/SitePages/DST.aspx?dstid=2547`);
    expect(libraryResult({ ID: 8, Title: 'Missing ID' }, defaults, web).DSTUrl).toBe('');
    expect(libraryResult({ ID: 8, FHDSTID: 'not-an-id' }, defaults, web).DSTUrl).toBe('');
    expect(libraryResult({ FHDSTPopulation: { results: ['18', '65'] } }, defaults, web).DSTPopulation).toBe('18; 65');
    expect(libraryResult({ FHDSTType: { Label: '24', WssId: 24 }, FieldValuesAsText: { FHDSTType: 'Form' } }, defaults, web).DSTType).toBe('Form');
    expect(() => libraryResult({ FHDSTLastRevisedDate: '11/12/2026' }, defaults, web)).toThrow('unreadable date');
  });

  it('validates paths, content-type scope, source column types and configuration without guessing another date or term', () => {
    expect(() => libraryApi(web, '../other/catalogue')).toThrow('within this SharePoint site');
    expect(() => libraryApi(web, 'https://example.org/catalogue')).toThrow();
    expect(new URL(libraryApi(web, "catalogue's")).searchParams.get('@listUrl')).toContain("catalogue''s");
    expect(() => buildLibraryPlan(web, base.href, { ...defaults, contentType: 'Missing type' }, info)).toThrow('no content type');
    expect(() => buildLibraryPlan(web, base.href, { ...defaults, titleSortProperty: 'Title"/><Injected' }, info)).toThrow('internal name');
    const textDates = { ...info, fields: info.fields.map(field => field.InternalName === defaults.revisedProperty ? { ...field, TypeAsString: 'Text' } : field) };
    expect(() => buildLibraryPlan(web, selectionUrl({ kind: 'date', field: browseFields.revised }), defaults, textDates)).toThrow('Date and Time');
    expect(() => buildLibraryPlan(web, selectionUrl({ kind: 'term', field: browseFields.type, label: 'Form' }), defaults, info)).toThrow('Choose the term again');
    expect(() => librarySettings({ ...defaults, maxMatches: 10 })).toThrow('Maximum matching records');
    expect(() => librarySettings({ ...defaults, refreshSeconds: -1 })).toThrow('Refresh results after');
    expect(() => pagingToken('https://example.org/steal?Paged=TRUE', web)).toThrow('outside this site');
  });

  it('fails instead of showing a partial count when the configured selection limit is exceeded', async () => {
    const f = fixture(125);
    await expect(f.client.page(base.href, { ...defaults, maxMatches: 50 }, 1, 50)).rejects.toThrow('More than 50 DSTs');
    expect(f.post.mock.calls.some(call => call[0].includes('/GetItems'))).toBe(false);
  });

  it('refreshes the index once if a record disappears between enumeration and page loading', async () => {
    const f = fixture(55);
    const original = f.post.getMockImplementation() as (...args: unknown[]) => Promise<object>;
    let removed = false;
    f.post.mockImplementation(async (...args: unknown[]) => {
      if (String(args[0]).includes('/GetItems') && !removed) {
        removed = true;
        f.rows.splice(f.rows.findIndex(row => row.ID === 4), 1);
      }
      return original(...args);
    });
    const result = await f.client.page(base.href, defaults, 1, 50);
    expect(result.total).toBe(54);
    expect(result.items).toHaveLength(50);
    expect(result.items.some(row => row.DocId === '4')).toBe(false);
  });

  it('invalidates cached results on setting changes and does not share a reader’s data between clients', async () => {
    const f = fixture(55);
    await f.source.getData();
    f.rows.find(row => row.ID === 1)!.Private = true;
    f.source.onPropertyUpdate();
    await f.source.getData();
    expect(f.source.getItemCount()).toBe(54);
    const other = fixture(7);
    await other.source.getData();
    expect(other.source.getItemCount()).toBe(7);
  });

  it('expires the ID snapshot so later requests reflect changed reader-visible records', async () => {
    const clock = jest.spyOn(Date, 'now').mockReturnValue(1000);
    try {
      const f = fixture(5);
      expect((await f.client.page(base.href, defaults, 1, 50)).total).toBe(5);
      f.rows.find(row => row.ID === 1)!.Private = true;
      clock.mockReturnValue(62000);
      expect((await f.client.page(base.href, defaults, 1, 50)).total).toBe(4);
    } finally { clock.mockRestore(); }
  });

  it('continues past an empty service page when SharePoint supplies a continuation token', async () => {
    const f = fixture(5);
    const original = f.post.getMockImplementation() as (...args: unknown[]) => Promise<object>;
    let first = true;
    f.post.mockImplementation(async (...args: unknown[]) => {
      if (first && String(args[0]).includes('RenderListDataAsStream')) {
        first = false;
        return ok({ Row: [], NextHref: '?Paged=TRUE&offset=0' });
      }
      return original(...args);
    });
    expect((await f.client.page(base.href, defaults, 1, 50)).total).toBe(5);
  });

  it('rejects repeated service paging tokens instead of hanging or returning an incomplete count', async () => {
    const f = fixture(5);
    f.post.mockResolvedValue(ok({ Row: [], NextHref: '?Paged=TRUE&offset=0' }));
    await expect(f.client.page(base.href, defaults, 1, 50)).rejects.toThrow('repeated a catalogue paging token');
    expect(f.post).toHaveBeenCalledTimes(2);
  });

  it('keeps missing optional-field diagnostics in edit mode and preserves the same reader rows', async () => {
    const f = fixture(5);
    const original = f.get.getMockImplementation() as (...args: unknown[]) => Promise<object>;
    f.get.mockImplementation(async (...args: unknown[]) => String(args[0]).includes('/Fields?')
      ? ok({ value: info.fields.filter(field => field.InternalName !== 'FHDSTPopulation') }) : original(...args));
    const reader = await f.source.getData();
    expect(reader.browseWarnings).toEqual([]);
    f.source.editMode = true;
    const author = await f.source.getData();
    expect(author.browseWarnings).toEqual(['The configured column "FHDSTPopulation" is not in this library.']);
    expect(author.items).toEqual(reader.items);
  });

  it('surfaces the actual library error and request ID and resets the count', async () => {
    const f = fixture(5);
    await f.source.getData();
    f.source.onPropertyUpdate();
    f.get.mockResolvedValueOnce({ ok: false, status: 403, text: async () => JSON.stringify({ error: { message: 'Access denied.' } }), headers: { get: () => 'request-123' } });
    await expect(f.source.getData()).rejects.toThrow('DST catalogue library returned HTTP 403: Access denied. Request ID: request-123.');
    expect(f.source.getItemCount()).toBe(0);
  });

  it('prevents a slower previous selection from replacing a newer selection', async () => {
    const f = fixture(125);
    const original = f.post.getMockImplementation() as (...args: unknown[]) => Promise<object>;
    let unblock!: () => void;
    let entered!: () => void;
    const started = new Promise<void>(resolve => { entered = resolve; });
    const release = new Promise<void>(resolve => { unblock = resolve; });
    let held = false;
    f.post.mockImplementation(async (...args: unknown[]) => {
      if (String(args[0]).includes('RenderListDataAsStream') && !held) { held = true; entered(); await release; }
      return original(...args);
    });
    const previous = f.source.getData();
    await started;
    const nextUrl = new URL(selectionUrl({ kind: 'letter', value: 'J' }));
    window.history.replaceState({}, '', nextUrl.pathname + nextUrl.search);
    const latest = await f.source.getData();
    unblock();
    expect(await previous).toEqual(latest);
    expect(f.source.getItemCount()).toBe(f.rows.filter(row => row.FHDSTFirstLetter === 'J').length);
    expect(latest.browseHeading).toContain('title: J');
  });
});
