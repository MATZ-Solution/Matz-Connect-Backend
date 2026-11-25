import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANDROID_APP_PATH, GetAppButton } from './GetAppButton';
import { resetInstallPrompt, startInstallPromptCapture } from './installPrompt';
import { useInstallApp } from './useInstallApp';

function Harness() {
  const app = useInstallApp();
  return app.standalone ? null : <GetAppButton app={app} />;
}

/** Chrome and Edge hand the page an install prompt through this event. */
function offerInstall(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const prompt = vi.fn(() => Promise.resolve());
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
}

function stubDisplayMode(standalone: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: standalone && query.includes('standalone'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

const openPanel = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Get the app' }));
  return screen.findByRole('dialog', { name: /Get the app/ });
};

beforeEach(() => stubDisplayMode(false));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetInstallPrompt();
});

describe('Get the app (DEC-035)', () => {
  it('is always there, even before the browser offers an install prompt', () => {
    render(<Harness />);

    expect(screen.getByRole('button', { name: 'Get the app' })).toBeInTheDocument();
  });

  it('offers the Android file as a download from the site itself', async () => {
    render(<Harness />);
    const panel = await openPanel();

    const link = within(panel).getByRole('link', { name: /Download Android app/ });
    expect(link).toHaveAttribute('href', ANDROID_APP_PATH);
    expect(link).toHaveAttribute('download', 'matz-daily-log.apk');
  });

  it('has a button for iPhone and iPad that shows how to Add to Home Screen', async () => {
    render(<Harness />);
    const panel = await openPanel();

    expect(within(panel).queryByText(/tap the Share button/)).toBeNull();
    await userEvent.click(within(panel).getByRole('button', { name: 'Add to Home Screen' }));

    expect(await within(panel).findByText(/tap the Share button/)).toBeVisible();
  });

  it('opens the Share sheet from that button on an iPhone', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1',
    );
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<Harness />);
    const panel = await openPanel();

    await userEvent.click(within(panel).getByRole('button', { name: 'Add to Home Screen' }));

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: window.location.origin }));
    Reflect.deleteProperty(navigator, 'share');
  });

  it('does not open a Share sheet on a computer, only shows the steps', async () => {
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<Harness />);
    const panel = await openPanel();

    await userEvent.click(within(panel).getByRole('button', { name: 'Add to Home Screen' }));

    expect(share).not.toHaveBeenCalled();
    Reflect.deleteProperty(navigator, 'share');
  });

  it('always has an install button for Windows and Mac, and shows the browser steps when there is no prompt', async () => {
    render(<Harness />);
    const panel = await openPanel();

    expect(
      within(panel).queryByText(/install icon at the right end of the address bar/),
    ).toBeNull();
    await userEvent.click(within(panel).getByRole('button', { name: 'Install on this computer' }));

    expect(
      await within(panel).findByText(/install icon at the right end of the address bar/),
    ).toBeVisible();
  });

  it("opens the browser's own install popup with one click on a computer", async () => {
    render(<Harness />);
    const { event, prompt } = offerInstall();

    // The browser's own banner is held back so this button is the one place to install.
    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Get the app' }));

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does the same when the browser announced the install before the button existed', async () => {
    // Chrome announces it once, as the page loads, before sign-in: listening starts at page load.
    startInstallPromptCapture();
    const { prompt } = offerInstall();
    render(<Harness />);

    await userEvent.click(screen.getByRole('button', { name: 'Get the app' }));

    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it('stays on the page after installing, and then shows that it is installed', async () => {
    render(<Harness />);
    offerInstall('accepted');
    await userEvent.click(screen.getByRole('button', { name: 'Get the app' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Get the app' }));
    const panel = await screen.findByRole('dialog', { name: /Get the app/ });

    expect(within(panel).getByText('Installed on this device')).toBeVisible();
    await userEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(await screen.findByRole('button', { name: 'Get the app' })).toBeInTheDocument();
  });

  it('keeps the button, and the other ways to get the app, after the popup is closed', async () => {
    render(<Harness />);
    offerInstall('dismissed');
    await userEvent.click(screen.getByRole('button', { name: 'Get the app' }));

    // The browser gives each popup once, so the next click opens the panel instead.
    await userEvent.click(await screen.findByRole('button', { name: 'Get the app' }));
    const panel = await screen.findByRole('dialog', { name: /Get the app/ });

    expect(within(panel).getByText(/you closed the prompt/)).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /Download Android app/ })).toBeVisible();
  });

  it('opens the panel on an Android phone, which also has the app file to download', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
    );
    render(<Harness />);
    const { prompt } = offerInstall();

    await userEvent.click(screen.getByRole('button', { name: 'Get the app' }));
    const panel = await screen.findByRole('dialog', { name: /Get the app/ });

    expect(prompt).not.toHaveBeenCalled();
    await userEvent.click(within(panel).getByRole('button', { name: 'Install on this computer' }));
    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it('reopens as many times as it is used', async () => {
    render(<Harness />);

    for (let time = 0; time < 3; time += 1) {
      const panel = await openPanel();
      await userEvent.click(within(panel).getByRole('button', { name: 'Close' }));
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
    expect(screen.getByRole('button', { name: 'Get the app' })).toBeInTheDocument();
  });

  it('shows the installed message once the app is installed', async () => {
    render(<Harness />);
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    const panel = await openPanel();

    expect(within(panel).getByText('Installed on this device')).toBeVisible();
  });

  it('has a plain white button for the top bar on a phone that opens the same panel', async () => {
    function BarHarness() {
      const app = useInstallApp();
      return <GetAppButton app={app} placement="bar" />;
    }
    render(<BarHarness />);

    const button = screen.getByRole('button', { name: 'Get the app' });
    expect(button).toHaveTextContent('Get the app');
    // No movement on the phone: no animation and no transition.
    expect(['none', '']).toContain(getComputedStyle(button).animationName);
    await userEvent.click(button);
    expect(await screen.findByRole('dialog', { name: /Get the app/ })).toBeVisible();
  });

  it('is not shown inside the installed app itself', () => {
    stubDisplayMode(true);
    render(<Harness />);

    expect(screen.queryByRole('button', { name: 'Get the app' })).not.toBeInTheDocument();
  });
});
