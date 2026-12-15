import * as React from 'react';
import { useEffect, useState } from 'react';
import styles from './DstCatalogue.module.scss';
import type { IDstCatalogueProps } from './IDstCatalogueProps';
import { browseFields, BrowseSelection, browseUrl, cataloguePage, titleChoices } from '../../../shared/browse';
import { ITermOption, loadTermOptions } from '../../../shared/termStore';

interface IOptionsState {
  setId: string;
  options: ITermOption[];
  message?: string;
  retry?: () => void;
}

function useTermOptions(setId: string, client: IDstCatalogueProps['spHttpClient'], webUrl: string): IOptionsState {
  const [state, setState] = useState<IOptionsState>({ setId: '', options: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!setId.trim()) return;
    let active = true;
    setState({ setId: '', options: [] });
    loadTermOptions(client, webUrl, setId).then(options => {
      if (active) setState({ setId, options, message: options.length ? undefined : 'No available terms were returned. Check the configured ID and term availability in this tenant.' });
    }).catch(error => {
      if (active) setState({ setId, options: [], message: (error as Error).message });
    });
    return () => { active = false; };
  }, [setId, client, webUrl, attempt]);

  if (!setId.trim()) return { setId, options: [], message: 'Set the term set or parent term ID in the web part settings.' };
  return state.setId === setId ? { ...state, retry: state.message ? () => setAttempt(value => value + 1) : undefined } :
    { setId, options: [], message: 'Loading terms…' };
}

interface IBrowseChoice {
  value: string;
  label: string;
  selection: BrowseSelection;
}

interface IBrowseSelectProps {
  label: string;
  choices: IBrowseChoice[];
  onSelect: (selection: BrowseSelection) => void;
  message?: string;
  onRetry?: () => void;
}

const BrowseSelect: React.FC<IBrowseSelectProps> = ({ label, choices, onSelect, message, onRetry }) => (
  <div>
    <label className={styles.filterButton}>
      <svg className={styles.chevron} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M2 6l8 8 8-8" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className={styles.filterLabel} aria-hidden="true">{label}</span>
      <select
        aria-label={label}
        value=""
        disabled={!choices.length}
        onChange={event => {
          const choice = choices.find(item => item.value === event.currentTarget.value);
          if (choice) onSelect(choice.selection);
        }}
      >
        <option value="" disabled hidden>{label}</option>
        {choices.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
      </select>
    </label>
    {message && <div className={styles.filterMessage} role="status">
      {message}
      {onRetry && <button type="button" className={styles.retryButton} onClick={onRetry} aria-label={`Retry loading ${label.toLowerCase()}`}>Try again</button>}
    </div>}
  </div>
);

const azChoices: IBrowseChoice[] = titleChoices.map(value => ({
  label: value === '#' ? '#0-9' : value,
  value,
  selection: value === 'All' ? { kind: 'all' } : { kind: 'letter', value }
}));

const dateChoices: IBrowseChoice[] = [
  { label: 'Released date', value: 'released', selection: { kind: 'date', field: browseFields.released } },
  { label: 'Revised date', value: 'revised', selection: { kind: 'date', field: browseFields.revised } }
];

const DstCatalogue: React.FC<IDstCatalogueProps> = props => {
  const programs = useTermOptions(props.programTermSetId, props.spHttpClient, props.webAbsoluteUrl);
  const types = useTermOptions(props.typeTermSetId, props.spHttpClient, props.webAbsoluteUrl);
  let target: URL;
  try {
    target = cataloguePage(props.webAbsoluteUrl, props.browsePageUrl, 'Browse');
  } catch (error) {
    return <p role="alert">{(error as Error).message}</p>;
  }
  const goToBrowse = (selection: BrowseSelection): void => window.location.assign(browseUrl(target, selection));

  return (
    <section className={styles.dstCatalogue}>
      <h3 className={styles.webPartTitle}>{props.webPartTitle}</h3>
      <div className={styles.filterSection}>
        <BrowseSelect label="By program/network/profession" onSelect={goToBrowse} message={programs.message} onRetry={programs.retry}
          choices={programs.options.map(({ label, value }) => ({
            label, value, selection: { kind: 'term', field: browseFields.program, label, termId: value }
          }))}
        />
        <BrowseSelect label="By type" onSelect={goToBrowse} message={types.message} onRetry={types.retry}
          choices={types.options.map(({ label, value }) => ({
            label, value, selection: { kind: 'term', field: browseFields.type, label, termId: value }
          }))}
        />
        <BrowseSelect label="By released/revised date" choices={dateChoices} onSelect={goToBrowse} />
        <BrowseSelect label="By title a-z" choices={azChoices} onSelect={goToBrowse} />
      </div>
    </section>
  );
};

export default DstCatalogue;
