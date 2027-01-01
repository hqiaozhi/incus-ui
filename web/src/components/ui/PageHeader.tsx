import { ArrowLeftOutlined } from '@ant-design/icons';
import { useContext } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

import { PageHeaderSlotContext } from './pageHeaderSlot';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  extra?: ReactNode;
  backTo?: string;
  backLabel?: string;
}

export function PageHeader({ title, subtitle, extra, backTo, backLabel }: PageHeaderProps) {
  const slot = useContext(PageHeaderSlotContext);

  const content = (
    <div className="page-header">
      <div className="page-header-text">
        {backTo && backLabel ? (
          <Link to={backTo} className="page-back">
            <ArrowLeftOutlined />
            <span>{backLabel}</span>
          </Link>
        ) : null}
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {extra ? <div className="page-header-extra">{extra}</div> : null}
    </div>
  );

  if (slot === undefined) {
    return content;
  }
  if (!slot) {
    return null;
  }
  return createPortal(content, slot);
}
