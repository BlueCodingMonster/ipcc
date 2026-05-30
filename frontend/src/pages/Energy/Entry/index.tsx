import React, { useState, useEffect } from 'react';
import {
  Row,
  Col,
  Card,
  Tree,
  Table,
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Radio,
  Space,
  Tag,
  Modal,
  Drawer,
  message,
  Popconfirm,
  Badge,
  Divider,
  Typography,
  Tooltip,
  Spin,
} from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ClusterOutlined,
  PlusOutlined,
  CheckOutlined,
  CloseOutlined,
  EditOutlined,
  DeleteOutlined,
  HistoryOutlined,
  InfoCircleOutlined,
  DownloadOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import request, { downloadFile, uploadFile } from '../../../utils/request';
import { hasRole } from '../../../utils/permission';
import { Upload } from 'antd';

const { Title, Paragraph, Text } = Typography;
const { Option } = Select;

interface OrgUnit {
  id: string;
  name: string;
  code: string;
  parentId: string | null;
  children?: OrgUnit[];
}

interface EnergyType {
  id: string;
  code: string;
  name: string;
  standardUnit: string;
  tceFactorRef: number;
}

interface MeasurePoint {
  id: string;
  orgUnitId: string;
  energyTypeId: string;
  inputUnitId: string;
  code: string;
  name: string;
  isActive: boolean;
  energyType: EnergyType;
  inputUnit: {
    id: string;
    unitCode: string;
    unitName: string;
    toStandardFactor: number;
  };
}

interface CorrectionLog {
  id: string;
  action: 'UPDATE' | 'VOID';
  originalRawValue?: number;
  originalValue?: number;
  newRawValue?: number;
  newValue?: number;
  reason: string;
  correctedBy: string;
  correctedAt: string;
}

interface EnergyRecord {
  id: string;
  measurePointId: string;
  orgUnitId: string;
  energyTypeId: string;
  periodType: 'DAILY' | 'MONTHLY' | 'YEARLY';
  period: string;
  rawValue: number;
  rawUnit: string;
  value: number;
  unit: string;
  tceValue: number;
  dataSource: string;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'VOID';
  createdBy: string;
  createdAt: string;
  confirmedBy?: string;
  confirmedAt?: string;
  remarks?: string;
  measurePoint: { code: string; name: string };
  orgUnit: { name: string };
  energyType: { name: string; standardUnit: string };
  correctionLogs?: CorrectionLog[];
}

const EnergyEntry: React.FC = () => {
  const queryClient = useQueryClient();

  // 当前登录用户权限
  const isAuditor = hasRole('ADMIN', 'ORG_MANAGER');

  // 页面状态过滤
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [includeChildren, setIncludeChildren] = useState<boolean>(true);
  const [selectedEnergyTypeId, setSelectedEnergyTypeId] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);
  const [periodType, setPeriodType] = useState<'DAILY' | 'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs());

  // 弹窗与抽屉控制
  const [isDeclareVisible, setIsDeclareVisible] = useState<boolean>(false);
  const [isCorrectVisible, setIsCorrectVisible] = useState<boolean>(false);
  const [isLogVisible, setIsLogVisible] = useState<boolean>(false);
  const [selectedRecord, setSelectedRecord] = useState<EnergyRecord | null>(null);

  // 表单相关
  const [declareForm] = Form.useForm();
  const [correctForm] = Form.useForm();
  const [auditForm] = Form.useForm();
  const [isAuditModalVisible, setIsAuditModalVisible] = useState<boolean>(false);
  const [auditRecord, setAuditRecord] = useState<EnergyRecord | null>(null);

  // 实时估算计算用 state
  const [declareMeasurePointId, setDeclareMeasurePointId] = useState<string | null>(null);
  const [declareRawValue, setDeclareRawValue] = useState<number | null>(null);

  const [correctRawValue, setCorrectRawValue] = useState<number | null>(null);

  // 导入相关 state
  const [isImportVisible, setIsImportVisible] = useState<boolean>(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importConflictStrategy, setImportConflictStrategy] = useState<'OVERWRITE' | 'SKIP'>('SKIP');

  // 下载模板
  const handleDownloadTemplate = (type: string) => {
    downloadFile(`/exchange/template/${type}`, type === 'energy-monthly' ? 'energy_monthly_template.xlsx' : 'energy_daily_template.xlsx');
  };

  // 导出
  const handleExport = () => {
    const params = new URLSearchParams();
    if (selectedOrgId) params.set('orgUnitId', selectedOrgId);
    if (selectedEnergyTypeId) params.set('energyTypeId', selectedEnergyTypeId);
    params.set('periodType', periodType);
    params.set('period', formattedPeriod);
    downloadFile(`/exchange/export/energy-records?${params.toString()}`, `energy_records_${formattedPeriod}.xlsx`);
  };

  // 导入
  const importMutation = useMutation({
    mutationFn: async (params: { file: File; conflictStrategy: string }) => {
      const formData = new FormData();
      formData.append('file', params.file);
      return uploadFile(`/exchange/import/energy-records?conflictStrategy=${params.conflictStrategy}`, formData);
    },
    onSuccess: (result: any) => {
      setIsImportVisible(false);
      setImportFile(null);

      const { totalRows, successCount, skipCount, overwriteCount, errorCount, zeroValueCount, errors } = result;

      if (errorCount > 0) {
        const errorList = errors.slice(0, 5).map((e: any) => `第${e.row}行: ${e.message}`).join('\n');
        Modal.warning({
          title: '导入完成（含错误）',
          content: (
            <div>
              <p>总行数: {totalRows}，成功: {successCount}，跳过: {skipCount}，覆盖: {overwriteCount}，失败: {errorCount}，零值: {zeroValueCount}</p>
              {errorList && <pre style={{ fontSize: 12, maxHeight: 200, overflow: 'auto', marginTop: 8 }}>{errorList}{errors.length > 5 ? `\n... 还有 ${errors.length - 5} 条错误` : ''}</pre>}
            </div>
          ),
        });
      } else {
        message.success(`导入完成：成功 ${successCount} 条，跳过 ${skipCount} 条，覆盖 ${overwriteCount} 条${zeroValueCount > 0 ? `，零值 ${zeroValueCount} 条` : ''}`);
      }

      queryClient.invalidateQueries({ queryKey: ['energyRecords'] });
    },
    onError: (err: any) => {
      message.error(err.message || '导入失败');
    },
  });

  const handleImport = () => {
    if (!importFile) {
      message.warning('请选择要导入的文件');
      return;
    }
    importMutation.mutate({ file: importFile, conflictStrategy: importConflictStrategy });
  };

  // 1. 获取组织单元树
  const { data: orgTree = [], isLoading: isOrgLoading } = useQuery<OrgUnit[]>({
    queryKey: ['orgTree'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  // 默认选中根节点
  useEffect(() => {
    if (orgTree.length > 0 && !selectedOrgId) {
      setSelectedOrgId(orgTree[0].id);
    }
  }, [orgTree, selectedOrgId]);

  // 2. 获取能源品类列表
  const { data: energyTypes = [] } = useQuery<EnergyType[]>({
    queryKey: ['energyTypes'],
    queryFn: async () => (await request.get('/energy-types')) as any,
  });

  // 3. 获取所有可用的计量点
  const { data: allMeasurePoints = [] } = useQuery<MeasurePoint[]>({
    queryKey: ['allMeasurePoints'],
    queryFn: async () => (await request.get('/measure-points')) as any,
  });

  // 根据当前选择的组织，联动筛选该组织下的计量点（用于能耗申报下拉）
  const activeMeasurePoints = allMeasurePoints.filter(
    (p) => p.orgUnitId === selectedOrgId && p.isActive
  );

  // 4. 获取能耗记录数据
  const formattedPeriod = selectedDate.format(
    periodType === 'DAILY' ? 'YYYY-MM-DD' : periodType === 'MONTHLY' ? 'YYYY-MM' : 'YYYY'
  );

  const { data: records = [], isLoading: isRecordsLoading } = useQuery<EnergyRecord[]>({
    queryKey: ['energyRecords', selectedOrgId, includeChildren, selectedEnergyTypeId, selectedStatus, periodType, formattedPeriod],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      const params: any = {
        orgUnitId: selectedOrgId,
        includeChildren: includeChildren ? 'true' : 'false',
        periodType,
        period: formattedPeriod,
      };
      if (selectedEnergyTypeId) params.energyTypeId = selectedEnergyTypeId;
      if (selectedStatus) params.status = selectedStatus;

      return (await request.get('/energy-records', { params })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 5. 获取某条记录的详细审计追踪（包含 CorrectionLogs）
  const { data: recordDetails } = useQuery<EnergyRecord>({
    queryKey: ['recordDetails', selectedRecord?.id],
    queryFn: async () => (await request.get(`/energy-records/${selectedRecord?.id}`)) as any,
    enabled: !!selectedRecord?.id && isLogVisible,
  });

  // 6. Mutations 定义
  // 6.1 能耗申报
  const declareMutation = useMutation({
    mutationFn: async (values: any) => (await request.post('/energy-records', values)) as any,
    onSuccess: () => {
      message.success('能耗数据申报成功，已提交审核！');
      setIsDeclareVisible(false);
      queryClient.invalidateQueries({ queryKey: ['energyRecords'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '能耗申报失败');
    },
  });

  // 6.2 数据修正 (CorrectionLog)
  const correctMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: any }) =>
      (await request.put(`/energy-records/${id}/correct`, values)) as any,
    onSuccess: () => {
      message.success('能耗数据已成功修正，已重新提交审核！');
      setIsCorrectVisible(false);
      queryClient.invalidateQueries({ queryKey: ['energyRecords'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '修正数据失败');
    },
  });

  // 6.3 数据审核 (Confirm/Reject)
  const auditMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: any }) =>
      (await request.post(`/energy-records/${id}/audit`, values)) as any,
    onSuccess: () => {
      message.success('审核状态已成功更新！');
      setIsAuditModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ['energyRecords'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '审核操作失败');
    },
  });

  // 6.4 数据作废 (Void)
  const voidMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      (await request.delete(`/energy-records/${id}`, { params: { reason } })) as any,
    onSuccess: () => {
      message.success('该记录已被标记作废！');
      queryClient.invalidateQueries({ queryKey: ['energyRecords'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '作废记录失败');
    },
  });

  // =================== 事件处理逻辑 ===================
  // 组织树选择
  const onSelectOrg = (selectedKeys: React.Key[]) => {
    if (selectedKeys.length > 0) {
      setSelectedOrgId(selectedKeys[0] as string);
    }
  };

  // 能耗申报 Modal 提交
  const handleDeclareSubmit = () => {
    declareForm.validateFields().then((values) => {
      const payload = {
        measurePointId: values.measurePointId,
        periodType,
        period: formattedPeriod,
        rawValue: values.rawValue,
        remarks: values.remarks,
      };
      declareMutation.mutate(payload);
    });
  };

  // 数据修正 Modal 提交
  const handleCorrectSubmit = () => {
    if (!selectedRecord) return;
    correctForm.validateFields().then((values) => {
      correctMutation.mutate({
        id: selectedRecord.id,
        values: {
          rawValue: values.rawValue,
          reason: values.reason,
        },
      });
    });
  };

  // 打开数据修正 Modal
  const openCorrectModal = (record: EnergyRecord) => {
    setSelectedRecord(record);
    setCorrectRawValue(record.rawValue);
    correctForm.resetFields();
    correctForm.setFieldsValue({
      rawValue: record.rawValue,
    });
    setIsCorrectVisible(true);
  };

  // 打开审核 Modal
  const openAuditModal = (record: EnergyRecord) => {
    setAuditRecord(record);
    auditForm.resetFields();
    setIsAuditModalVisible(true);
  };

  // 提交审核表单
  const handleAuditSubmit = (status: 'CONFIRMED' | 'REJECTED') => {
    if (!auditRecord) return;
    auditForm.validateFields().then((values) => {
      auditMutation.mutate({
        id: auditRecord.id,
        values: {
          status,
          remarks: values.remarks,
        },
      });
    });
  };

  // 触发作废记录
  const handleVoidRecord = (record: EnergyRecord) => {
    Modal.confirm({
      title: '确认要作废该能耗记录吗？',
      content: (
        <div style={{ marginTop: '8px' }}>
          <Text type="secondary">作废后该记录状态将变为已作废，且不计入能耗统计报表中。修改原因将计入审计系统。</Text>
          <Form id="voidForm" layout="vertical" style={{ marginTop: '16px' }}>
            <Form.Item name="reason" label="作废原因" rules={[{ required: true, message: '请输入作废原因' }]}>
              <Input id="void_reason_input" placeholder="例如：表计拆除/抄表故障" />
            </Form.Item>
          </Form>
        </div>
      ),
      okText: '确认作废',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: () => {
        const inputVal = (document.getElementById('void_reason_input') as HTMLInputElement)?.value;
        if (!inputVal) {
          message.error('作废原因不能为空');
          return Promise.reject();
        }
        return voidMutation.mutateAsync({ id: record.id, reason: inputVal });
      },
    });
  };

  // =================== 折算预览逻辑 (申报 modal) ===================
  const renderDeclarePreview = () => {
    if (!declareMeasurePointId || declareRawValue === null || isNaN(declareRawValue)) return null;

    const mp = activeMeasurePoints.find((p) => p.id === declareMeasurePointId);
    if (!mp) return null;

    const standardVal = declareRawValue * mp.inputUnit.toStandardFactor;
    const tceVal = (standardVal * mp.energyType.tceFactorRef) / 1000;

    return (
      <div style={{ background: 'rgba(16, 185, 129, 0.04)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.15)', marginBottom: '24px' }}>
        <Space direction="vertical" style={{ width: '100%' }} size="small">
          <Text strong style={{ color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary-color)' }}></span>
            📊 实时计算换算与折标煤预览
          </Text>
          <div>
            <Text type="secondary">输入量换算为标准计量值：</Text>
            <Text strong style={{ color: '#0F172A' }}>
              {standardVal.toLocaleString()} {mp.energyType.standardUnit}
            </Text>
            <Text type="secondary" style={{ fontSize: '11px', marginLeft: '8px' }}>
              (换算公式: {declareRawValue} {mp.inputUnit.unitName} * {mp.inputUnit.toStandardFactor})
            </Text>
          </div>
          <div>
            <Text type="secondary">折合标准煤（tce）：</Text>
            <Text strong style={{ color: '#EF4444' }} className="number-font">
              {tceVal.toFixed(4)} tce
            </Text>
            <Text type="secondary" style={{ fontSize: '11px', marginLeft: '8px' }}>
              (参考折标煤系数: {mp.energyType.tceFactorRef} kgce/{mp.energyType.standardUnit})
            </Text>
          </div>
        </Space>
      </div>
    );
  };

  // =================== 折算预览逻辑 (修改 modal) ===================
  const renderCorrectPreview = () => {
    if (!selectedRecord || correctRawValue === null || isNaN(correctRawValue)) return null;

    const mp = allMeasurePoints.find((p) => p.id === selectedRecord.measurePointId);
    if (!mp) return null;

    const standardVal = correctRawValue * mp.inputUnit.toStandardFactor;
    const tceVal = (standardVal * mp.energyType.tceFactorRef) / 1000;

    return (
      <div style={{ background: 'rgba(59, 130, 246, 0.04)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.15)', marginBottom: '24px' }}>
        <Space direction="vertical" style={{ width: '100%' }} size="small">
          <Text strong style={{ color: 'var(--secondary-color)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: 'var(--secondary-color)' }}></span>
            📊 实时修改折算预览
          </Text>
          <div>
            <Text type="secondary">原录入量：</Text>
            <Text delete style={{ color: '#94A3B8' }}>
              {selectedRecord.rawValue} {selectedRecord.rawUnit}
            </Text>
            <Text type="secondary" style={{ marginLeft: '16px' }}>修改后：</Text>
            <Text strong style={{ color: '#0F172A' }}>
              {correctRawValue} {selectedRecord.rawUnit}
            </Text>
          </div>
          <div>
            <Text type="secondary">修正后标准值：</Text>
            <Text strong style={{ color: '#0F172A' }}>
              {standardVal.toLocaleString()} {mp.energyType.standardUnit}
            </Text>
          </div>
          <div>
            <Text type="secondary">修正折标煤：</Text>
            <Text strong style={{ color: '#EF4444' }} className="number-font">
              {tceVal.toFixed(4)} tce
            </Text>
          </div>
        </Space>
      </div>
    );
  };

  // =================== 表格列定义 ===================
  const columns = [
    {
      title: '所属周期',
      dataIndex: 'period',
      key: 'period',
      width: 110,
      render: (val: string) => <Tag color="blue">{val}</Tag>,
    },
    {
      title: '计量点名称',
      dataIndex: ['measurePoint', 'name'],
      key: 'measurePointName',
      render: (text: string, record: EnergyRecord) => (
        <Tooltip title={`唯一码: ${record.measurePoint.code}`}>
          <Text strong>{text}</Text>
        </Tooltip>
      ),
    },
    {
      title: '所属单元',
      dataIndex: ['orgUnit', 'name'],
      key: 'orgUnitName',
    },
    {
      title: '能源介质',
      dataIndex: ['energyType', 'name'],
      key: 'energyTypeName',
      render: (text: string) => <Tag color="cyan">{text}</Tag>,
    },
    {
      title: '原始输入值',
      dataIndex: 'rawValue',
      key: 'rawValue',
      render: (val: number, record: EnergyRecord) => (
        <span>
          {val.toLocaleString()} <Text type="secondary" style={{ fontSize: '12px' }}>{record.rawUnit}</Text>
        </span>
      ),
    },
    {
      title: '标准结算值',
      dataIndex: 'value',
      key: 'value',
      render: (val: number, record: EnergyRecord) => (
        <Text strong>
          {val.toLocaleString()} <Text type="secondary" style={{ fontSize: '12px' }}>{record.unit}</Text>
        </Text>
      ),
    },
    {
      title: '折标煤量',
      dataIndex: 'tceValue',
      key: 'tceValue',
      render: (val: number) => (
        <Text style={{ color: '#E11D48', fontWeight: 600 }}>
          {val.toFixed(4)} <Text type="secondary" style={{ fontSize: '11px', color: '#E11D48' }}>tce</Text>
        </Text>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (val: string) => {
        const config: any = {
          PENDING: { color: 'warning', text: '待审核' },
          CONFIRMED: { color: 'success', text: '已确认' },
          REJECTED: { color: 'error', text: '已驳回' },
          VOID: { color: 'default', text: '已作废' },
        };
        return <Badge status={config[val]?.color} text={config[val]?.text} />;
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      render: (_: any, record: EnergyRecord) => {
        const canEdit = record.status === 'PENDING' || record.status === 'REJECTED' || record.status === 'CONFIRMED';
        return (
          <Space size="small">
            {isAuditor && record.status === 'PENDING' && (
              <Button
                type="text"
                size="small"
                icon={<CheckOutlined />}
                onClick={() => openAuditModal(record)}
                style={{ color: '#52c41a' }}
              >
                审核
              </Button>
            )}
            {canEdit && (
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => openCorrectModal(record)}
                style={{ color: 'var(--primary-color)' }}
              >
                修正
              </Button>
            )}
            {record.status !== 'VOID' && (
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() => handleVoidRecord(record)}
              >
                作废
              </Button>
            )}
            <Button
              type="text"
              size="small"
              icon={<HistoryOutlined />}
              onClick={() => {
                setSelectedRecord(record);
                setIsLogVisible(true);
              }}
            >
              日志
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <div style={{ padding: '0 4px', minHeight: '100%' }}>
      {/* 头部标题 */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} className="animate-fade-in">
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: '#0F172A', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '20px' }}>
            能耗数据录入台账
          </h2>
          <Paragraph type="secondary" style={{ margin: '4px 0 0 0', fontSize: '13px' }}>
            手工申报和补录企业能源使用数据。系统自动映射单位换算标准，计算综合能耗折标煤（tce），并保障数据审计追溯性。
          </Paragraph>
        </div>
        <Space>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExport}
            disabled={!selectedOrgId}
          >
            导出Excel
          </Button>
          <Button
            icon={<UploadOutlined />}
            onClick={() => setIsImportVisible(true)}
            disabled={!selectedOrgId}
          >
            批量导入
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsDeclareVisible(true)}
            style={{ height: '40px' }}
            disabled={!selectedOrgId || activeMeasurePoints.length === 0}
          >
            手工申报能耗
          </Button>
        </Space>
      </div>

      <Row gutter={24} className="animate-fade-in-up">
        {/* 左侧组织架构树 */}
        <Col xs={24} md={6}>
          <Card
            bordered={false}
            title={
              <Space>
                <span style={{ color: 'var(--primary-color)' }}><ClusterOutlined /></span>
                <span style={{ fontWeight: 600 }}>核算主体边界</span>
              </Space>
            }
            className="glass-panel"
            style={{
              minHeight: 'calc(100vh - 180px)',
            }}
          >
            {isOrgLoading ? (
              <div style={{ padding: '32px', textAlign: 'center' }}><Spin tip="加载中..." /></div>
            ) : (
              <Tree
                treeData={orgTree as any}
                fieldNames={{ title: 'name', key: 'id', children: 'children' }}
                defaultExpandAll
                showLine={{ showLeafIcon: false }}
                onSelect={onSelectOrg}
                selectedKeys={selectedOrgId ? [selectedOrgId] : []}
              />
            )}
          </Card>
        </Col>

        {/* 右侧数据台账工作台 */}
        <Col xs={24} md={18}>
          <Card
            bordered={false}
            className="glass-panel"
            style={{
              minHeight: 'calc(100vh - 180px)',
            }}
          >
            {/* 顶层过滤项 */}
            <Space wrap size="middle" style={{ marginBottom: '24px', width: '100%', justifyContent: 'space-between' }}>
              <Space wrap size="middle">
                <div>
                  <Text type="secondary" style={{ marginRight: '8px' }}>能源介质：</Text>
                  <Select
                    placeholder="全部介质"
                    style={{ width: 120 }}
                    allowClear
                    value={selectedEnergyTypeId}
                    onChange={setSelectedEnergyTypeId}
                  >
                    {energyTypes.map((t) => (
                      <Option key={t.id} value={t.id}>{t.name}</Option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Text type="secondary" style={{ marginRight: '8px' }}>记录状态：</Text>
                  <Select
                    placeholder="全部状态"
                    style={{ width: 120 }}
                    allowClear
                    value={selectedStatus}
                    onChange={setSelectedStatus}
                  >
                    <Option value="PENDING">待审核</Option>
                    <Option value="CONFIRMED">已确认</Option>
                    <Option value="REJECTED">已驳回</Option>
                  </Select>
                </div>

                <div>
                  <Text type="secondary" style={{ marginRight: '8px' }}>报送周期：</Text>
                  <Radio.Group
                    value={periodType}
                    onChange={(e) => {
                      setPeriodType(e.target.value);
                      setSelectedDate(dayjs());
                    }}
                    optionType="button"
                    buttonStyle="solid"
                  >
                    <Radio.Button value="DAILY">日</Radio.Button>
                    <Radio.Button value="MONTHLY">月</Radio.Button>
                    <Radio.Button value="YEARLY">年</Radio.Button>
                  </Radio.Group>
                </div>

                <div>
                  <Text type="secondary" style={{ marginRight: '8px' }}>选择周期：</Text>
                  <DatePicker
                    picker={periodType === 'DAILY' ? 'date' : periodType === 'MONTHLY' ? 'month' : 'year'}
                    value={selectedDate}
                    onChange={(date) => date && setSelectedDate(date)}
                    allowClear={false}
                  />
                </div>
              </Space>

              <div>
                <Radio.Group
                  value={includeChildren}
                  onChange={(e) => setIncludeChildren(e.target.value)}
                  optionType="button"
                  buttonStyle="solid"
                >
                  <Radio.Button value={false}>仅本级</Radio.Button>
                  <Radio.Button value={true}>包含子级</Radio.Button>
                </Radio.Group>
              </div>
            </Space>

            <Table
              dataSource={records}
              columns={columns}
              rowKey="id"
              loading={isRecordsLoading}
              pagination={{ pageSize: 10 }}
              style={{ borderRadius: '8px', overflow: 'hidden' }}
            />
          </Card>
        </Col>
      </Row>

      {/* 手工能耗数据申报 Modal */}
      <Modal
        title="手工能耗数据申报"
        open={isDeclareVisible}
        onOk={handleDeclareSubmit}
        onCancel={() => setIsDeclareVisible(false)}
        okText="申报数据"
        cancelText="取消"
        confirmLoading={declareMutation.isPending}
        destroyOnClose
        style={{ borderRadius: '12px' }}
      >
        <div style={{ marginBottom: '16px', padding: '8px 12px', background: '#F0F9FF', borderRadius: '6px', border: '1px solid #BAE6FD' }}>
          <Space align="start">
            <InfoCircleOutlined style={{ color: '#0284C7', marginTop: '3px' }} />
            <div>
              <Text style={{ fontSize: '13px', color: '#0369A1' }}>
                当前选择主体: <strong>{orgTree.find((n) => n.id === selectedOrgId)?.name}</strong>
                <br />
                申报周期: <strong>{formattedPeriod} ({periodType === 'DAILY' ? '日度' : periodType === 'MONTHLY' ? '月度' : '年度'})</strong>
              </Text>
            </div>
          </Space>
        </div>

        <Form form={declareForm} layout="vertical" requiredMark={false}>
          <Form.Item
            name="measurePointId"
            label="所属计量点/仪表"
            rules={[{ required: true, message: '请选择申报的计量点' }]}
          >
            <Select
              placeholder="选择计量点"
              onChange={(val) => {
                setDeclareMeasurePointId(val);
                declareForm.setFieldsValue({ rawValue: undefined });
                setDeclareRawValue(null);
              }}
            >
              {activeMeasurePoints.map((p) => (
                <Option key={p.id} value={p.id}>
                  {p.name} (单位: {p.inputUnit.unitName})
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="rawValue"
            label="输入用能原始数值"
            rules={[{ required: true, message: '请输入大于等于0的用能数值' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              placeholder="输入用能量数值"
              onChange={(val) => setDeclareRawValue(val)}
            />
          </Form.Item>

          {renderDeclarePreview()}

          <Form.Item name="remarks" label="备注/说明">
            <Input.TextArea placeholder="选填，例如：补充手工抄表依据" rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 数据修正 Modal */}
      <Modal
        title="修正用能数据"
        open={isCorrectVisible}
        onOk={handleCorrectSubmit}
        onCancel={() => setIsCorrectVisible(false)}
        okText="提交修正"
        cancelText="取消"
        confirmLoading={correctMutation.isPending}
        destroyOnClose
        style={{ borderRadius: '12px' }}
      >
        <div style={{ marginBottom: '16px', padding: '8px 12px', background: '#FFF7ED', borderRadius: '6px', border: '1px solid #FED7AA' }}>
          <Space align="start">
            <InfoCircleOutlined style={{ color: '#EA580C', marginTop: '3px' }} />
            <div>
              <Text style={{ fontSize: '13px', color: '#C2410C' }}>
                依据 ISO 50001 规范，对已提交/已审核的数据进行任何改动，均会永久留存审计日志，必须详细填写修改原因。
              </Text>
            </div>
          </Space>
        </div>

        <Form form={correctForm} layout="vertical" requiredMark={false}>
          <Form.Item
            name="rawValue"
            label="修正后用能量"
            rules={[{ required: true, message: '请输入大于等于0的用能数值' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              placeholder="输入新的数值"
              onChange={(val) => setCorrectRawValue(val)}
            />
          </Form.Item>

          {renderCorrectPreview()}

          <Form.Item
            name="reason"
            label="修正原因说明"
            rules={[{ required: true, message: '请输入修正的具体合理原因' }]}
          >
            <Input.TextArea placeholder="详细描述修改原因，例如：仪表校准后修正累计电量" rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 数据审核 Modal */}
      <Modal
        title="审核能耗申报"
        open={isAuditModalVisible}
        onCancel={() => setIsAuditModalVisible(false)}
        footer={[
          <Button key="back" onClick={() => setIsAuditModalVisible(false)}>
            取消
          </Button>,
          <Button
            key="reject"
            danger
            loading={auditMutation.isPending}
            onClick={() => handleAuditSubmit('REJECTED')}
          >
            驳回
          </Button>,
          <Button
            key="confirm"
            type="primary"
            loading={auditMutation.isPending}
            onClick={() => handleAuditSubmit('CONFIRMED')}
            style={{ background: '#52c41a', borderColor: '#52c41a' }}
          >
            确认通过
          </Button>,
        ]}
        destroyOnClose
        style={{ borderRadius: '12px' }}
      >
        {auditRecord && (
          <div style={{ marginBottom: '24px' }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <div>
                <Text type="secondary">核算单元: </Text>
                <Text strong>{auditRecord.orgUnit.name}</Text>
              </div>
              <div>
                <Text type="secondary">计量仪表: </Text>
                <Text strong>{auditRecord.measurePoint.name}</Text>
              </div>
              <div>
                <Text type="secondary">申报数值: </Text>
                <Text strong>{auditRecord.rawValue} {auditRecord.rawUnit}</Text>
                <Text type="secondary" style={{ marginLeft: '12px' }}>折合: </Text>
                <Text strong>{auditRecord.value.toLocaleString()} {auditRecord.unit}</Text>
              </div>
              <div>
                <Text type="secondary">折标煤量: </Text>
                <Text strong style={{ color: '#E11D48' }}>{auditRecord.tceValue.toFixed(4)} tce</Text>
              </div>
              {auditRecord.remarks && (
                <div>
                  <Text type="secondary">申报备注: </Text>
                  <Text>{auditRecord.remarks}</Text>
                </div>
              )}
            </Space>
          </div>
        )}

        <Form form={auditForm} layout="vertical">
          <Form.Item name="remarks" label="审核批注 (选填)">
            <Input.TextArea placeholder="输入审批意见，或驳回具体原因" rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 审计日志抽屉 (Drawer) */}
      <Drawer
        title="能耗申报数据审计追踪日志"
        placement="right"
        width={500}
        onClose={() => {
          setIsLogVisible(false);
          setSelectedRecord(null);
        }}
        open={isLogVisible}
      >
        {recordDetails ? (
          <div>
            <div style={{ marginBottom: '24px' }}>
              <Title level={5}>用能记录概览</Title>
              <p>计量网点: <strong>{recordDetails.measurePoint.name}</strong></p>
              <p>所属主体: <strong>{recordDetails.orgUnit.name}</strong></p>
              <p>当前数值: <strong>{recordDetails.rawValue} {recordDetails.rawUnit}</strong></p>
              <p>当前状态:{' '}
                <Tag color={recordDetails.status === 'CONFIRMED' ? 'success' : recordDetails.status === 'PENDING' ? 'warning' : 'default'}>
                  {recordDetails.status}
                </Tag>
              </p>
            </div>

            <Divider />

            <Title level={5} style={{ marginBottom: '16px' }}>修改历史追溯 ({recordDetails.correctionLogs?.length || 0})</Title>
            {recordDetails.correctionLogs && recordDetails.correctionLogs.length > 0 ? (
              recordDetails.correctionLogs.map((log, idx) => (
                <Card key={log.id} style={{ marginBottom: '16px', background: '#F8FAFC' }} size="small">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <Tag color={log.action === 'UPDATE' ? 'orange' : 'red'}>
                      {log.action === 'UPDATE' ? '数值修正' : '标记作废'}
                    </Tag>
                    <Text type="secondary" style={{ fontSize: '12px' }}>
                      {dayjs(log.correctedAt).format('YYYY-MM-DD HH:mm:ss')}
                    </Text>
                  </div>
                  {log.action === 'UPDATE' && (
                    <div style={{ marginBottom: '8px', fontSize: '13px' }}>
                      <Text type="secondary">变更前: </Text>
                      <Text delete>{log.originalRawValue} {recordDetails.rawUnit}</Text>
                      <Text style={{ margin: '0 8px' }}>→</Text>
                      <Text type="secondary">变更后: </Text>
                      <Text strong>{log.newRawValue} {recordDetails.rawUnit}</Text>
                    </div>
                  )}
                  <div style={{ fontSize: '13px' }}>
                    <Text type="secondary">操作操作人ID: </Text>
                    <Text>{log.correctedBy}</Text>
                  </div>
                  <div style={{ marginTop: '8px', fontSize: '13px', background: '#FFF', padding: '6px 8px', borderRadius: '4px', border: '1px dashed #E2E8F0' }}>
                    <Text strong style={{ color: '#E28743' }}>修正原因: </Text>
                    <Text>{log.reason}</Text>
                  </div>
                </Card>
              ))
            ) : (
              <p style={{ color: '#94A3B8', textAlign: 'center', marginTop: '32px' }}>暂无修正修改记录，数据未被篡改过。</p>
            )}
          </div>
        ) : (
          <div style={{ padding: '64px', textAlign: 'center' }}><Spin tip="加载日志中..." /></div>
        )}
      </Drawer>

      {/* 批量导入 Modal */}
      <Modal
        title="批量导入能耗数据"
        open={isImportVisible}
        onOk={handleImport}
        onCancel={() => { setIsImportVisible(false); setImportFile(null); }}
        okText="开始导入"
        cancelText="取消"
        confirmLoading={importMutation.isPending}
        destroyOnClose
        style={{ borderRadius: '12px' }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <Text strong>1. 下载模板</Text>
            <div style={{ marginTop: 8 }}>
              <Space>
                <Button size="small" icon={<DownloadOutlined />} onClick={() => handleDownloadTemplate('energy-monthly')}>月度模板</Button>
                <Button size="small" icon={<DownloadOutlined />} onClick={() => handleDownloadTemplate('energy-daily')}>日度模板</Button>
              </Space>
            </div>
          </div>

          <div>
            <Text strong>2. 上传填好的文件</Text>
            <div style={{ marginTop: 8 }}>
              <Upload
                accept=".xlsx"
                maxCount={1}
                beforeUpload={(file) => {
                  setImportFile(file);
                  return false;
                }}
                onRemove={() => setImportFile(null)}
                fileList={importFile ? [{ uid: '-1', name: importFile.name, status: 'done' as const }] : []}
              >
                <Button icon={<UploadOutlined />}>选择 Excel 文件</Button>
              </Upload>
            </div>
          </div>

          <div>
            <Text strong>3. 重复数据处理策略</Text>
            <div style={{ marginTop: 8 }}>
              <Radio.Group
                value={importConflictStrategy}
                onChange={(e) => setImportConflictStrategy(e.target.value)}
              >
                <Radio.Button value="SKIP">跳过冲突行</Radio.Button>
                <Radio.Button value="OVERWRITE">覆盖已有数据（生成留痕）</Radio.Button>
              </Radio.Group>
            </div>
          </div>
        </Space>
      </Modal>
    </div>
  );
};

export default EnergyEntry;
