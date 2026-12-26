import '@/lib/i18n';

import { render, screen } from '@testing-library/react';

import { StatusTag } from './StatusTag';

describe('StatusTag', () => {
  it('renders the translated status label', () => {
    render(<StatusTag status="Running" />);
    expect(screen.getByText('运行中')).toBeInTheDocument();
  });

  it('falls back to the raw status for unknown values', () => {
    render(<StatusTag status="PausedByOperator" />);
    expect(screen.getByText('PausedByOperator')).toBeInTheDocument();
  });
});
