interface IServiceError { message?: string | { value?: string }; }

/** Keep the service's reason visible instead of attributing every failure to search mappings. */
export function searchFailure(status: number, body: string, requestId: ReturnType<Headers['get']>, service = 'DST search'): Error {
  let reason = '';
  try {
    const json = JSON.parse(body) as { 'odata.error'?: IServiceError; error?: IServiceError };
    const message = (json['odata.error'] || json.error)?.message;
    reason = typeof message === 'string' ? message : message?.value || '';
  } catch {
    // SharePoint can return an Atom/XML error even when JSON was requested.
    if (body.trim().startsWith('<')) {
      const xml = new DOMParser().parseFromString(body, 'application/xml');
      if (xml.documentElement.localName === 'error') {
        reason = xml.getElementsByTagNameNS('*', 'message')[0]?.textContent || '';
      }
    }
  }
  reason = reason.replace(/\s+/g, ' ').trim().slice(0, 600);
  const detail = reason ? `: ${reason}` : '. SharePoint did not provide an error message; check the failed request’s Response in browser Network tools.';
  const correlation = requestId ? ` Request ID: ${requestId}.` : '';
  return new Error(`${service} returned HTTP ${status}${detail}${correlation}`);
}
