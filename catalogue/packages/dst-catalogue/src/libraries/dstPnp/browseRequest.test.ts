jest.mock('@microsoft/sp-http', () => ({ SPHttpClient: { configurations: { v1: {} } } }));
jest.mock('@microsoft/sp-core-library', () => ({ ServiceKey: { create: (name: string, ctor: unknown) => ({ name, ctor }) } }));
jest.mock('@microsoft/sp-property-pane', () => ({ PropertyPaneTextField: (path: string, options: unknown) => ({ path, options }) }));

import { browseFields, browseUrl, BrowseSelection } from '../../shared/browse';
import { browseResult, buildBrowseRequest, defaultSettings } from './browseRequest';
import { searchFailure } from './searchFailure';

const web = 'https://example.sharepoint.com/sites/dst';
const base = new URL(`${web}/SitePages/Browse.aspx`);
const termId = '11111111-2222-3333-4444-555555555555';
const settings = { ...defaultSettings(), titleSortProperty: 'DstTitleSort', firstLetterProperty: 'DstFirstLetter',
  releasedProperty: 'DstReleasedDate', revisedProperty: 'DstRevisedDate' };
const request = (selection: BrowseSelection, page = 1): ReturnType<typeof buildBrowseRequest> =>
  buildBrowseRequest(web, browseUrl(base, selection), settings, page, 50);

describe('permanent DST PnP browse connection', () => {
  it('takes every existing button URL through the same configuration with a fixed catalogue scope', () => {
    const selections: BrowseSelection[] = [{ kind: 'all' }, { kind: 'letter', value: 'A' }, { kind: 'letter', value: '#' },
      { kind: 'term', field: browseFields.type, label: 'Form', termId },
      { kind: 'term', field: browseFields.program, label: 'Board & Directors', termId },
      { kind: 'date', field: browseFields.released }, { kind: 'date', field: browseFields.revised }];
    selections.forEach(selection => {
      expect(request(selection).query).toContain(`Path:"${web}/catalogue" AND ContentType="FH DST Catalogue"`);
    });
    expect(request(selections[0]).query).toBe(`Path:"${web}/catalogue" AND ContentType="FH DST Catalogue"`);
    expect(request(selections[3]).query).toContain(`owstaxIdFHDSTType:"GP0|#${termId}"`);
    expect(request(selections[3]).query).not.toContain('owstaxIdFHDSTImpacted');
    expect(request(selections[4]).query).toContain(`owstaxIdFHDSTImpacted:"GP0|#${termId}"`);
    expect(request(selections[4]).query).not.toContain('owstaxIdFHDSTType');
  });

  it('supports bare and calculated-field letter values, including the numeric group', () => {
    expect(request({ kind: 'letter', value: 'J' }).query).toContain('(DstFirstLetter="J" OR DstFirstLetter="string;#J")');
    expect(request({ kind: 'letter', value: '#' }).query).toContain('(DstFirstLetter="#" OR DstFirstLetter="string;##")');
  });

  it('sorts the whole search result set by the chosen date and pages that same query on the server', () => {
    expect(request({ kind: 'all' }).sort).toBe('DstTitleSort:ascending,docid:ascending');
    const released = request({ kind: 'date', field: browseFields.released }, 2);
    expect(released.sort).toBe('DstReleasedDate:descending,DstTitleSort:ascending,docid:ascending');
    expect(released.startRow).toBe(50);
    expect(new URL(released.url).searchParams.get('rowlimit')).toBe('50');
    expect(new URL(released.url).searchParams.get('startrow')).toBe('50');
    expect(new URL(released.url).searchParams.get('sortlist')).toBe("'DstReleasedDate:descending,DstTitleSort:ascending,docid:ascending'");
    expect(request({ kind: 'date', field: browseFields.revised }).sort).toContain('DstRevisedDate:descending');
  });

  it('removes the previous mode when users switch from a taxonomy choice to All or a date', () => {
    const previous = new URL(browseUrl(base, { kind: 'term', field: browseFields.type, label: 'Form', termId }));
    const next = browseUrl(previous, { kind: 'date', field: browseFields.revised });
    expect(buildBrowseRequest(web, next, settings, 1, 50).query).toBe(request({ kind: 'all' }).query);
    expect(buildBrowseRequest(web, browseUrl(previous, { kind: 'all' }), settings, 1, 50).query).toBe(request({ kind: 'all' }).query);
  });

  it('rejects invalid modes, injected fields, missing mappings and unusable paging before issuing a request', () => {
    expect(() => buildBrowseRequest(web, `${base.href}?FilterField1=Path&FilterValue1=*`, settings, 1, 50)).toThrow();
    expect(() => buildBrowseRequest(web, base.href, { ...settings, titleSortProperty: 'Title,Created' }, 1, 50)).toThrow();
    expect(() => buildBrowseRequest(web, browseUrl(base, { kind: 'letter', value: 'A' }), defaultSettings(), 1, 50)).toThrow('firstLetterProperty');
    expect(buildBrowseRequest(web, base.href, defaultSettings(), 1, 50).sort).toBe('docid:ascending');
    expect(() => buildBrowseRequest(web, browseUrl(base, { kind: 'date', field: browseFields.revised }),
      { ...defaultSettings(), titleSortProperty: 'DstTitleSort' }, 1, 50)).toThrow('revisedProperty');
    expect(() => buildBrowseRequest(web, base.href, settings, 0, 50)).toThrow();
    expect(() => buildBrowseRequest(web, base.href, settings, 1002, 50)).toThrow('paging limits');
    expect(() => buildBrowseRequest(web, base.href, { ...settings, libraryUrl: 'https://example.org/catalogue' }, 1, 50)).toThrow();
    expect(() => request({ kind: 'term', field: browseFields.type, label: 'Form' })).toThrow('Choose the term again');
  });

  it('runs All, Type and Program together without first-letter, date or title-sort mappings', () => {
    const partial = defaultSettings();
    const all = buildBrowseRequest(web, base.href, partial, 1, 50);
    const type = buildBrowseRequest(web, browseUrl(base, { kind: 'term', field: browseFields.type, label: 'Form', termId }), partial, 1, 50);
    const program = buildBrowseRequest(web, browseUrl(base, { kind: 'term', field: browseFields.program, label: 'Audiology', termId }), partial, 2, 50);
    expect(all.warnings).toEqual(['Alphabetical ordering has not been configured yet.']);
    expect(type.query).toContain(`owstaxIdFHDSTType:"GP0|#${termId}"`);
    expect(type.query).not.toContain('owstaxIdFHDSTImpacted');
    expect(program.query).toContain(`owstaxIdFHDSTImpacted:"GP0|#${termId}"`);
    expect(program.startRow).toBe(50);
    expect(program.sort).toBe('docid:ascending');
    expect(request({ kind: 'all' }).warnings).toEqual([]);
    expect(() => buildBrowseRequest(web, browseUrl(base, { kind: 'letter', value: 'A' }), partial, 1, 50)).toThrow('firstLetterProperty');
    expect(() => buildBrowseRequest(web, browseUrl(base, { kind: 'date', field: browseFields.released }), partial, 1, 50)).toThrow('releasedProperty');
  });

  it('builds the detail URL from FHDSTID instead of the SharePoint item ID, and parses the calculated label', () => {
    const result = browseResult({ ID: '5', Title: '/ignored?dstid=wrong|~|Correct DST', FHDSTID: '2547', Path: `${web}/catalogue/5`,
      owstaxIdFHDSTType: `GP0|#${termId};L0|#0${termId}|Form` }, settings, web);
    expect(result.Title).toBe('Correct DST');
    expect(result.DSTUrl).toBe(`${web}/SitePages/DST.aspx?dstid=2547`);
    expect(result.CataloguePath).toBe(`${web}/catalogue/5`);
    expect(result.DSTType).toBe('Form');
    expect(browseResult({ Title: 'No business ID', ID: '5' }, settings, web).DSTUrl).toBe('');
    expect(() => browseResult({}, { ...settings, detailsPageUrl: 'https://example.org/' }, web)).toThrow();
  });

  it('preserves JSON and XML service errors without showing an unrelated schema diagnosis', () => {
    expect(searchFailure(400, JSON.stringify({ error: { message: 'Invalid request header.' } }), null).message)
      .toContain('HTTP 400: Invalid request header.');
    expect(searchFailure(500, '<m:error xmlns:m="urn:metadata"><m:message>Search syntax is invalid.</m:message></m:error>', null).message)
      .toContain('HTTP 500: Search syntax is invalid.');
    expect(searchFailure(503, '<html><body>Service unavailable</body></html>', null).message)
      .toContain('SharePoint did not provide an error message');
    expect(searchFailure(400, '', null).message).not.toContain('property mappings');
  });
});
