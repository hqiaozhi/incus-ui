import '@/lib/i18n';

import { fireEvent, render, screen, within } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import type { ReactElement } from 'react';

import { InstanceActionButtons } from './InstanceActionButtons';

const baseProps = {
  instanceName: 'demo',
  deleteTitle: '删除实例',
  deleteDescription: '确认删除实例吗？',
};

function renderButtons(ui: ReactElement) {
  return render(<AntdApp>{ui}</AntdApp>);
}

function clickConfirmButton(dialog: HTMLElement) {
  const buttons = within(dialog).getAllByRole('button');
  fireEvent.click(buttons[buttons.length - 1]);
}

describe('InstanceActionButtons', () => {
  it('offers start for a stopped instance', () => {
    const onAction = vi.fn();
    renderButtons(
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

  it.each([
    ['停止', 'stop', '确定要停止实例 “demo” 吗？'],
    ['重启', 'restart', '确定要重启实例 “demo” 吗？'],
    ['暂停', 'freeze', '确定要暂停实例 “demo” 吗？暂停后实例内进程将挂起，可随时恢复运行。'],
  ])('asks modal confirmation before %s', async (label, action, content) => {
    const onAction = vi.fn();
    renderButtons(
      <InstanceActionButtons
        {...baseProps}
        status="Running"
        onAction={onAction}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(onAction).not.toHaveBeenCalled();
    await screen.findByText(content);
    clickConfirmButton(screen.getByRole('dialog'));
    expect(onAction).toHaveBeenCalledWith(action);
  });

  it('disables actions while busy', () => {
    renderButtons(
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

  it('offers start and force stop for an errored instance', async () => {
    const onAction = vi.fn();
    renderButtons(
      <InstanceActionButtons
        {...baseProps}
        status="Error"
        onAction={onAction}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '启动' }));
    fireEvent.click(screen.getByRole('button', { name: '强制停止' }));
    expect(onAction.mock.calls).toEqual([['start']]);
    await screen.findByText('强制停止可能导致实例数据丢失，确定要强制停止实例 “demo” 吗？');
    clickConfirmButton(screen.getByRole('dialog'));
    expect(onAction.mock.calls).toEqual([['start'], ['stop', { force: true }]]);
  });

  it('offers force stop while the instance is transitioning', async () => {
    const onAction = vi.fn();
    renderButtons(
      <InstanceActionButtons
        {...baseProps}
        status="Starting"
        onAction={onAction}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '强制停止' }));
    expect(onAction).not.toHaveBeenCalled();
    await screen.findByText('强制停止可能导致实例数据丢失，确定要强制停止实例 “demo” 吗？');
    clickConfirmButton(screen.getByRole('dialog'));
    expect(onAction).toHaveBeenCalledWith('stop', { force: true });
  });

  it('asks modal confirmation before delete', async () => {
    const onDelete = vi.fn();
    renderButtons(
      <InstanceActionButtons
        {...baseProps}
        status="Running"
        onAction={vi.fn()}
        onDelete={onDelete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    expect(onDelete).not.toHaveBeenCalled();
    await screen.findByText('确认删除实例吗？');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('确认删除实例吗？')).toBeInTheDocument();
    clickConfirmButton(dialog);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
