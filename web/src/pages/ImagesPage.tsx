import type { ComponentType } from 'react';
import { useLocation } from 'react-router-dom';

import { IsoVolumesPanel } from '@/features/images/components/IsoVolumesPanel';
import { LocalImagesPanel } from '@/features/images/components/LocalImagesPanel';
import { RemoteImagesPanel } from '@/features/images/components/RemoteImagesPanel';

type ImagesSection = 'local' | 'remote' | 'iso';

function resolveSection(pathname: string): ImagesSection {
  if (pathname.startsWith('/images/remote')) {
    return 'remote';
  }
  if (pathname.startsWith('/images/iso')) {
    return 'iso';
  }
  return 'local';
}

const PANELS: Record<ImagesSection, ComponentType> = {
  local: LocalImagesPanel,
  remote: RemoteImagesPanel,
  iso: IsoVolumesPanel,
};

export function ImagesPage() {
  const { pathname } = useLocation();
  const Panel = PANELS[resolveSection(pathname)];

  return <Panel />;
}
