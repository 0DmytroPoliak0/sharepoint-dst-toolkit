import { positiveWholeNumber, IAppSettings, powerAppUrl } from './urls';

const page = 'https://example.sharepoint.com/sites/dst/SitePages/DST.aspx';
const settings: IAppSettings = {
  appUrl: 'https://apps.powerapps.com/play/e/env/a/app?tenantId=tenant&source=website&DSTID=old',
  pageParameter: 'dstID', appParameter: 'DSTID', numericId: true
};

describe('page/app parameter contract', () => {
  it.each([undefined, null, '', 'NaN', -1, 0, 1.5, '1,000', '9007199254740992'])('rejects invalid numeric parameter %s', value => {
    expect(() => positiveWholeNumber(value)).toThrow();
  });
  it.each(['dstID', 'dstid', 'DSTID', 'DsTiD'])('maps %s to DSTID and replaces the old app value', name => {
    const result = new URL(powerAppUrl(settings, `${page}?${name}=303&xsdata=ignore&tenantId=bad`) as string);
    expect(result.searchParams.getAll('DSTID')).toEqual(['303']);
    expect(result.searchParams.get('tenantId')).toBe('tenant');
    expect(result.searchParams.get('source')).toBe('iframe');
    expect(result.searchParams.has('xsdata')).toBe(false);
    expect(result.searchParams.has('dstID')).toBe(false);
  });
  it('uses the exact app parameter casing configured by the page author', () => {
    const appUrl = 'https://apps.powerapps.com/play/e/env/a/app?tenantId=tenant';
    const url = powerAppUrl({ ...settings, appUrl, pageParameter: 'dstid', appParameter: 'DstId' }, `${page}?DSTID=303`);
    const result = new URL(url as string);
    expect(result.searchParams.get('DstId')).toBe('303');
    expect(result.searchParams.has('DSTID')).toBe(false);
  });
  it('does not launch a stale app when the page parameter is missing', () => {
    expect(powerAppUrl(settings, page)).toBeUndefined();
    expect(powerAppUrl(settings, `${page}?otherId=3`)).toBeUndefined();
    expect(powerAppUrl(settings, `${page}?DSTID=`)).toBeUndefined();
  });
  it.each(['dstID', 'DSTID'])('rejects ambiguous duplicate values when the second name is %s', name => {
    expect(() => powerAppUrl(settings, `${page}?dstID=3&${name}=6`)).toThrow('more than once');
  });
  it('encodes a reusable text parameter without injecting another parameter', () => {
    const text = 'A&B + /é';
    const url = powerAppUrl({ ...settings, numericId: false }, `${page}?dstID=${encodeURIComponent(text)}`);
    const result = new URL(url as string);
    expect(result.searchParams.get('DSTID')).toBe(text);
    expect(result.searchParams.has('B')).toBe(false);
  });
  it.each(['tenantId', 'source', 'hint', 'authmode'])('does not let page data override %s', appParameter => {
    expect(() => powerAppUrl({ ...settings, appParameter }, `${page}?dstID=3`)).toThrow();
  });
  it.each(['https://evil.example/play/app', 'http://apps.powerapps.com/play/app', 'https://apps.powerapps.com.evil.example/play/app', 'https://apps.powerapps.com:444/play/app'])('rejects unsupported app link %s', appUrl => {
    expect(() => powerAppUrl({ ...settings, appUrl }, `${page}?dstID=3`)).toThrow();
  });
});
