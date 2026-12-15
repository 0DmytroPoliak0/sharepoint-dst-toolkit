import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { SPHttpClient } from '@microsoft/sp-http';
import { browseFields, BrowseSelection } from '../../../shared/browse';
import { dstDetailUrl, getBrowsePage, IBrowseResultPage, IBrowseSearchSettings, lastStartRow, metadataLabels, pageSize } from '../../../shared/browseSearch';
import styles from './DstBrowseResults.module.scss';

interface IBrowseResultsProps {
  client: SPHttpClient;
  webUrl: string;
  settings: IBrowseSearchSettings;
  selection: BrowseSelection;
  detailsPage: URL;
}

interface IPageState {
  start: number;
  results?: IBrowseResultPage;
  error?: string;
}

const columns = [
  ['type', 'Type'],
  ['status', 'Status'],
  ['lead', 'Lead'],
  ['population', 'Population'],
  ['applicableSites', 'Applicable sites'],
  ['released', 'Released'],
  ['revised', 'Revised']
] as const;

function selectionText(selection: BrowseSelection): string {
  switch (selection.kind) {
    case 'letter': return `By title a-z · ${selection.value === '#' ? '#0-9' : selection.value}`;
    case 'term': return `${selection.field === browseFields.type ? 'By type' : 'By program/network/profession'} · ${selection.label}`;
    case 'date': return selection.field === browseFields.released ? 'By released date · Newest first' : 'By revised date · Newest first';
    default: return 'All DSTs · By title a-z';
  }
}

export const DstBrowseResults: React.FC<IBrowseResultsProps> = ({ client, webUrl, settings, selection, detailsPage }) => {
  const [start, setStart] = useState(0);
  const [page, setPage] = useState<IPageState>();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    setPage(undefined);
    getBrowsePage(client, webUrl, settings, selection, start).then(results => {
      if (active) setPage({ start, results });
    }).catch(error => {
      if (active) setPage({ start, error: (error as Error).message });
    });
    return () => { active = false; };
  }, [client, webUrl, settings, selection, start]);

  const current = page?.start === start ? page : undefined;
  const results = current?.results;
  const canAdvance = results && results.rows.length === pageSize && results.total > start + pageSize && start + pageSize <= lastStartRow;
  const goToPage = (offset: number): void => {
    setStart(offset);
    heading.current?.focus();
  };

  return (
    <section className={styles.results} aria-label="DST browse results">
      <h3 ref={heading} tabIndex={-1}>Browse DST catalogue</h3>
      <p className={styles.selection}>{selectionText(selection)}</p>
      {!current && <p role="status">Loading DSTs…</p>}
      {current?.error && <p role="alert">{current.error}</p>}
      {results && results.rows.length === 0 && <p role="status">No DSTs match this browse selection.</p>}
      {results && results.rows.length > 0 && (
        <div className={styles.tableContainer} role="region" tabIndex={0} aria-label="DST results table">
          <table>
            <thead>
              <tr><th scope="col">DST</th>{columns.map(([field, title]) => <th scope="col" key={field}>{title}</th>)}</tr>
            </thead>
            <tbody>
              {results.rows.map(row => {
                const read = (key: keyof IBrowseSearchSettings): string => row[(settings[key] || '').trim().toLowerCase()] || '';
                const title = read('titleSort') || row.title || 'Untitled DST';
                const link = dstDetailUrl(detailsPage, read('dstId'));
                return (
                  <tr key={row.docid}>
                    <td>{link ? <a href={link}>{title}</a> : <>{title}<br /><small>DST ID unavailable</small></>}</td>
                    {columns.map(([field]) => {
                      const value = read(field);
                      const display = field === 'released' || field === 'revised'
                        ? value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || value
                        : metadataLabels(value);
                      return <td key={field}>{display}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(start > 0 || canAdvance) && (
        <nav className={styles.pager} aria-label="Browse results pages">
          <button type="button" disabled={start === 0} onClick={() => goToPage(start - pageSize)}>Previous</button>
          <span aria-live="polite">Page {start / pageSize + 1}</span>
          <button type="button" disabled={!canAdvance} onClick={() => goToPage(start + pageSize)}>Next</button>
        </nav>
      )}
    </section>
  );
};
