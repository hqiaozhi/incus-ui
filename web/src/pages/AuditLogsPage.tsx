import { DownloadOutlined, ReloadOutlined, SearchOutlined, UserOutlined } from '@ant-design/icons';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  App,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Drawer,
  Input,
  Select,
  Table,
  Tag,
  type TableProps,
} from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { exportAuditLogs, fetchAuditLogs } from '@/features/audit/api';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { AuditLog, AuditLogQuery } from '@/shared/types/audit';

const MODULES = [
  'auth',
  'users',
  'settings',
  'registries',
  'instances',
  'profiles',
  'projects',
  'networks',
  'storage',
  'images',
  'cluster',
  'operations',
  'warnings',
  'certificates',
  'server',
  'terminal',
  'system',
  'other',
];

export function AuditLogsPage() {
  const { t, i18n } = useTranslation();
  const { message } = App.useApp();
  const [usernameDraft, setUsernameDraft] = useState('');
  const [keywordDraft, setKeywordDraft] = useState('');
  const [username, setUsername] = useState('');
  const [keyword, setKeyword] = useState('');
  const [module, setModule] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const [exporting, setExporting] = useState(false);

  const filters = useMemo<Omit<AuditLogQuery, 'page' | 'page_size'>>(() => {
    const from = range?.[0] ? range[0].startOf('day').toISOString() : undefined;
    const to = range?.[1] ? range[1].endOf('day').toISOString() : undefined;
    return {
      username: username || undefined,
      keyword: keyword || undefined,
      module,
      success,
      from,
      to,
    };
  }, [username, keyword, module, success, range]);

  const params = useMemo<AuditLogQuery>(
    () => ({ ...filters, page, page_size: pageSize }),
    [filters, page, pageSize],
  );

  const auditQuery = useQuery({
    queryKey: ['audit-logs', params],
    queryFn: () => fetchAuditLogs(params),
    placeholderData: keepPreviousData,
  });

  const translateModule = (value: string) => {
    const key = `audit.modules.${value}`;
    return i18n.exists(key) ? t(key) : value || '—';
  };

  const translateAction = (value: string) => {
    const key = `audit.actions.${value}`;
    return i18n.exists(key) ? t(key) : value || '—';
  };

  const translateRole = (value: string) => {
    if (value === 'admin') {
      return t('audit.roleAdmin');
    }
    if (value === 'user') {
      return t('audit.roleUser');
    }
    return value || t('audit.anonymous');
  };

  const applyTextFilters = () => {
    setUsername(usernameDraft.trim());
    setKeyword(keywordDraft.trim());
    setPage(1);
  };

  const resetFilters = () => {
    setUsernameDraft('');
    setKeywordDraft('');
    setUsername('');
    setKeyword('');
    setModule(undefined);
    setSuccess(undefined);
    setRange(null);
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await exportAuditLogs(filters);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `audit-logs-${dayjs().format('YYYYMMDD-HHmmss')}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      message.success(t('audit.exportSuccess'));
    } catch (error) {
      message.error(describeError(error, t, 'audit.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  const columns: TableProps<AuditLog>['columns'] = [
    {
      title: t('audit.time'),
      dataIndex: 'created_at',
      width: 172,
      render: (value: string) => formatDate(value, 'YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: t('audit.user'),
      dataIndex: 'username',
      width: 130,
      render: (value: string, record) => (
        <div className="audit-user-cell">
          <span>{value || t('audit.anonymous')}</span>
          {record.role ? (
            <span className="audit-user-role">{translateRole(record.role)}</span>
          ) : null}
        </div>
      ),
    },
    {
      title: t('audit.module'),
      dataIndex: 'module',
      width: 100,
      render: (value: string) => <Tag variant="filled">{translateModule(value)}</Tag>,
    },
    {
      title: t('audit.action'),
      dataIndex: 'action',
      width: 150,
      render: (value: string) => translateAction(value),
    },
    {
      title: t('audit.resource'),
      dataIndex: 'resource',
      width: 170,
      ellipsis: true,
      render: (value: string) => <span className="audit-mono">{value || '—'}</span>,
    },
    {
      title: t('audit.project'),
      dataIndex: 'project',
      width: 105,
      ellipsis: true,
      render: (value: string) => value || '—',
    },
    {
      title: t('audit.result'),
      dataIndex: 'success',
      width: 110,
      render: (value: boolean, record) => (
        <span className="audit-result-cell">
          <Tag variant="filled" color={value ? 'green' : 'red'}>
            {value ? t('audit.success') : t('audit.failed')}
          </Tag>
          <span className="audit-mono">{record.status_code || '—'}</span>
        </span>
      ),
    },
    {
      title: t('audit.ip'),
      dataIndex: 'ip',
      width: 130,
      render: (value: string) => <span className="audit-mono">{value || '—'}</span>,
    },
    {
      title: t('audit.duration'),
      dataIndex: 'duration_ms',
      width: 95,
      align: 'right',
      render: (value: number) => `${value} ms`,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 80,
      fixed: 'right',
      render: (_, record) => (
        <Button size="small" type="link" onClick={() => setSelected(record)}>
          {t('audit.details')}
        </Button>
      ),
    },
  ];

  const total = auditQuery.data?.total ?? 0;

  return (
    <>
      <PageHeader
        title={t('audit.title')}
        subtitle={t('audit.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void auditQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button
              icon={<DownloadOutlined />}
              loading={exporting}
              onClick={() => void handleExport()}
            >
              {t('audit.export')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <div className="filter-bar audit-filter-bar">
          <Input
            allowClear
            prefix={<UserOutlined />}
            placeholder={t('audit.usernamePlaceholder')}
            value={usernameDraft}
            onChange={(event) => setUsernameDraft(event.target.value)}
            onPressEnter={applyTextFilters}
            style={{ width: 180, minWidth: 180 }}
          />
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder={t('audit.keywordPlaceholder')}
            value={keywordDraft}
            onChange={(event) => setKeywordDraft(event.target.value)}
            onPressEnter={applyTextFilters}
            style={{ width: 260, minWidth: 260 }}
          />
          <Select
            allowClear
            placeholder={t('audit.module')}
            value={module}
            options={MODULES.map((item) => ({ value: item, label: translateModule(item) }))}
            onChange={(value) => {
              setModule(value);
              setPage(1);
            }}
            style={{ width: 150, minWidth: 150 }}
          />
          <Select
            allowClear
            placeholder={t('audit.result')}
            value={success}
            options={[
              { value: 'true', label: t('audit.success') },
              { value: 'false', label: t('audit.failed') },
            ]}
            onChange={(value) => {
              setSuccess(value);
              setPage(1);
            }}
            style={{ width: 120, minWidth: 120 }}
          />
          <DatePicker.RangePicker
            value={range}
            allowClear
            format="YYYY-MM-DD"
            placeholder={[t('audit.startDate'), t('audit.endDate')]}
            onChange={(dates) => {
              setRange(dates ? [dates[0] ?? null, dates[1] ?? null] : null);
              setPage(1);
            }}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={applyTextFilters}>
            {t('audit.search')}
          </Button>
          <Button onClick={resetFilters}>{t('audit.reset')}</Button>
        </div>
        <QueryBoundary
          isLoading={auditQuery.isLoading}
          isError={auditQuery.isError}
          error={auditQuery.error}
          onRetry={() => void auditQuery.refetch()}
        >
          <Table<AuditLog>
            rowKey="id"
            size="middle"
            dataSource={auditQuery.data?.items ?? []}
            columns={columns}
            loading={auditQuery.isFetching && !auditQuery.isLoading}
            scroll={{ x: 1240 }}
            locale={{ emptyText: t('audit.empty') }}
            pagination={{
              current: page,
              pageSize,
              total,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (count) => t('audit.total', { total: count }),
              onChange: (nextPage, nextSize) => {
                if (nextSize !== pageSize) {
                  setPageSize(nextSize);
                  setPage(1);
                } else {
                  setPage(nextPage);
                }
              },
            }}
          />
        </QueryBoundary>
      </Card>
      <Drawer
        title={t('audit.detailTitle')}
        width={560}
        open={selected !== null}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <Descriptions
            column={1}
            bordered
            size="small"
            items={[
              {
                key: 'time',
                label: t('audit.time'),
                children: formatDate(selected.created_at, 'YYYY-MM-DD HH:mm:ss'),
              },
              {
                key: 'user',
                label: t('audit.user'),
                children: selected.username || t('audit.anonymous'),
              },
              {
                key: 'role',
                label: t('audit.role'),
                children: translateRole(selected.role),
              },
              {
                key: 'module',
                label: t('audit.module'),
                children: translateModule(selected.module),
              },
              {
                key: 'action',
                label: t('audit.action'),
                children: translateAction(selected.action),
              },
              {
                key: 'resource',
                label: t('audit.resource'),
                children: <span className="audit-mono">{selected.resource || '—'}</span>,
              },
              {
                key: 'project',
                label: t('audit.project'),
                children: selected.project || '—',
              },
              {
                key: 'result',
                label: t('audit.result'),
                children: (
                  <span className="audit-result-cell">
                    <Tag variant="filled" color={selected.success ? 'green' : 'red'}>
                      {selected.success ? t('audit.success') : t('audit.failed')}
                    </Tag>
                    <span className="audit-mono">{selected.status_code || '—'}</span>
                  </span>
                ),
              },
              {
                key: 'method',
                label: t('audit.method'),
                children: selected.http_method || '—',
              },
              {
                key: 'path',
                label: t('audit.path'),
                children: <span className="audit-break">{selected.request_path || '—'}</span>,
              },
              {
                key: 'query',
                label: t('audit.queryString'),
                children: <span className="audit-break">{selected.query_string || '—'}</span>,
              },
              {
                key: 'ip',
                label: t('audit.ip'),
                children: <span className="audit-mono">{selected.ip || '—'}</span>,
              },
              {
                key: 'ua',
                label: t('audit.userAgent'),
                children: <span className="audit-break">{selected.user_agent || '—'}</span>,
              },
              {
                key: 'duration',
                label: t('audit.duration'),
                children: `${selected.duration_ms} ms`,
              },
              {
                key: 'error',
                label: t('audit.error'),
                children: <span className="audit-break">{selected.error || '—'}</span>,
              },
            ]}
          />
        ) : null}
      </Drawer>
    </>
  );
}
