import { SPHttpClient } from '@microsoft/sp-http';
import { browseFields, BrowseSelection, firstLetters, isGuid } from './browse';
import { loadTermOptions } from './termStore';

export const pageSize = 50;
export const lastStartRow = 50000;

export interface IBrowseSearchSettings {
  libraryId: string;
  titleSort: string;
  firstLetter: string;
  impacted: string;
  dstId: string;
  type: string;
  status: string;
  lead: string;
  population: string;
  applicableSites: string;
  released: string;
  revised: string;
  programTermSetId: string;
  typeTermSetId: string;
}

export const propertyFields = [
  ['titleSort', 'Title (sortable)'],
  ['firstLetter', 'FH DST First Letter (queryable)'],
  ['impacted', 'FH DST Impacted (taxonomy)'],
  ['dstId', 'FH DST ID'],
  ['type', 'FH DST Type (taxonomy)'],
  ['status', 'FH DST Status'],
  ['lead', 'FH DST Lead'],
  ['population', 'FH DST Population'],
  ['applicableSites', 'FH DST Applicable sites'],
  ['released', 'FH DST Initial released on (sortable)'],
  ['revised', 'FH DST Last revised date (sortable)']
] as const;

export function searchUrl(webUrl: string, settings: IBrowseSearchSettings, selection: BrowseSelection, startRow: number): string {
  const libraryId = (settings.libraryId || '').trim().replace(/^\{|\}$/g, '');
  if (!isGuid(libraryId)) throw new Error('Enter the catalogue library ID in the web part settings.');
  const property = (name: keyof IBrowseSearchSettings): string => {
    const value = (settings[name] || '').trim();
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(value)) {
      throw new Error(`Enter the search managed property for ${propertyFields.find(([key]) => key === name)?.[1] || name}.`);
    }
    return value;
  };
  const query = [`ListId:"${libraryId}"`, 'ContentType="FH DST Catalogue"'];
  if (selection.kind === 'letter') {
    const field = property('firstLetter');
    const letters = firstLetters(selection.value);
    query.push(`(${letters.map(value => `${field}="${value}"`).join(' OR ')})`);
  }
  if (selection.kind === 'term') {
    const field = property(selection.field === browseFields.type ? 'type' : 'impacted');
    if (!selection.termId || !isGuid(selection.termId)) throw new Error('Choose a valid term from the catalogue.');
    query.push(`${field}:"GP0|#${selection.termId}"`);
  }

  const titleSort = `${property('titleSort')}:ascending`;
  const sort = selection.kind === 'date'
    ? `${property(selection.field === browseFields.released ? 'released' : 'revised')}:descending,${titleSort}`
    : titleSort;
  const displayFields = ['Title', 'DocId', ...propertyFields
    .filter(([name]) => name !== 'impacted' && name !== 'firstLetter' && (name === 'dstId' || settings[name]?.trim()))
    .map(([name]) => property(name))];
  const url = new URL(`${webUrl}/_api/search/query`);
  url.search = new URLSearchParams({
    querytext: `'${query.join(' AND ')}'`,
    selectproperties: `'${Array.from(new Set(displayFields)).join(',')}'`,
    sortlist: `'${sort},[docid]:ascending'`,
    sourceid: "'8413cd39-2156-4e00-b54d-11efd9abdb89'",
    rowlimit: String(pageSize),
    startrow: String(startRow),
    trimduplicates: 'false',
    enablequeryrules: 'false'
  }).toString();
  return url.href;
}

interface ISearchResponse {
  PrimaryQueryResult?: {
    RelevantResults?: {
      TotalRows: number;
      Table: { Rows: { Cells: { Key: string; Value: unknown }[] }[] };
    };
  };
}

export interface IBrowseResultPage {
  rows: Record<string, string>[];
  total: number;
}

export async function getBrowsePage(
  client: SPHttpClient, webUrl: string, settings: IBrowseSearchSettings, selection: BrowseSelection, startRow: number
): Promise<IBrowseResultPage> {
  if (selection.kind === 'term' && !selection.termId) {
    const setId = selection.field === browseFields.type ? settings.typeTermSetId : settings.programTermSetId;
    const label = selection.label.toLowerCase();
    const matches = (await loadTermOptions(client, webUrl, setId || '')).filter(term => term.label.toLowerCase() === label);
    if (matches.length !== 1) throw new Error('Choose the term again using the browse buttons.');
    selection = { ...selection, termId: matches[0].value };
  }
  const response = await client.get(searchUrl(webUrl, settings, selection, startRow), SPHttpClient.configurations.v1, {
    headers: { accept: 'application/json;odata=nometadata', 'odata-version': '' }
  });
  if (!response.ok) throw new Error(`SharePoint search returned HTTP ${response.status}. Check the managed properties and try again.`);
  const json: ISearchResponse = await response.json();
  const results = json.PrimaryQueryResult?.RelevantResults;
  if (!results?.Table) throw new Error('SharePoint search did not return the results table.');
  return {
    rows: results.Table.Rows.map(({ Cells }) => {
      const row: Record<string, string> = {};
      Cells.forEach(({ Key, Value }) => {
        if (typeof Value === 'string' || typeof Value === 'number') row[Key.toLowerCase()] = String(Value);
      });
      return row;
    }),
    total: results.TotalRows
  };
}

export function metadataLabels(value: string): string {
  if (!value) return '';
  if (!/(?:L0|GP0|GPP|GTSet)\|#/.test(value)) return value.split(';#').filter(Boolean).join('; ');
  const labels = value.split(';').map(token => /^L0\|#0?[0-9a-f-]{32,36}\|(.+)$/i.exec(token.trim())?.[1]).filter(Boolean);
  return Array.from(new Set(labels)).join('; ');
}

export function dstDetailUrl(base: URL, businessId: string): string | undefined {
  const id = Number(businessId.trim());
  if (!/^\d+(?:\.0+)?$/.test(businessId.trim()) || !Number.isSafeInteger(id) || id < 1) return undefined;
  const url = new URL(base.href);
  const idKeys: string[] = [];
  url.searchParams.forEach((_, key) => { if (key.toLowerCase() === 'dstid') idKeys.push(key); });
  idKeys.forEach(key => url.searchParams.delete(key));
  url.searchParams.set('dstid', String(id));
  return url.href;
}
