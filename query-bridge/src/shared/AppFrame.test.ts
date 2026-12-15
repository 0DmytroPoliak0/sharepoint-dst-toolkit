import { AppFrame } from './AppFrame';

describe('embedded player lifecycle', () => {
  let root: HTMLDivElement;
  let player: AppFrame;
  beforeEach(() => { root = document.createElement('div'); player = new AppFrame(root); });
  it('keeps the existing iframe for layout-only updates', () => {
    player.show('https://apps.powerapps.com/play/app?DSTID=3', 'DST details', 700);
    const first = root.querySelector('iframe');
    expect(first?.allow).toBe("clipboard-write 'src'");
    expect(first?.allowFullscreen).toBe(true);
    player.show('https://apps.powerapps.com/play/app?DSTID=3', 'New title', 800);
    expect(root.querySelector('iframe')).toBe(first);
    expect(first?.title).toBe('New title');
    expect(first?.style.height).toBe('800px');
  });
  it.each([723, '723', 250, 1801])('applies the exact pixel height %s', height => {
    player.show('https://apps.powerapps.com/play/app?DSTID=3', 'DST', height);
    expect(root.querySelector('iframe')?.style.height).toBe(`${height}px`);
  });
  it.each(['', 'abc', 0, -1, 723.5, Infinity])('uses the default for an invalid saved height %s', height => {
    player.show('https://apps.powerapps.com/play/app?DSTID=3', 'DST', height);
    expect(root.querySelector('iframe')?.style.height).toBe('700px');
  });
  it('relaunches the player for a new ID and when navigating back', () => {
    const firstUrl = 'https://apps.powerapps.com/play/app?DSTID=3';
    player.show(firstUrl, 'DST', 700);
    const first = root.querySelector('iframe');
    player.show('https://apps.powerapps.com/play/app?DSTID=6', 'DST', 700);
    const second = root.querySelector('iframe');
    expect(second).not.toBe(first);
    expect(second?.src).toContain('DSTID=6');
    expect(second?.allow).toBe("clipboard-write 'src'");
    player.show(firstUrl, 'DST', 700);
    expect(root.querySelector('iframe')).not.toBe(second);
    expect(root.querySelector('iframe')?.src).toBe(firstUrl);
  });
  it('removes stale details on missing or invalid ID and writes messages as text', () => {
    player.show('https://apps.powerapps.com/play/app?DSTID=3', 'DST', 700);
    player.message('<script>invalid</script>');
    expect(root.querySelector('iframe')).toBeNull();
    expect(root.querySelector('script')).toBeNull();
    expect(root.textContent).toBe('<script>invalid</script>');
  });
});
