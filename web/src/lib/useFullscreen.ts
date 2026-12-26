import { useCallback, useEffect, useRef, useState } from 'react';

/** 让指定元素进入/退出浏览器全屏，并同步全屏状态。 */
export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(ref.current && document.fullscreenElement === ref.current));
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    if (document.fullscreenElement === element) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (element.requestFullscreen) {
      void element.requestFullscreen().catch(() => undefined);
    }
  }, []);

  return { ref, isFullscreen, toggleFullscreen };
}
