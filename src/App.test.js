import { render, screen } from '@testing-library/react';
import App from './App';

test('renders diabetes monitoring chart', () => {
  render(<App />);
  expect(screen.getByText(/Diabetes Monitoring Chart/i)).toBeInTheDocument();
  expect(screen.getByText(/Apex Diabetes/i)).toBeInTheDocument();
});
