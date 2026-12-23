import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } }
      }))
    }
  }
}));

jest.mock('./pages/Home', () => () => <div>Public home page</div>);

test('shows the public home page without signing in', async () => {
  window.history.pushState({}, '', '/');
  render(<App />);

  expect(await screen.findByText('Public home page')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /login/i })).toBeInTheDocument();
});
