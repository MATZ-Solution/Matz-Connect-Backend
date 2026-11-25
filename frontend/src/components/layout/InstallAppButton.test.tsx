import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstallAppButton } from './InstallAppButton';
import { useInstallApp } from './useInstallApp';

function Harness() {
  const { kind, install } = useInstallApp();
  return <InstallAppButton kind={kind} onInstall={install} />;
}

/** Chrome and Edge hand the page an install prompt through this event. */
function offerInstall() {
  const prompt = vi.fn(() => Promise.resolve());
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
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

beforeEach(() => stubDisplayMode(false));
afterEach(() => vi.unstubAllGlobals());

describe('Install app (DEC-033)', () => {
  it('shows nothing until the browser can install the app', () => {
    render(<Harness />);

    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('offers the install once the browser allows it, and installs on a tap', async () => {
    render(<Harness />);
    const { event, prompt } = offerInstall();

    // The browser's own banner is held back so the button is the one place to install.
    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(await screen.findByRole('button', { name: 'Install app' }));

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('goes away once the app is installed', async () => {
    render(<Harness />);
    offerInstall();
    await screen.findByRole('button', { name: 'Install app' });

    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });

    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('is not shown inside the installed app itself', () => {
    stubDisplayMode(true);
    render(<Harness />);
    offerInstall();

    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('explains Add to Home Screen on an iPhone, which has no install prompt', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1',
    );
    render(<Harness />);

    await userEvent.click(await screen.findByRole('button', { name: 'Install app' }));

    expect(await screen.findByText(/Add to Home Screen/)).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
