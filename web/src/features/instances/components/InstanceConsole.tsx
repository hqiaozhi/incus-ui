import {
  FullscreenExitOutlined,
  FullscreenOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Alert, App, Button, Checkbox, Space, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { XtermTerminal, type XtermTerminalHandle } from '@/components/ui/XtermTerminal';
import {
  connectInstanceConsole,
  fetchInstanceConsoleBuffer,
} from '@/features/instances/api';
import { buildIncusWsUrl } from '@/features/instances/terminal';
import { useInstanceAction } from '@/features/instances/queries';
import { describeError } from '@/lib/errors';
import { useFullscreen } from '@/lib/useFullscreen';
import type { LxdInstance } from '@/shared/types/instance';

interface InstanceConsoleProps {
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

export function InstanceConsole({ instance, project }: InstanceConsoleProps) {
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
  const forceRef = useRef(false);
  const [force, setForce] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [status, setStatus] = useState<SessionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const startMutation = useInstanceAction(project);
  const isRunning = instance.status === 'Running';

  useEffect(() => {
    forceRef.current = force;
  }, [force]);

  const reconnect = () => setSessionKey((key) => key + 1);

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

    const handleClose = (event: CloseEvent) => {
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

    const connect = async () => {
      setError(null);
      setStatus('connecting');
      terminalRef.current?.reset();
      try {
        // 缓冲区文本与 WebSocket 连接并行获取，二者就绪后按顺序写入终端
        const bufferPromise = fetchInstanceConsoleBuffer(project, instance.name).catch(() => '');
        const info = await connectInstanceConsole(project, instance.name, forceRef.current);
        if (disposed) {
          return;
        }
        const dataSecret = info.fds['0'];
        if (!dataSecret) {
          throw new Error(t('instances.consoleMissingFd'));
        }

        const dataSocket = new WebSocket(buildIncusWsUrl(info.operation, dataSecret));
        dataSocket.binaryType = 'arraybuffer';
        dataSocket.onopen = () => {
          if (disposed) {
            return;
          }
          dataSocketRef.current = dataSocket;
          setStatus('connected');
          terminalRef.current?.focus();
        };
        dataSocket.onmessage = (event: MessageEvent<ArrayBuffer | string>) => {
          if (disposed) {
            return;
          }
          if (typeof event.data === 'string') {
            terminalRef.current?.write(event.data);
          } else {
            terminalRef.current?.write(new Uint8Array(event.data));
          }
        };
        dataSocket.onerror = () => {
          if (!disposed) {
            setError(t('instances.consoleConnectFailed'));
          }
        };
        dataSocket.onclose = handleClose;
        sockets.push(dataSocket);

        if (info.fds.control) {
          const controlSocket = new WebSocket(buildIncusWsUrl(info.operation, info.fds.control));
          controlSocket.onopen = () => {
            if (!disposed) {
              controlSocketRef.current = controlSocket;
            }
          };
          controlSocket.onerror = () => {
            if (!disposed) {
              setError(t('instances.consoleConnectFailed'));
            }
          };
          controlSocket.onclose = handleClose;
          sockets.push(controlSocket);
        }

        const buffer = await bufferPromise;
        if (disposed) {
          return;
        }
        if (buffer) {
          terminalRef.current?.write(buffer);
        }
      } catch (err) {
        if (disposed) {
          return;
        }
        setStatus('disconnected');
        setError(describeError(err, t, 'instances.consoleConnectFailed'));
      }
    };

    void connect();

    return () => {
      disposed = true;
      closeAll();
    };
  }, [isRunning, project, instance.name, sessionKey, t]);

  const handleTerminalData = (data: string) => {
    const socket = dataSocketRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(textEncoder.encode(data));
    }
  };

  const takeOver = () => {
    setForce(true);
    forceRef.current = true;
    reconnect();
  };

  if (!isRunning) {
    return (
      <Alert
        type="info"
        showIcon
        message={t('instances.consoleNotRunning')}
        description={t('instances.consoleNotRunningDesc')}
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
          <Tag color={STATUS_COLORS[status]}>{t(`instances.consoleStatus_${status}`)}</Tag>
          <Checkbox
            checked={force}
            onChange={(event) => {
              setForce(event.target.checked);
              forceRef.current = event.target.checked;
            }}
          >
            {t('instances.consoleForce')}
          </Checkbox>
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
          message={t('instances.consoleError')}
          description={error}
          onClose={() => setError(null)}
          action={
            <Button size="small" onClick={takeOver}>
              {t('instances.consoleTakeOver')}
            </Button>
          }
        />
      ) : null}
      {!error && status === 'disconnected' ? (
        <Alert
          type="info"
          showIcon
          message={t('instances.consoleDisconnected')}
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
      />
      <div className="terminal-hint">{t('instances.consoleHint')}</div>
    </div>
  );
}
