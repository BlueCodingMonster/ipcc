import React, { useState } from 'react';
import {
  Card,
  Table,
  Tag,
  Typography,
  Select,
  DatePicker,
  Row,
  Col,
  Space,
  Empty,
  Descriptions,
  Drawer,
  Button,
} from 'antd';
import {
  AuditOutlined,
  SearchOutlined,
  UserOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import request from '../../../utils/request';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface AuditLog {
  id: string;
  userId: string;
  username: string;
  action: string;
  resource: string;
  resourceId: string | null;
  details: any;
  ipAddress: string | null;
  createdAt: string;
}

const actionColors: Record<string, string> = {
  CREATE: 'green',
  UPDATE: 'blue',
  DELETE: 'red',
  LOGIN: 'purple',
  EXPORT: 'orange',
  IMPORT: 'cyan',
};

const actionLabels: Record<string, string> = {
  CREATE: '新增',
  UPDATE: '修改',
  DELETE: '删除',
  LOGIN: '登录',
  EXPORT: '导出',
  IMPORT: '导入',
};

const AuditLogPage: React.FC = () => {
  const [filters, setFilters] = useState<{
    userId?: string;
    action?: string;
    resource?: string;
    startDate?: string;
    endDate?: string;
  }>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['/audit-logs', filters, page, pageSize],
    queryFn: async () => {
      const params: any = { page, pageSize };
      if (filters.userId) params.userId = filters.userId;
      if (filters.action) params.action = filters.action;
      if (filters.resource) params.resource = filters.resource;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      return (await request.get('/audit-logs', { params })) as any;
    },
  });

  const { data: actions = [] } = useQuery<string[]>({
    queryKey: ['/audit-logs/actions'],
    queryFn: async () => (await request.get('/audit-logs/actions')) as any,
  });

  const { data: resources = [] } = useQuery<string[]>({
    queryKey: ['/audit-logs/resources'],
    queryFn: async () => (await request.get('/audit-logs/resources')) as any,
  });

  const showDetail = (log: AuditLog) => {
    setSelectedLog(log);
    setDetailVisible(true);
  };

  const columns = [
    {
      title: '操作时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (val: string) => (
        <Space>
          <ClockCircleOutlined style={{ color: '#94a3b8' }} />
          <span>{new Date(val).toLocaleString('zh-CN')}</span>
        </Space>
      ),
    },
    {
      title: '操作人',
      dataIndex: 'username',
      key: 'username',
      width: 120,
      render: (val: string) => (
        <Space>
          <UserOutlined style={{ color: '#64748b' }} />
          <span style={{ fontWeight: 500 }}>{val}</span>
        </Space>
      ),
    },
    {
      title: '操作类型',
      dataIndex: 'action',
      key: 'action',
      width: 100,
      render: (val: string) => (
        <Tag color={actionColors[val] || 'default'}>{actionLabels[val] || val}</Tag>
      ),
    },
    {
      title: '资源类型',
      dataIndex: 'resource',
      key: 'resource',
      width: 140,
      render: (val: string) => (
        <Space>
          <FileTextOutlined style={{ color: '#94a3b8' }} />
          <span>{val}</span>
        </Space>
      ),
    },
    {
      title: '资源ID',
      dataIndex: 'resourceId',
      key: 'resourceId',
      width: 200,
      render: (val: string | null) => val ? <Text code>{val}</Text> : <Text type="secondary">-</Text>,
    },
    {
      title: 'IP地址',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 140,
      render: (val: string | null) => val || <Text type="secondary">-</Text>,
    },
    {
      title: '详情',
      key: 'details',
      width: 80,
      render: (_: any, record: AuditLog) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => showDetail(record)}
          disabled={!record.details}
        >
          查看
        </Button>
      ),
    },
  ];

  return (
    <div style={{ minHeight: '100%', background: 'transparent' }} className="animate-fade-in">
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '22px' }}>操作审计日志</h2>
          <Text type="secondary" style={{ marginTop: 4, display: 'inline-block', fontSize: 13 }}>记录所有用户的关键操作行为，用于安全审计与合规追溯。</Text>
        </div>
        <Tag color="blue" icon={<AuditOutlined />} style={{ padding: '4px 12px', fontSize: 13, borderRadius: 6 }}>
          安全管理
        </Tag>
      </div>

      <Card
        bordered={false}
        className="glass-panel"
        style={{ marginBottom: 24 }}
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} md={6}>
            <Select
              allowClear
              placeholder="操作类型"
              style={{ width: '100%' }}
              value={filters.action}
              onChange={(val) => { setFilters({ ...filters, action: val }); setPage(1); }}
            >
              {actions.map((a) => (
                <Select.Option key={a} value={a}>{actionLabels[a] || a}</Select.Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              allowClear
              placeholder="资源类型"
              style={{ width: '100%' }}
              value={filters.resource}
              onChange={(val) => { setFilters({ ...filters, resource: val }); setPage(1); }}
            >
              {resources.map((r) => (
                <Select.Option key={r} value={r}>{r}</Select.Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <RangePicker
              style={{ width: '100%' }}
              onChange={(dates) => {
                setFilters({
                  ...filters,
                  startDate: dates?.[0]?.format('YYYY-MM-DD'),
                  endDate: dates?.[1]?.format('YYYY-MM-DD'),
                });
                setPage(1);
              }}
            />
          </Col>
        </Row>
      </Card>

      <Card
        bordered={false}
        className="glass-panel"
      >
        <Table
          dataSource={data?.list || []}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize,
            total: data?.total || 0,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`,
            onChange: (p, ps) => { setPage(p); setPageSize(ps); },
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无审计日志记录"
              />
            ),
          }}
        />
      </Card>

      <Drawer
        title="操作详情"
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
        width={480}
      >
        {selectedLog && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="操作时间">
              {new Date(selectedLog.createdAt).toLocaleString('zh-CN')}
            </Descriptions.Item>
            <Descriptions.Item label="操作人">{selectedLog.username}</Descriptions.Item>
            <Descriptions.Item label="操作类型">
              <Tag color={actionColors[selectedLog.action]}>{actionLabels[selectedLog.action] || selectedLog.action}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="资源类型">{selectedLog.resource}</Descriptions.Item>
            <Descriptions.Item label="资源ID">{selectedLog.resourceId || '-'}</Descriptions.Item>
            <Descriptions.Item label="IP地址">{selectedLog.ipAddress || '-'}</Descriptions.Item>
            <Descriptions.Item label="变更详情">
              {selectedLog.details ? (
                <pre style={{ maxHeight: 300, overflow: 'auto', fontSize: 12, margin: 0 }}>
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>
              ) : '-'}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </div>
  );
};

export default AuditLogPage;
