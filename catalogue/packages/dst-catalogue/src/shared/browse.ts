export const browseFields = {
  letter: 'FHDSTFirstLetter',
  program: 'FHDSTImpacted',
  type: 'FHDSTType',
  released: 'FHDSTInitialReleasedOn',
  revised: 'FHDSTLastRevisedDate'
} as const;

const numericTitles = '#';
const browseParameters = ['FilterField1', 'FilterValue1', 'TermId', 'SortField', 'SortDir'];

export type BrowseSelection =
  | { kind: 'all' }
  | { kind: 'letter'; value: string }
  | { kind: 'term'; field: typeof browseFields.program | typeof browseFields.type; label: string; termId?: string }
  | { kind: 'date'; field: typeof browseFields.released | typeof browseFields.revised };

export function isGuid(value: string): boolean {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export function cataloguePage(webUrl: string, configuredUrl: string, page: 'Browse' | 'DST'): URL {
  const site = new URL(webUrl);
  const url = new URL(configuredUrl.trim() || `SitePages/${page}.aspx`, `${site.href.replace(/\/$/, '')}/`);
  if (url.origin !== site.origin || url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Enter a SharePoint page URL on this tenant.');
  }
  return url;
}

export function browseUrl(base: URL, selection: BrowseSelection): string {
  const url = new URL(base.href);
  browseParameters.forEach(name => url.searchParams.delete(name));
  if (selection.kind === 'letter') {
    url.searchParams.set('FilterField1', browseFields.letter);
    url.searchParams.set('FilterValue1', selection.value === '#0-9' ? numericTitles : selection.value);
  } else if (selection.kind === 'term') {
    url.searchParams.set('FilterField1', selection.field);
    url.searchParams.set('FilterValue1', selection.label);
    if (selection.termId) url.searchParams.set('TermId', selection.termId);
  } else if (selection.kind === 'date') {
    url.searchParams.set('SortField', selection.field);
    url.searchParams.set('SortDir', 'Desc');
  }
  return url.href;
}

export function readBrowseSelection(url: string): BrowseSelection {
  const params = new URL(url).searchParams;
  if (browseParameters.some(name => params.getAll(name).length > 1)) {
    throw new Error('The browse link contains a repeated setting.');
  }
  const filter = params.get('FilterField1');
  const value = params.get('FilterValue1')?.trim();
  const termId = params.get('TermId');
  const sort = params.get('SortField');
  const direction = params.get('SortDir');

  if (filter === null && !params.has('FilterValue1') && termId === null) {
    if (sort === null && direction === null) return { kind: 'all' };
    if ((sort === browseFields.released || sort === browseFields.revised) && direction?.toLowerCase() === 'desc') {
      return { kind: 'date', field: sort };
    }
  } else if (sort === null && direction === null && value) {
    if ((filter === browseFields.letter || filter === 'FirstLetter') && termId === null) {
      if (value === 'All') return { kind: 'all' };
      if (value === numericTitles || value === '#0-9') return { kind: 'letter', value: numericTitles };
      if (/^[A-Z0-9]$/i.test(value)) return { kind: 'letter', value: value.toUpperCase() };
    }
    if ((filter === browseFields.type || filter === 'DSTType' || filter === browseFields.program || filter === 'Impacted') &&
        (termId === null || isGuid(termId))) {
      const field = filter === browseFields.type || filter === 'DSTType' ? browseFields.type : browseFields.program;
      return { kind: 'term', field, label: value, termId: termId || undefined };
    }
  }
  throw new Error('This browse link has an invalid filter or sort. Choose a browse option to start again.');
}

export const titleChoices = ['All', numericTitles, ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

export function firstLetters(value: string): string[] {
  return [value === '#0-9' ? numericTitles : value];
}
