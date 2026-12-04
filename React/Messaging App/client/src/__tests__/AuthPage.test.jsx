import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import AuthPage from '../pages/AuthPage';
import * as api from '../api/client';

function renderAuth() {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <AuthPage />
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('AuthPage', () => {
  it('toggles between sign in and create account and validates matching passwords', async () => {
    const user = userEvent.setup();
    renderAuth();

    await user.click(screen.getByRole('tab', { name: /create account/i }));

    await user.type(screen.getByLabelText(/display name/i), 'Jordan Kim');
    await user.type(screen.getByLabelText(/^username$/i), 'jordan');
    await user.type(screen.getByLabelText(/email/i), 'jordan@relay.test');
    await user.type(screen.getByLabelText(/^password$/i), 'secret123');
    await user.type(screen.getByLabelText(/confirm/i), 'mismatch');

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/passwords do not match/i);
  });

  it('signs in with a one-click demo account', async () => {
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(api.authApi, 'login').mockResolvedValue({
      token: 'demo-jwt',
      user: { id: 1, username: 'maya', display_name: 'Maya Lin' },
    });

    renderAuth();
    await user.click(screen.getByRole('button', { name: /maya/i }));

    expect(loginSpy).toHaveBeenCalledWith({ identifier: 'maya', password: 'password123' });
  });
});
