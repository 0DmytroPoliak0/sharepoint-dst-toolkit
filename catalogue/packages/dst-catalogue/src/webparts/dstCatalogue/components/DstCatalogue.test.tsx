jest.mock('./DstCatalogue.module.scss', () => ({}), { virtual: true });
jest.mock('../../../shared/termStore', () => ({
  loadTermOptions: jest.fn().mockResolvedValue([{ label: 'Form', value: '11111111-2222-3333-4444-555555555555' }])
}));

import * as React from 'react';
import * as ReactDom from 'react-dom';
import { act } from 'react-dom/test-utils';
import type { SPHttpClient } from '@microsoft/sp-http';
import DstCatalogue from './DstCatalogue';
import { loadTermOptions } from '../../../shared/termStore';
import type { IDstCatalogueProps } from './IDstCatalogueProps';

const props: IDstCatalogueProps = {
  description: '', webPartTitle: 'Browse DST catalogue', isDarkTheme: false, environmentMessage: '',
  hasTeamsContext: false, userDisplayName: '', browsePageUrl: '',
  typeTermSetId: '11111111-2222-3333-4444-555555555555',
  programTermSetId: '11111111-2222-3333-4444-555555555555',
  spHttpClient: {} as SPHttpClient, webAbsoluteUrl: 'https://example.sharepoint.com/sites/dst'
};

it('uses the parent heading style and presents native selectors with the numeric-title marker', async () => {
  const root = document.createElement('div');
  await act(async () => {
    ReactDom.render(<DstCatalogue {...props} />, root);
  });
  try {
    expect(root.querySelector('h3')?.textContent).toBe('Browse DST catalogue');
    expect(root.querySelectorAll('select')).toHaveLength(4);
    const title = root.querySelector('select[aria-label="By title a-z"]');
    expect(title?.querySelector('option[value="#"]')?.textContent).toBe('#0-9');
    expect(title?.querySelector('option[value="All"]')?.textContent).toBe('All');
    expect(root.querySelector('select[aria-label="By type"]')?.querySelectorAll('option')).toHaveLength(2);
    expect(root.querySelector('select[aria-label="By type"]')?.hasAttribute('disabled')).toBe(false);
    expect(root.querySelector('select[aria-label="By released/revised date"]')).not.toBeNull();
  } finally {
    act(() => { ReactDom.unmountComponentAtNode(root); });
  }
});

it('can retry a failed taxonomy read without disabling the other working menus', async () => {
  const loader = loadTermOptions as jest.MockedFunction<typeof loadTermOptions>;
  loader.mockClear();
  loader.mockRejectedValueOnce(new Error('SharePoint could not read the term set (HTTP 503).'));
  const root = document.createElement('div');
  await act(async () => { ReactDom.render(<DstCatalogue {...props} />, root); });
  try {
    const program = root.querySelector('select[aria-label="By program/network/profession"]') as HTMLSelectElement;
    expect(program.disabled).toBe(true);
    expect((root.querySelector('select[aria-label="By type"]') as HTMLSelectElement).disabled).toBe(false);
    const retry = root.querySelector('button[aria-label="Retry loading by program/network/profession"]') as HTMLButtonElement;
    expect(retry).not.toBeNull();
    await act(async () => { retry.click(); });
    expect(program.disabled).toBe(false);
    expect(program.querySelector('option[value="11111111-2222-3333-4444-555555555555"]')?.textContent).toBe('Form');
    expect(root.querySelector('button')).toBeNull();
    expect(loader).toHaveBeenCalledTimes(3);
  } finally {
    act(() => { ReactDom.unmountComponentAtNode(root); });
  }
});
