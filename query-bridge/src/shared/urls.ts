export interface IAppSettings {
  appUrl: string;
  pageParameter: string;
  appParameter: string;
  numericId: boolean;
}

// Keep page data separate from player/authentication options controlled by the author.
const reservedParameters: string[] = [
  'tenantid', 'source', 'hint', 'authmode', 'sourcetime', 'screenid',
  'app-id', 'appname', 'appid', 'environmentid', 'debug', 'hidenavbar',
  'locale', 'packageproperties', 'skipappmetadata', 'skipautosave',
  'skipstartup', 'testcaseid', 'testid', 'testkey', 'testmethod',
  'testreportid', 'testresultid', 'testresults', 'testsessionid'
];

export function parameterName(value: string): string {
  const name = (value || '').trim();
  if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name)) {
    throw new Error('Use a query parameter name containing letters, numbers or underscores.');
  }
  return name;
}

export function positiveWholeNumber(value: unknown): string {
  const id = value === undefined || value === null ? '' : String(value).trim();
  if (!/^[0-9]+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    throw new Error('The parameter must contain a positive whole number.');
  }
  return String(Number(id));
}

export function powerAppUrl(settings: IAppSettings, currentUrl: string): string | undefined {
  if (!(settings.appUrl || '').trim()) throw new Error('Edit this web part and enter the Power App web link.');
  const app = new URL(settings.appUrl.trim());
  if (app.protocol !== 'https:' || app.hostname !== 'apps.powerapps.com' || app.port ||
      app.username || app.password || !/^\/play(?:\/|$)/i.test(app.pathname)) {
    throw new Error('Use an HTTPS Power App play link from apps.powerapps.com.');
  }
  const source = parameterName(settings.pageParameter).toLowerCase();
  const destination = parameterName(settings.appParameter);
  if (reservedParameters.indexOf(destination.toLowerCase()) !== -1) {
    throw new Error('The app parameter name is reserved by the Power Apps player.');
  }
  const values: string[] = [];
  new URL(currentUrl).searchParams.forEach((value, name) => {
    if (name.toLowerCase() === source) values.push(value);
  });
  if (!values.length || (values.length === 1 && !values[0].trim())) return undefined;
  if (values.length !== 1) throw new Error('The page URL contains this parameter more than once.');
  const value = settings.numericId ? positiveWholeNumber(values[0]) : values[0];
  if (value.length > 512) throw new Error('The page parameter is too long.');
  app.hash = '';
  app.searchParams.set('source', 'iframe');
  app.searchParams.set(destination, value);
  return app.href;
}
