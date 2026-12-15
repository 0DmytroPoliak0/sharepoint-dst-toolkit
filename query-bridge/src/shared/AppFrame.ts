export function parseFrameHeight(value: number | string): number | undefined {
  const height = Number(value);
  return Number.isSafeInteger(height) && height > 0 ? height : undefined;
}

/** Retain the player across unrelated page/property updates to avoid repeated sign-in/startup. */
export class AppFrame {
  private frame: HTMLIFrameElement | undefined;
  private currentUrl: string | undefined;

  public constructor(private readonly root: HTMLElement) {}

  public message(text: string): void {
    this.root.textContent = '';
    this.frame = undefined;
    this.currentUrl = undefined;
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = text;
    this.root.appendChild(message);
  }

  public show(url: string, title: string, height: number | string): void {
    if (!this.frame || this.currentUrl !== url) {
      this.root.textContent = '';
      this.frame = document.createElement('iframe');
      this.frame.allow = "clipboard-write 'src'";
      this.frame.src = url;
      this.frame.style.width = '100%';
      this.frame.style.border = '0';
      this.frame.style.display = 'block';
      this.frame.allowFullscreen = true;
      this.root.appendChild(this.frame);
      this.currentUrl = url;
    }
    this.frame.title = title || 'Power App';
    this.frame.style.height = `${parseFrameHeight(height) ?? 700}px`;
  }
}
