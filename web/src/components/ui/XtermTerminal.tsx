import { FitAddon } from '@xterm/addon-fit';
import { Terminal, type ITerminalOptions } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface XtermTerminalHandle {
  write: (data: string | Uint8Array) => void;
  clear: () => void;
  reset: () => void;
  focus: () => void;
  fit: () => void;
  getDimensions: () => { cols: number; rows: number } | null;
}

interface XtermTerminalProps {
  className?: string;
  options?: ITerminalOptions;
  onData?: (data: string) => void;
  onResize?: (cols: number, rows: number) => void;
  onReady?: (terminal: Terminal) => void;
}

const DEFAULT_OPTIONS: ITerminalOptions = {
  fontFamily: "'SF Mono', ui-monospace, Menlo, Consolas, monospace",
  fontSize: 13,
  fontWeight: '400',
  fontWeightBold: '600',
  lineHeight: 1.25,
  letterSpacing: 0,
  cursorBlink: true,
  scrollback: 5000,
  theme: {
    background: '#1c1d21',
    foreground: '#f5f5f7',
    cursor: '#0a84ff',
    cursorAccent: '#1c1d21',
    selectionBackground: 'rgba(10, 132, 255, 0.35)',
  },
};

/** xterm.js 封装：负责终端初始化、自适应尺寸与终端的销毁清理。 */
export const XtermTerminal = forwardRef<XtermTerminalHandle, XtermTerminalProps>(
  function XtermTerminal({ className, options, onData, onResize, onReady }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const terminalRef = useRef<Terminal | null>(null);
    const fitAddonRef = useRef<FitAddon | null>(null);
    const callbacksRef = useRef({ onData, onResize, onReady });
    callbacksRef.current = { onData, onResize, onReady };

    useImperativeHandle(ref, () => ({
      write: (data) => {
        terminalRef.current?.write(data);
      },
      clear: () => {
        terminalRef.current?.clear();
      },
      reset: () => {
        terminalRef.current?.reset();
      },
      focus: () => {
        terminalRef.current?.focus();
      },
      fit: () => {
        if (fitAddonRef.current && containerRef.current?.clientWidth) {
          fitAddonRef.current.fit();
        }
      },
      getDimensions: () => {
        const terminal = terminalRef.current;
        return terminal ? { cols: terminal.cols, rows: terminal.rows } : null;
      },
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) {
        return;
      }
      const terminal = new Terminal({ ...DEFAULT_OPTIONS, ...options });
      const fitAddon = new FitAddon();
      terminal.loadAddon(fitAddon);
      terminal.open(container);
      terminalRef.current = terminal;
      fitAddonRef.current = fitAddon;

      const dataDisposable = terminal.onData((data) => {
        callbacksRef.current.onData?.(data);
      });
      const resizeDisposable = terminal.onResize(({ cols, rows }) => {
        callbacksRef.current.onResize?.(cols, rows);
      });

      let frame = 0;
      const safeFit = () => {
        if (!container.clientWidth || !container.clientHeight) {
          return;
        }
        try {
          fitAddon.fit();
        } catch {
          // 容器尚未完成布局时忽略，由 ResizeObserver 再次触发
        }
      };
      const scheduleFit = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(safeFit);
      };

      const observer = new ResizeObserver(scheduleFit);
      observer.observe(container);
      scheduleFit();
      callbacksRef.current.onReady?.(terminal);

      return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        dataDisposable.dispose();
        resizeDisposable.dispose();
        terminal.dispose();
        terminalRef.current = null;
        fitAddonRef.current = null;
      };
      // 仅在挂载时创建终端，options 变化不重建会话
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return <div ref={containerRef} className={className} />;
  },
);
