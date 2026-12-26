import {
  ClearOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Alert, App, Button, Input, Space, Tag } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { XtermTerminal, type XtermTerminalHandle } from '@/components/ui/XtermTerminal';
import { connectInstanceExec } from '@/features/instances/api';
import {
  buildExecPayload,
  buildIncusWsUrl,
  createWindowsLineState,
  defaultTerminalCommand,
  isWindowsInstance,
  translateWindowsInput,
  type WindowsLineState,
} from '@/features/instances/terminal';
import { useInstanceAction } from '@/features/instances/queries';
import { describeError } from '@/lib/errors';
import { useFullscreen } from '@/lib/useFullscreen';
import type { LxdInstance } from '@/shared/types/instance';

interface InstanceTerminalProps {
  instance: LxdInstance;
  project: string;
}

type SessionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected';

const STATUS_COLORS: Record<SessionStatus, string> = {
  idle: 'default',
  connecting: 'processing',
  connected: 'success',
  disconnected: 'warning',
};

const textEncoder = new TextEncoder();

export function InstanceTerminal({ instance, project }: InstanceTerminalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const terminalRef = useRef<XtermTerminalHandle>(null);
  const {
    ref: panelRef,
    isFullscreen,
    toggleFullscreen,
  } = useFullscreen<HTMLDivElement>();
  const dataSocketRef = useRef<WebSocket | null>(null);
  const controlSocketRef = useRef<WebSocket | null>(null);
  const instanceRef = useRef(instance);
  const interactiveRef = useRef(true);
  const lineStateRef = useRef<WindowsLineState>(createWindowsLineState());
  const [command, setCommand] = useState(() => defaultTerminalCommand(instance));
  const commandRef = useRef(command);
  const [sessionKey, setSessionKey] = useState(0);
  const [status, setStatus] = useState<SessionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const startMutation = useInstanceAction(project);
  const isRunning = instance.status === 'Running';

  useEffect(() => {
    instanceRef.current = instance;
  }, [instance]);

  useEffect(() => {
    commandRef.current = command;
  }, [command]);

  const reconnect = () => setSessionKey((key) => key + 1);

  const sendResize = useCallback((cols: number, rows: number) => {
    const control = controlSocketRef.current;
    if (!control || control.readyState !== WebSocket.OPEN) {
      return;
    }
    control.send(
      textEncoder.encode(
        JSON.stringify({
          command: 'window-resize',
          args: { width: String(cols), height: String(rows) },
        }),
      ),
    );
  }, []);

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    let disposed = false;
    let closed = false;
    const sockets: WebSocket[] = [];

    const closeAll = () => {
      for (const socket of sockets) {
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.close();
        }
      }
      sockets.length = 0;
      dataSocketRef.current = null;
      controlSocketRef.current = null;
    };

    const attachOutput = (socket: WebSocket) => {
      socket.binaryType = 'arraybuffer';
      socket.onmessage = (event: MessageEvent<ArrayBuffer | string>) => {
        if (disposed) {
          return;
        }
        if (typeof event.data === 'string') {
          terminalRef.current?.write(event.data);
          return;
        }
        const bytes = new Uint8Array(event.data);
        if (interactiveRef.current) {
          terminalRef.current?.write(bytes);
          return;
        }
        // Windows 无 PTY 会话的退格只回显 BS，需要展开为覆盖字符序列
        const expanded: number[] = [];
        for (const byte of bytes) {
          if (byte === 0x08) {
            expanded.push(0x08, 0x20, 0x08);
          } else {
            expanded.push(byte);
          }
        }
        terminalRef.current?.write(new Uint8Array(expanded));
      };
      socket.onerror = () => {
        if (!disposed) {
          setError(t('instances.terminalConnectFailed'));
        }
      };
      socket.onclose = (event: CloseEvent) => {
        if (disposed || closed) {
          return;
        }
        closed = true;
        closeAll();
        setStatus('disconnected');
        if (event.code !== 1005 && event.reason) {
          setError(`${event.reason} (${event.code})`);
        }
      };
    };

    const connect = async () => {
      setError(null);
      setStatus('connecting');
      terminalRef.current?.reset();
      lineStateRef.current = createWindowsLineState();
      const payload = buildExecPayload(instanceRef.current, commandRef.current);
      interactiveRef.current = payload.interactive;
      try {
        const info = await connectInstanceExec(project, instanceRef.current.name, {
          command: payload.command,
          environment: payload.environment,
          interactive: payload.interactive,
        });
        if (disposed) {
          return;
        }
        const dataSecret = info.fds['0'];
        if (!dataSecret) {
          throw new Error(t('instances.terminalMissingFd'));
        }

        const dataSocket = new WebSocket(buildIncusWsUrl(info.operation, dataSecret));
        attachOutput(dataSocket);
        dataSocket.onopen = () => {
          if (disposed) {
            return;
          }
          dataSocketRef.current = dataSocket;
          if (!info.fds.control) {
            setStatus('connected');
            terminalRef.current?.fit();
            terminalRef.current?.focus();
          }
        };
        sockets.push(dataSocket);

        if (info.fds.control) {
          const controlSocket = new WebSocket(buildIncusWsUrl(info.operation, info.fds.control));
          controlSocket.onopen = () => {
            if (disposed) {
              return;
            }
            controlSocketRef.current = controlSocket;
            setStatus('connected');
            const dimensions = terminalRef.current?.getDimensions();
            if (dimensions) {
              sendResize(dimensions.cols, dimensions.rows);
            }
            terminalRef.current?.focus();
          };
          controlSocket.onerror = () => {
            if (!disposed) {
              setError(t('instances.terminalConnectFailed'));
            }
          };
          controlSocket.onclose = (event: CloseEvent) => {
            if (disposed || closed) {
              return;
            }
            closed = true;
            closeAll();
            setStatus('disconnected');
            if (event.code !== 1005 && event.reason) {
              setError(`${event.reason} (${event.code})`);
            }
          };
          sockets.push(controlSocket);
        }

        if (!payload.interactive) {
          // Windows 无 PTY：stdout / stderr 使用独立输出通道
          for (const secret of [info.fds['1'], info.fds['2']]) {
            if (!secret) {
              continue;
            }
            const outputSocket = new WebSocket(buildIncusWsUrl(info.operation, secret));
            attachOutput(outputSocket);
            outputSocket.onclose = (event: CloseEvent) => {
              if (disposed || closed) {
                return;
              }
              closed = true;
              closeAll();
              setStatus('disconnected');
              if (event.code !== 1005 && event.reason) {
                setError(`${event.reason} (${event.code})`);
              }
            };
            sockets.push(outputSocket);
          }
        }
      } catch (err) {
        if (disposed) {
          return;
        }
        setStatus('disconnected');
        setError(describeError(err, t, 'instances.terminalConnectFailed'));
      }
    };

    void connect();

    return () => {
      disposed = true;
      closeAll();
    };
  }, [isRunning, project, instance.name, sessionKey, sendResize, t]);

  const handleTerminalData = (data: string) => {
    const socket = dataSocketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    if (interactiveRef.current) {
      socket.send(textEncoder.encode(data));
      return;
    }
    const outgoing = translateWindowsInput(data, lineStateRef.current);
    if (outgoing) {
      socket.send(textEncoder.encode(outgoing));
    }
  };

  if (!isRunning) {
    return (
      <Alert
        type="info"
        showIcon
        message={t('instances.terminalNotRunning')}
        description={t('instances.terminalNotRunningDesc')}
        action={
          <Button
            size="small"
            type="primary"
            loading={startMutation.isPending}
            onClick={() =>
              startMutation.mutate(
                { name: instance.name, action: 'start' },
                {
                  onSuccess: () => message.success(t('instances.actionSuccess')),
                  onError: (err) =>
                    message.error(describeError(err, t, 'instances.actionFailed')),
                },
              )
            }
          >
            {t('instances.start')}
          </Button>
        }
      />
    );
  }

  return (
    <div ref={panelRef} className="terminal-panel">
      <div className="terminal-toolbar">
        <Space size={8} wrap>
          <Tag color={STATUS_COLORS[status]}>{t(`instances.terminalStatus_${status}`)}</Tag>
          <Input
            size="small"
            className="terminal-command-input"
            value={command}
            aria-label={t('instances.terminalCommand')}
            placeholder={t('instances.terminalCommandPlaceholder')}
            onChange={(event) => setCommand(event.target.value)}
            onPressEnter={reconnect}
          />
          <Button
            size="small"
            icon={<ReloadOutlined />}
            loading={status === 'connecting'}
            onClick={reconnect}
          >
            {t('instances.terminalReconnect')}
          </Button>
          <Button
            size="small"
            icon={<ClearOutlined />}
            onClick={() => terminalRef.current?.clear()}
          >
            {t('instances.terminalClear')}
          </Button>
          <Button
            size="small"
            icon={isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
            onClick={toggleFullscreen}
          >
            {isFullscreen
              ? t('instances.terminalExitFullscreen')
              : t('instances.terminalFullscreen')}
          </Button>
        </Space>
      </div>
      {error ? (
        <Alert
          type="error"
          showIcon
          closable
          message={t('instances.terminalError')}
          description={error}
          onClose={() => setError(null)}
        />
      ) : null}
      {!error && status === 'disconnected' ? (
        <Alert
          type="info"
          showIcon
          message={t('instances.terminalDisconnected')}
          action={
            <Button size="small" onClick={reconnect}>
              {t('instances.terminalReconnect')}
            </Button>
          }
        />
      ) : null}
      <XtermTerminal
        ref={terminalRef}
        className="terminal-screen"
        onData={handleTerminalData}
        onResize={sendResize}
      />
      <div className="terminal-hint">
        {isWindowsInstance(instance)
          ? t('instances.terminalWindowsHint')
          : t('instances.terminalHint')}
      </div>
    </div>
  );
}
