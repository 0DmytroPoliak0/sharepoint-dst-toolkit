// Exercise the real query-string token method from a specified PnP source checkout.
// This checks URL decoding and token replacement. Run the indexed-result test in PNP-TEST.md on SharePoint.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const sourceRoot = process.argv[2];
if (!sourceRoot) throw new Error('Pass the PnP search-parts directory as the first argument.');
const tokenFile = path.resolve(sourceRoot, 'src/services/tokenService/TokenService.ts');
const text = fs.readFileSync(tokenFile, 'utf8');
const source = ts.createSourceFile(tokenFile, text, ts.ScriptTarget.Latest, true);
const service = source.statements.find(statement => ts.isClassDeclaration(statement) && statement.name?.text === 'TokenService');
const method = service?.members.find(member => member.name?.getText(source) === 'replaceQueryStringTokens');
if (!method) throw new Error('The PnP query-string resolver could not be found. Inspect this source version before testing.');

const probe = ts.transpileModule(
  `class QueryStringProbe { ${method.getText(source)} } module.exports = new QueryStringProbe();`,
  { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }
).outputText;
const context = {
  module: { exports: {} },
  window: { location: { href: '' } },
  URL,
  URLSearchParams
};
vm.runInNewContext(probe, context);
const resolve = input => context.module.exports.replaceQueryStringTokens(input);

const browseFile = path.resolve(__dirname, '../src/shared/browse.ts');
const browseModule = { module: { exports: {} }, URL, URLSearchParams };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(browseFile, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS }
}).outputText, Object.assign(browseModule, { exports: browseModule.module.exports }));
const { browseUrl, browseFields } = browseModule.module.exports;
const base = new URL('https://example.sharepoint.com/sites/dst/SitePages/Browse.aspx');

const cases = [
  { selection: { kind: 'letter', value: 'P' }, expected: 'FHDSTFirstLetter=P' },
  { selection: { kind: 'letter', value: '#' }, expected: 'FHDSTFirstLetter=#' },
  { selection: { kind: 'term', field: browseFields.type, label: 'Form' }, expected: 'FHDSTType=Form' },
  { selection: { kind: 'term', field: browseFields.program, label: 'Audiology' }, expected: 'FHDSTImpacted=Audiology' },
  { selection: { kind: 'term', field: browseFields.program, label: "Board & Directors' Office" }, expected: "FHDSTImpacted=Board & Directors' Office" }
];
for (const test of cases) {
  context.window.location.href = browseUrl(base, test.selection);
  assert.equal(resolve('{QueryString.FilterField1}={QueryString.FilterValue1}'), test.expected);
}
for (const field of [browseFields.released, browseFields.revised]) {
  context.window.location.href = browseUrl(base, { kind: 'date', field });
  assert.equal(resolve('{QueryString.SortField}={QueryString.SortDir}'), field + '=Desc');
}
context.window.location.href = browseUrl(base, { kind: 'all' });
assert.equal(resolve('{?QueryString.FilterField1}{?QueryString.FilterValue1}'), '');
console.log('PASS. All 8 generated browse URL cases resolved through the HealthBC PnP query-string method.');
console.log('Source ' + tokenFile);
console.log('PnP version ' + JSON.parse(fs.readFileSync(path.resolve(sourceRoot, 'package.json'), 'utf8')).version);
