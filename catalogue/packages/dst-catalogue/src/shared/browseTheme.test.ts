import type { IReadonlyTheme } from '@microsoft/sp-component-base';
import { applyBrowseTheme } from './browseTheme';

it('keeps the accent separate from link text and updates colours when the section theme changes', () => {
  const element = document.createElement('div');
  const theme = {
    palette: { themePrimary: '#008fff' },
    semanticColors: { link: '#323130', bodyText: '#323130', bodyBackground: '#fff', disabledText: '#888' }
  } as IReadonlyTheme;
  applyBrowseTheme(element, theme);
  expect(element.style.getPropertyValue('--dst-browse-accent')).toBe('#008fff');
  expect(element.style.getPropertyValue('--dst-browse-text')).toBe('#323130');

  applyBrowseTheme(element, {
    palette: { themePrimary: '#61b8ff' },
    semanticColors: { bodyText: '#fff', bodyBackground: '#222' }
  } as IReadonlyTheme);
  expect(element.style.getPropertyValue('--dst-browse-accent')).toBe('#61b8ff');
  expect(element.style.getPropertyValue('--dst-browse-text')).toBe('#fff');
  expect(element.style.getPropertyValue('--dst-browse-background')).toBe('#222');
  expect(element.style.getPropertyValue('--dst-browse-disabled-text')).toBe('');

  applyBrowseTheme(element, undefined);
  expect(element.style.length).toBe(0);
});
