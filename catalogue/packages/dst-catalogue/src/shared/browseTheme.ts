import type { IReadonlyTheme } from '@microsoft/sp-component-base';

/** Keep colours scoped to this web part, including section theme changes. */
export function applyBrowseTheme(element: HTMLElement, theme: IReadonlyTheme | undefined): void {
  const colors = theme?.semanticColors;
  const tokens: Record<string, string | undefined> = {
    '--dst-browse-accent': theme?.palette?.themePrimary,
    '--dst-browse-text': colors?.bodyText,
    '--dst-browse-background': colors?.bodyBackground,
    '--dst-browse-hover-background': colors?.buttonBackgroundHovered,
    '--dst-browse-disabled-text': colors?.disabledText
  };
  Object.keys(tokens).forEach(name => {
    const value = tokens[name];
    if (value) element.style.setProperty(name, value);
    else element.style.removeProperty(name);
  });
}
