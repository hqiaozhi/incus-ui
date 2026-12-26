import { Card } from 'antd';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

type StatTone = 'blue' | 'green' | 'orange' | 'purple' | 'red';

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: StatTone;
  to?: string;
}

export function StatCard({ icon, label, value, hint, tone = 'blue', to }: StatCardProps) {
  const content = (
    <div className="stat-card-body">
      <span className={`stat-icon stat-icon-${tone}`}>{icon}</span>
      <div className="stat-card-text">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
        {hint ? <span className="stat-hint">{hint}</span> : null}
      </div>
    </div>
  );

  return (
    <Card className="apple-card stat-card" styles={{ body: { padding: 20 } }}>
      {to ? (
        <Link to={to} className="stat-card-link">
          {content}
        </Link>
      ) : (
        content
      )}
    </Card>
  );
}
