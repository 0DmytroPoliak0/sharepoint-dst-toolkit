import { browseFields, cataloguePage, isGuid, readBrowseSelection } from '../../shared/browse';
import { dstDetailUrl, metadataLabels } from '../../shared/browseSearch';

export interface IDstPnpSettings {
  libraryUrl: string;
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
}

export function defaultSettings(): IDstPnpSettings {
  return {
    libraryUrl: 'catalogue', detailsPageUrl: '', titleProperty: 'Title', titleSortProperty: '',
    firstLetterProperty: '', programProperty: 'owstaxIdFHDSTImpacted', typeProperty: 'owstaxIdFHDSTType',
    idProperty: 'FHDSTID', statusProperty: 'owstaxIdFHDSTStatus', leadProperty: 'owstaxIdFHDSTLead',
    populationProperty: 'FHDSTPopulationOWSCHCM', sitesProperty: 'owstaxIdFHDSTApplicableSites',
    releasedProperty: '', revisedProperty: ''
  };
}

function managedProperty(value: string, label: string): string {
  const name = (value || '').trim();
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) throw new Error(`Configure the ${label} managed property in DST catalogue browse settings.`);
  return name;
}

export interface IBrowseRequest {
  url: string;
  query: string;
  sort: string;
  heading: string;
  startRow: number;
  pageSize: number;
  warnings: string[];
}

/** Translate the existing button URLs into one scoped search request, including server-side sorting/paging. */
export function buildBrowseRequest(
  webUrl: string, pageUrl: string, settings: IDstPnpSettings, pageNumber: number, pageSize: number
): IBrowseRequest {
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 500) {
    throw new Error('Enter a valid PnP page size between 1 and 500.');
  }
  const startRow = (pageNumber - 1) * pageSize;
  if (startRow > 50000) throw new Error('Choose a narrower browse selection to continue beyond SharePoint search paging limits.');
  const site = new URL(webUrl);
  const library = new URL(settings.libraryUrl.trim(), `${webUrl.replace(/\/$/, '')}/`);
  if (!settings.libraryUrl.trim() || library.origin !== site.origin || library.protocol !== 'https:' ||
      library.username || library.password || library.search || library.hash ||
      !library.pathname.toLowerCase().startsWith(`${site.pathname.replace(/\/$/, '').toLowerCase()}/`)) {
    throw new Error('Enter the catalogue library URL within this SharePoint site.');
  }
  const property = (key: keyof IDstPnpSettings): string => managedProperty(settings[key], key);
  const selection = readBrowseSelection(pageUrl);
  const query = [`Path:"${library.href.replace(/\/$/, '')}"`, 'ContentType="FH DST Catalogue"'];
  let heading = 'Browse all DSTs';
  if (selection.kind === 'letter') {
    const field = property('firstLetterProperty');
    // Calculated text fields may be indexed with their SharePoint type prefix.
    query.push(`(${field}="${selection.value}" OR ${field}="string;#${selection.value}")`);
    heading = selection.value === '#' ? 'Browse DSTs by title: #0-9' : `Browse DSTs by title: ${selection.value}`;
  } else if (selection.kind === 'term') {
    if (!selection.termId || !isGuid(selection.termId)) throw new Error('Choose the term again using the browse buttons.');
    const type = selection.field === browseFields.type;
    query.push(`${property(type ? 'typeProperty' : 'programProperty')}:"GP0|#${selection.termId}"`);
    heading = `Browse DSTs by ${type ? 'type' : 'program/network/profession'}: ${selection.label}`;
  }
  const sorts: string[] = [];
  const warnings: string[] = [];
  const titleSort = settings.titleSortProperty?.trim() ? `${property('titleSortProperty')}:ascending` : '';
  if (selection.kind === 'date') {
    const released = selection.field === browseFields.released;
    sorts.push(`${property(released ? 'releasedProperty' : 'revisedProperty')}:descending`);
    heading = `Browse DSTs by ${released ? 'released' : 'revised'} date: newest first`;
  }
  if (titleSort) sorts.push(titleSort);
  else if (selection.kind !== 'date') warnings.push('Alphabetical ordering has not been configured yet.');
  // Stable service-side paging remains available before the optional title mapping is configured.
  sorts.push('docid:ascending');
  const sort = sorts.join(',');
  const fields: (keyof IDstPnpSettings)[] = [
    'titleProperty', 'idProperty', 'typeProperty', 'statusProperty', 'leadProperty',
    'populationProperty', 'sitesProperty', 'releasedProperty', 'revisedProperty'
  ];
  const selected = ['Title', 'Path', 'DocId', 'ContentTypeId', ...fields.filter(key => settings[key]?.trim()).map(property)];
  const queryText = query.join(' AND ');
  const url = new URL(`${webUrl.replace(/\/$/, '')}/_api/search/query`);
  // These are OData string literals; apostrophes in a library path must be doubled.
  const literal = (value: string): string => `'${value.replace(/'/g, "''")}'`;
  url.search = new URLSearchParams({
    querytext: literal(queryText), sortlist: literal(sort), selectproperties: literal(Array.from(new Set(selected)).join(',')),
    sourceid: "'8413cd39-2156-4e00-b54d-11efd9abdb89'", rowlimit: String(pageSize), startrow: String(startRow),
    trimduplicates: 'false', enablequeryrules: 'false'
  }).toString();
  return { url: url.href, query: queryText, sort, heading, startRow, pageSize, warnings };
}

export function browseResult(
  row: Record<string, string>, settings: IDstPnpSettings, webUrl: string
): Record<string, string> {
  const lookup: Record<string, string> = {};
  Object.keys(row).forEach(key => { lookup[key.toLowerCase()] = row[key]; });
  const value = (key: keyof IDstPnpSettings): string => lookup[(settings[key] || '').trim().toLowerCase()] || '';
  const rawTitle = value('titleProperty') || lookup.title || '';
  const title = rawTitle.includes('|~|') ? rawTitle.slice(rawTitle.indexOf('|~|') + 3) : rawTitle;
  const link = dstDetailUrl(cataloguePage(webUrl, settings.detailsPageUrl, 'DST'), value('idProperty')) || '';
  return {
    ...row, CataloguePath: lookup.path || '', Title: title, Path: link, DefaultEncodingURL: link,
    DSTTitle: title, DSTUrl: link, DSTId: value('idProperty'), DSTType: metadataLabels(value('typeProperty')),
    DSTStatus: metadataLabels(value('statusProperty')), DSTLead: metadataLabels(value('leadProperty')),
    DSTPopulation: metadataLabels(value('populationProperty')), DSTSites: metadataLabels(value('sitesProperty')),
    DSTReleased: value('releasedProperty'), DSTRevised: value('revisedProperty')
  };
}
