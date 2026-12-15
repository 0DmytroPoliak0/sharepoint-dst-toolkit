jest.mock('@microsoft/sp-http', () => ({ SPHttpClient: { configurations: { v1: {} } } }));

import type { SPHttpClient } from '@microsoft/sp-http';
import { browseFields, BrowseSelection, browseUrl, cataloguePage, readBrowseSelection } from './browse';
import { dstDetailUrl, getBrowsePage, IBrowseSearchSettings, metadataLabels, searchUrl } from './browseSearch';
import { loadTermOptions } from './termStore';

const web = 'https://example.sharepoint.com/sites/dst';
const target = new URL(`${web}/SitePages/Browse.aspx`);
const libraryId = '11111111-2222-3333-4444-555555555555';
const termId = '11111111-2222-3333-4444-666666666666';
const termSetId = '11111111-2222-3333-4444-777777777777';
const settings: IBrowseSearchSettings = {
  libraryId, titleSort: 'RefinableString20', firstLetter: 'RefinableString21',
  impacted: 'owstaxIdFHDSTImpacted', type: 'owstaxIdFHDSTType', dstId: 'FHDSTIDOWSNMBR',
  status: '', lead: '', population: '', applicableSites: '', released: 'RefinableDate00', revised: 'RefinableDate01',
  programTermSetId: termSetId, typeTermSetId: termSetId
};

const selections: BrowseSelection[] = [
  { kind: 'all' },
  { kind: 'letter', value: 'P' },
  { kind: 'letter', value: '#' },
  { kind: 'term', field: browseFields.program, label: "Board & Directors' Office", termId },
  { kind: 'term', field: browseFields.type, label: 'Form', termId },
  { kind: 'date', field: browseFields.released },
  { kind: 'date', field: browseFields.revised }
];

describe('DST browse links', () => {
  it('round trips every browse mode, including encoded labels and the numeric bucket', () => {
    selections.forEach(selection => {
      expect(readBrowseSelection(browseUrl(target, selection))).toEqual(selection);
    });
    expect(browseUrl(target, { kind: 'letter', value: '#' })).toBe(`${target.href}?FilterField1=FHDSTFirstLetter&FilterValue1=%23`);
    expect(readBrowseSelection(`${target.href}?FilterField1=FHDSTFirstLetter&FilterValue1=%230-9`)).toEqual({ kind: 'letter', value: '#' });
  });

  it('clears a prior browse choice and preserves unrelated URL settings', () => {
    const base = new URL(`${target.href}?FilterField1=FirstLetter&FilterValue1=P&other=keep`);
    expect(browseUrl(base, { kind: 'all' })).toBe(`${target.href}?other=keep`);
  });

  it('accepts old field names and rejects unknown or ambiguous URL instructions', () => {
    expect(readBrowseSelection(`${target.href}?FilterField1=FirstLetter&FilterValue1=p`)).toEqual({ kind: 'letter', value: 'P' });
    expect(() => readBrowseSelection(`${target.href}?FilterField1=Path&FilterValue1=*`)).toThrow();
    expect(() => readBrowseSelection(`${target.href}?SortField=Created&SortDir=Desc`)).toThrow();
    expect(() => readBrowseSelection(`${target.href}?FilterField1=FirstLetter&FilterValue1=A&FilterValue1=B`)).toThrow();
  });

  it('defaults to the current site and builds a detail link from a business ID', () => {
    expect(cataloguePage(web, '', 'Browse').href).toBe(target.href);
    const details = cataloguePage(web, 'SitePages/DST.aspx?DSTID=old', 'DST');
    expect(dstDetailUrl(details, '2547.0000')).toBe(`${web}/SitePages/DST.aspx?dstid=2547`);
    expect(dstDetailUrl(details, '1e3')).toBeUndefined();
    expect(dstDetailUrl(details, '')).toBeUndefined();
    expect(() => cataloguePage(web, 'https://example.org/SitePages/Browse.aspx', 'Browse')).toThrow();
  });
});

describe('DST catalogue search', () => {
  it('scopes all routes to one catalogue library and the DST document sets', () => {
    selections.forEach(selection => {
      const url = new URL(searchUrl(web, settings, selection, 50));
      expect(url.searchParams.get('querytext')).toContain(`ListId:"${libraryId}" AND ContentType="FH DST Catalogue"`);
      expect(url.searchParams.get('rowlimit')).toBe('50');
      expect(url.searchParams.get('startrow')).toBe('50');
      expect(url.searchParams.get('trimduplicates')).toBe('false');
    });
  });

  it('uses exact term tokens and the catalogue numeric-title marker', () => {
    const term = new URL(searchUrl(web, settings, selections[3], 0)).searchParams.get('querytext');
    expect(term).toContain(`owstaxIdFHDSTImpacted:"GP0|#${termId}"`);
    expect(term).not.toContain('Board');
    const numeric = new URL(searchUrl(web, settings, selections[2], 0)).searchParams.get('querytext');
    expect(numeric).toContain('RefinableString21="#"');
  });

  it('sorts by title by default and sorts the entire date result set newest first', () => {
    const params = (selection: BrowseSelection): URLSearchParams => new URL(searchUrl(web, settings, selection, 0)).searchParams;
    expect(params(selections[0]).get('sortlist')).toBe("'RefinableString20:ascending,[docid]:ascending'");
    expect(params(selections[5]).get('sortlist')).toContain('RefinableDate00:descending,RefinableString20:ascending');
    expect(params(selections[6]).get('sortlist')).toContain('RefinableDate01:descending,RefinableString20:ascending');
    expect(params(selections[5]).get('querytext')).toBe(params(selections[0]).get('querytext'));
  });

  it('resolves a label-only link before search and returns the mapped row data', async () => {
    const post = jest.fn().mockResolvedValueOnce({
      ok: true, json: async () => [{ _ObjectType_: 'SP.Taxonomy.TermCollection', _Child_Items_: [{ Id: termId, Name: 'Form' }] }]
    });
    const get = jest.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ PrimaryQueryResult: { RelevantResults: {
          TotalRows: 1, Table: { Rows: [{ Cells: [{ Key: 'Title', Value: 'Example DST' }, { Key: 'FHDSTIDOWSNMBR', Value: '2547' }] }] }
        } } })
      });
    const selection = readBrowseSelection(`${target.href}?FilterField1=FHDSTType&FilterValue1=Form`);
    const result = await getBrowsePage({ get, post } as unknown as SPHttpClient, web, settings, selection, 0);
    expect(new URL(get.mock.calls[0][0]).searchParams.get('querytext')).toContain(`owstaxIdFHDSTType:"GP0|#${termId}"`);
    expect(result).toEqual({ total: 1, rows: [{ title: 'Example DST', fhdstidowsnmbr: '2547' }] });
  });

  it('reads terms from the site taxonomy session and displays their labels', async () => {
    const post = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => [
      {}, 7, { _ObjectType_: 'SP.Taxonomy.TermCollection', _Child_Items_: [
        { Id: termId, Name: 'Form', IsAvailableForTagging: true },
        { Id: termSetId, Name: 'Checklist', IsAvailableForTagging: true },
        { Id: libraryId, Name: 'Deprecated', IsDeprecated: true }
      ] }
    ] });
    const options = await loadTermOptions({ post } as unknown as SPHttpClient, web, termSetId);
    expect(post.mock.calls[0][0]).toBe(`${web}/_vti_bin/client.svc/ProcessQuery`);
    const request = new DOMParser().parseFromString(post.mock.calls[0][2].body, 'application/xml');
    expect(request.querySelector('parsererror')).toBeNull();
    expect(request.querySelector('Method[Name="GetTermSet"] Parameter')?.textContent).toBe(termSetId);
    expect(options.map(option => option.label)).toEqual(['Checklist', 'Form']);
    expect(metadataLabels(`GP0|#${termId};L0|#0${termId}|Form`)).toBe('Form');
  });

  it('accepts a parent term ID and includes its nested child terms', async () => {
    const post = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [{ ErrorInfo: { ErrorMessage: 'Not a term set' } }] })
      .mockResolvedValueOnce({ ok: true, json: async () => [{ _ObjectType_: 'SP.Taxonomy.TermCollection', _Child_Items_: [
        { Id: `/Guid(${termId})/`, Name: 'Child', TermsCount: 1 }
      ] }] })
      .mockResolvedValueOnce({ ok: true, json: async () => [{ _ObjectType_: 'SP.Taxonomy.TermCollection', _Child_Items_: [
        { Id: `/Guid(${libraryId})/`, Name: 'Nested child', TermsCount: 0 }
      ] }] });
    const options = await loadTermOptions({ post } as unknown as SPHttpClient, web, termSetId);
    expect(post.mock.calls[1][2].body).toContain('Name="GetTerm"');
    expect(post.mock.calls[1][2].body).toContain('Name="Terms"');
    expect(post.mock.calls[2][2].body).toContain(`<Parameter Type="String">${termId}</Parameter>`);
    expect(options.map(option => option.label)).toEqual(['Child', 'Nested child']);
  });

  it('decodes CSOM GUID wrappers before validating or building the browse links', async () => {
    const post = jest.fn().mockResolvedValue({ ok: true, json: async () => [
      { ErrorInfo: null }, 8, { _ObjectType_: 'SP.Taxonomy.TermCollection', _Child_Items_: [
        { Id: `/Guid(${termId.toUpperCase()})/`, Name: 'Form', IsAvailableForTagging: true },
        { Id: `{${libraryId}}`, Name: 'Checklist', IsAvailableForTagging: true },
        { Id: `/Guid(${termSetId})/`, Name: 'Unavailable', IsAvailableForTagging: false }
      ] }
    ] });
    const options = await loadTermOptions({ post } as unknown as SPHttpClient, web, termSetId);
    expect(options).toEqual([{ label: 'Checklist', value: libraryId }, { label: 'Form', value: termId }]);
    const choice = options[1];
    const link = new URL(browseUrl(target, { kind: 'term', field: browseFields.type, label: choice.label, termId: choice.value }));
    expect(link.searchParams.get('TermId')).toBe(termId);
    expect(link.searchParams.get('FilterValue1')).toBe('Form');
  });

  it('reports unreadable term IDs instead of describing a populated term set as empty', async () => {
    const post = jest.fn().mockResolvedValue({ ok: true, json: async () => [
      { _ObjectType_: 'SP.Taxonomy.TermCollection', _Child_Items_: [{ Id: 'invalid', Name: 'Form' }] }
    ] });
    await expect(loadTermOptions({ post } as unknown as SPHttpClient, web, termSetId)).rejects.toThrow('unreadable ID');
  });

  it('reports access errors instead of treating them as empty dropdowns', async () => {
    const post = jest.fn().mockResolvedValueOnce({ ok: false, status: 403 });
    await expect(loadTermOptions({ post } as unknown as SPHttpClient, web, termSetId)).rejects.toThrow('HTTP 403');
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('reports a missing taxonomy ID after checking sets and parent terms', async () => {
    const post = jest.fn().mockResolvedValue({ ok: true, json: async () => [{ ErrorInfo: { ErrorMessage: 'Not found' } }] });
    await expect(loadTermOptions({ post } as unknown as SPHttpClient, web, termSetId)).rejects.toThrow('Check the ID');
    expect(post).toHaveBeenCalledTimes(2);
  });
});
