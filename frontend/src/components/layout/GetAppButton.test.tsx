import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANDROID_APP_PATH, GetAppButton } from './GetAppButton';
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

  it('explains Add to Home Screen for an iPhone', async () => {
    render(<Harness />);
    const panel = await openPanel();

    expect(within(panel).getByText(/Add to Home Screen/)).toBeInTheDocument();
  });

  it('shows the browser steps while no install prompt is available', async () => {
    render(<Harness />);
    const panel = await openPanel();

    expect(within(panel).queryByRole('button', { name: 'Install on this device' })).toBeNull();
    expect(
      within(panel).getByText(/install icon at the right end of the address bar/),
    ).toBeVisible();
  });

  it('installs from the browser prompt, and the button stays afterwards', async () => {
    render(<Harness />);
    const { event, prompt } = offerInstall();
    const panel = await openPanel();

    // The browser's own banner is held back so this is the one place to install.
    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(within(panel).getByRole('button', { name: 'Install on this device' }));

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(await within(panel).findByText('Installed on this device')).toBeVisible();
    await userEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(await screen.findByRole('button', { name: 'Get the app' })).toBeInTheDocument();
  });

  it('keeps the button and the other ways to get the app after the prompt is dismissed', async () => {
    render(<Harness />);
    offerInstall('dismissed');
    const panel = await openPanel();

    await userEvent.click(within(panel).getByRole('button', { name: 'Install on this device' }));

    expect(await within(panel).findByText(/you closed the prompt/)).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /Download Android app/ })).toBeVisible();
    // The page behind an open panel is hidden from screen readers, hence `hidden`.
    expect(screen.getByRole('button', { name: 'Get the app', hidden: true })).toBeInTheDocument();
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

  it('is not shown inside the installed app itself', () => {
    stubDisplayMode(true);
    render(<Harness />);

    expect(screen.queryByRole('button', { name: 'Get the app' })).not.toBeInTheDocument();
  });
});
