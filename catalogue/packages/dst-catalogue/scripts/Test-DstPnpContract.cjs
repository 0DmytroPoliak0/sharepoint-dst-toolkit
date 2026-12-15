// Run offline against the deployed PnP source checkout, without connecting to SharePoint.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const sourceRoot = process.argv[2];
if (!sourceRoot) throw new Error('Pass the HealthBC PnP search-parts directory.');
const root = path.resolve(__dirname, '../src');
const modules = new Map();
const runtimeWindow = { location: { href: 'https://example.sharepoint.com/sites/dst/SitePages/Browse.aspx' } };
const externals = {
  '@microsoft/sp-core-library': { ServiceKey: { create: (name, ctor) => ({ name, ctor }) } },
  '@microsoft/sp-http': { SPHttpClient: { configurations: { v1: {} } } },
  '@microsoft/sp-property-pane': { PropertyPaneTextField: (key, options) => ({ key, options }) }
};
function load(file) {
  file = path.resolve(file);
  if (!file.endsWith('.ts')) file += '.ts';
  if (modules.has(file)) return modules.get(file);
  const module = { exports: {} };
  modules.set(file, module.exports);
  const requireLocal = name => {
    if (externals[name]) return externals[name];
    if (name.startsWith('.')) return load(path.resolve(path.dirname(file), name));
    throw new Error('Unexpected runtime dependency: ' + name);
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
  }).outputText, { module, exports: module.exports, require: requireLocal, URL, URLSearchParams, window: runtimeWindow });
  return module.exports;
}
const library = load(path.join(root, 'libraries/dstPnp/DstPnpLibrary.ts'));
const serviceFile = path.resolve(sourceRoot, 'src/services/extensibilityService/ExtensibilityService.ts');
const source = ts.createSourceFile(serviceFile, fs.readFileSync(serviceFile, 'utf8'), ts.ScriptTarget.Latest, true);
const service = source.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === 'ExtensibilityService');
const instantiate = service?.members.find(node => node.name?.getText(source) === 'instantiateLibrary');
if (!instantiate) throw new Error('Inspect this PnP version: the library loader could not be found.');
const probe = { module: { exports: {} }, dbg: () => {}, Log: { verbose: () => {} }, ExtensibilityService_ServiceKey: 'REPLACE_WITH_LOCAL_VALUE' };
vm.runInNewContext(ts.transpileModule(`class Probe { ${instantiate.getText(source)} } module.exports = new Probe();`, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
}).outputText, probe);
const loaded = probe.module.exports.instantiateLibrary(library, '87fb79cb-87b2-4eef-80b2-b264a5f42868');
assert.ok(loaded, 'The real PnP loader must discover exactly one extension entry point');
const definitions = loaded.getCustomDataSources();
assert.equal(definitions.length, 1);
const dataSource = new definitions[0].serviceKey.ctor({});
const webPartFile = path.resolve(sourceRoot, 'src/webparts/searchResults/SearchResultsWebPart.ts');
const webPartText = fs.readFileSync(webPartFile, 'utf8');
const guard = webPartText.match(/const isValidDataSource = ([\s\S]*?)\r?\n\s*};/);
if (!guard) throw new Error('Inspect this PnP version: its source validation method changed.');
const guardProbe = { module: { exports: {} } };
vm.runInNewContext(ts.transpileModule('const isValidDataSource = ' + guard[1] + '\n}; module.exports = isValidDataSource;', {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
}).outputText, guardProbe);
assert.equal(guardProbe.module.exports(dataSource), true, 'The source must satisfy the real PnP lifecycle guard');
const Handlebars = require(require.resolve('handlebars', { paths: [path.resolve(sourceRoot)] })).create();
Handlebars.registerHelper('JSONstringify', value => JSON.stringify(value));
Handlebars.registerHelper('getDate', value => value);
// PnP parses the template as HTML BEFORE Handlebars runs. Test that real order:
// naked iteration tags inside a tbody can be moved outside the table by the browser.
const { JSDOM } = require(require.resolve('jsdom', { paths: [path.resolve(sourceRoot)] }));
const domWindow = new JSDOM('').window;
const templateServiceFile = path.resolve(sourceRoot, 'src/services/templateService/TemplateService.ts');
const templateServiceSource = ts.createSourceFile(templateServiceFile, fs.readFileSync(templateServiceFile, 'utf8'), ts.ScriptTarget.Latest, true);
const templateServiceClass = templateServiceSource.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === 'TemplateService');
const markupMethod = templateServiceClass?.members.find(node => node.name?.getText(templateServiceSource) === 'getTemplateMarkup');
if (!markupMethod) throw new Error('Inspect this PnP version: its template extraction method changed.');
const markupProbe = { module: { exports: {} }, DOMParser: domWindow.DOMParser, Template_Content_Id: 'data-content' };
vm.runInNewContext(ts.transpileModule(`class Probe { ${markupMethod.getText(templateServiceSource)} } module.exports = new Probe();`, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
}).outputText, markupProbe);
const markup = markupProbe.module.exports.getTemplateMarkup(fs.readFileSync(path.resolve(__dirname, '../templates/dst-pnp-results.html'), 'utf8'));
const template = Handlebars.compile(markup);
const documentFor = context => new domWindow.DOMParser().parseFromString(template(context), 'text/html');
const templateContext = {
  theme: { palette: { themePrimary: '#005293', neutralLight: '#eee' } },
  data: { totalItemsCount: 873, browseHeading: 'Browse DSTs by type: Form', items: [
    { DSTTitle: '<script>unsafe</script>', DSTUrl: 'https://example.sharepoint.com/SitePages/DST.aspx?dstid=2547',
      DSTType: 'Form', DSTReleased: '2026-11-16T00:00:00Z' },
    { DSTTitle: 'Missing business ID', DSTUrl: '' }
  ] }, properties: { paging: { showPaging: true, itemsCountPerPage: 50 } }, paging: { currentPageNumber: 1 }
};
const html = template(templateContext);
assert.equal(documentFor(templateContext).querySelectorAll('tbody > tr').length, 2, 'PnP HTML extraction must preserve one populated table row per item');
assert.equal(documentFor(templateContext).querySelector('tbody > tr > td').textContent, '<script>unsafe</script>');
assert.ok(html.includes('data-current-items-count="2"'));
assert.equal((html.match(/<th scope="col">/g) || []).length, 8);
assert.ok(html.includes('&lt;script&gt;unsafe&lt;/script&gt;'));
assert.ok(!html.includes('<script>unsafe</script>'));
assert.equal((html.match(/<a href=/g) || []).length, 1, 'A missing ID must not create an item link');
assert.ok(template({ ...templateContext, data: { items: [], totalItemsCount: 0 } }).includes('No DSTs were found'));
const thirteen = { ...templateContext, data: { ...templateContext.data, totalItemsCount: 13, items: Array.from({ length: 13 }, (_, index) => ({
  DSTTitle: `Provincial DST ${index + 1}`, DSTUrl: `https://example.sharepoint.com/SitePages/DST.aspx?dstid=${index + 1}`,
  DSTType: 'Provincial DST', DSTLead: 'Program & services'
})) } };
const thirteenDocument = documentFor(thirteen);
assert.equal(thirteenDocument.querySelectorAll('tbody > tr').length, 13, 'The 13-result browse choice must render 13 data rows');
assert.equal(thirteenDocument.querySelectorAll('tbody a').length, 13);
assert.ok(thirteenDocument.querySelector('tbody').textContent.includes('Provincial DST 13'));
assert.equal(documentFor({ ...templateContext, data: { items: [], totalItemsCount: 0 } }).querySelectorAll('table').length, 0);
console.log('PASS: real HealthBC PnP library discovery and data-source lifecycle guard.');
console.log('PASS: real PnP HTML extraction then Handlebars rendering, including 13 populated rows, pagination, escaping and missing-ID behavior.');
console.log('PnP source version: ' + JSON.parse(fs.readFileSync(path.resolve(sourceRoot, 'package.json'), 'utf8')).version);
// Drive the actual library-backed source through the real PnP template extraction/rendering path.
async function verifyLibrarySource() {
  const settings = load(path.join(root, 'libraries/dstPnp/libraryBrowse.ts')).libraryDefaults();
  const fields = ['ID', 'ContentTypeId', ...Object.keys(settings).filter(key => key.endsWith('Property')).map(key => settings[key])];
  const schema = Array.from(new Set(fields)).map(InternalName => ({ InternalName,
    TypeAsString: InternalName === 'ID' ? 'Counter' : InternalName === 'ContentTypeId' ? 'ContentTypeId'
      : /ReleasedOn|RevisedDate/.test(InternalName) ? 'DateTime' : 'Text' }));
  const rows = Array.from({ length: 13 }, (_, index) => ({ ID: index + 1, Title: 'DST ' + String(index + 1), FHDSTID: 6500 + index,
    FHDSTType: { Label: 'Provincial DST', TermGuid: '11111111-2222-3333-4444-555555555555', WssId: 1 },
    FHDSTLastRevisedDate: index === 0 ? '2026-11-11T00:00:00Z' : null }));
  const ok = value => ({ ok: true, json: async () => value });
  const requests = [];
  dataSource.properties = {};
  dataSource.context = { pageContext: { web: { absoluteUrl: 'https://example.sharepoint.com/sites/dst' }, site: { absoluteUrl: 'https://example.sharepoint.com/sites/dst' } }, spHttpClient: {
    get: async url => {
      requests.push(url);
      return ok({ value: new URL(url).pathname.endsWith('/Fields') ? schema : [{ Name: 'FH DST Catalogue', Id: { StringValue: '0x0120D52000AABB' } }] });
    },
    post: async (url, config, options) => {
      requests.push(url);
      const body = JSON.parse(options.body);
      if (new URL(url).pathname.endsWith('/RenderListDataAsStream')) {
        assert.ok(body.parameters.ViewXml.includes('ContentTypeId'));
        assert.ok(body.parameters.ViewXml.includes('Scope="RecursiveAll"'));
        return ok({ Row: rows.map(row => ({ ID: String(row.ID) })) });
      }
      assert.ok(body.query.ViewXml.includes('<In>'));
      return ok({ value: rows.slice().reverse() });
    }
  } };
  await dataSource.onInit();
  const data = await dataSource.getData({ pageNumber: 1, itemsCountPerPage: 50 });
  const result = documentFor({ ...templateContext, data: { ...data, totalItemsCount: dataSource.getItemCount() } });
  assert.equal(dataSource.getItemCount(), 13);
  assert.equal(result.querySelectorAll('tbody > tr').length, 13);
  assert.equal(result.querySelectorAll('tbody a').length, 13);
  assert.equal(result.querySelector('tbody a').getAttribute('href'), 'https://example.sharepoint.com/sites/dst/SitePages/DST.aspx?dstid=6500');
  assert.ok(result.querySelector('tbody').textContent.includes('Provincial DST'));
  assert.ok(result.querySelector('tbody').textContent.includes('2026-11-11'));
  assert.ok(requests.every(url => !url.includes('/search/')));
  console.log('PASS: actual library-backed source -> 13 normalized records -> actual PnP HTML template, count, dates and business-ID links.');
}
verifyLibrarySource().then(() => domWindow.close(), error => { console.error(error); domWindow.close(); process.exitCode = 1; });
