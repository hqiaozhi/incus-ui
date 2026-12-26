import '@/lib/i18n';

import { fireEvent, render, screen } from '@testing-library/react';

import { InstanceActionButtons } from './InstanceActionButtons';

const baseProps = {
  deleteTitle: '删除实例',
  deleteDescription: '确认删除实例吗？',
};

describe('InstanceActionButtons', () => {
  it('offers start for a stopped instance', () => {
    const onAction = vi.fn();
    render(
      <InstanceActionButtons
        {...baseProps}
        status="Stopped"
        onAction={onAction}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: '停止' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '启动' }));
    expect(onAction).toHaveBeenCalledWith('start');
  });

  it('offers stop, restart and freeze for a running instance', () => {
    const onAction = vi.fn();
    render(
      <InstanceActionButtons
        {...baseProps}
        status="Running"
        onAction={onAction}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '停止' }));
    fireEvent.click(screen.getByRole('button', { name: '重启' }));
    fireEvent.click(screen.getByRole('button', { name: '暂停' }));
    expect(onAction.mock.calls.map(([action]) => action)).toEqual(['stop', 'restart', 'freeze']);
  });

  it('disables actions while busy', () => {
    render(
      <InstanceActionButtons
        {...baseProps}
        status="Running"
        busy
        onAction={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: '停止' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '删除' })).toBeDisabled();
  });
});
