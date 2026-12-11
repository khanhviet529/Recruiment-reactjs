import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { Table, Tag, Button, Card, Input, DatePicker, Select, Space, message, Empty, Modal, Tooltip, Typography } from 'antd';
import { 
  EyeOutlined, 
  ClockCircleOutlined, 
  CheckCircleOutlined, 
  CloseCircleOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { formatSalary, formatLocation } from '../../utils/formatters';

const { Text } = Typography;

const { RangePicker } = DatePicker;
const { Option } = Select;
const { confirm } = Modal;

const ApplicationsPage = () => {
  const { user } = useSelector((state) => state.auth);
  const [applications, setApplications] = useState([]);
  const [jobData, setJobData] = useState({});
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({
    keyword: '',
    status: '',
    dateRange: null
  });

  useEffect(() => {
    if (user && user.id) {
      fetchApplications();
    }
  }, [user, pagination.current, pagination.pageSize, filters]);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      
      // Check if the user is logged in
      if (!user || !user.id) {
        message.error('Vui lòng đăng nhập để xem đơn ứng tuyển của bạn');
        setLoading(false);
        return;
      }

      // Fetch applications for this specific candidate
      const candidateId = user.id;
      const response = await axios.get(`http://localhost:5000/applications?candidateId=${candidateId}`);
      
      if (response.data && response.data.length > 0) {
        // Collect all job IDs to fetch job details (bo qua jobId hong: null/NaN)
        const isValidId = (v) => v !== null && v !== undefined && v !== '' && String(v) !== 'NaN';
        const jobIds = [...new Set(response.data.map(app => app.jobId).filter(isValidId).map(String))];
        const jobsData = {};

        // Fetch job details for each application
        await Promise.all(jobIds.map(async (jobId) => {
          try {
            const jobResponse = await axios.get(`http://localhost:5000/jobs/${jobId}`);
            const job = jobResponse.data;
            if (!job) return;

            // Ten cong ty: uu tien bang employers, roi den companyName luu trong tin
            let employer = null;
            try {
              const employerResponse = await axios.get(`http://localhost:5000/employers?userId=${job.employerId}`);
              employer = employerResponse.data?.[0] || null;
            } catch (e) {
              employer = null;
            }

            jobsData[jobId] = {
              ...job,
              employerName: employer?.companyName || job.companyName || '',
              employerLogo: employer?.logo || job.companyLogo || null
            };
          } catch (err) {
            // 404 = tin da bi xoa -> dung ban chup jobSnapshot trong don (ben duoi)
            if (err.response?.status !== 404) {
              console.error(`Error fetching job ${jobId}:`, err);
            }
          }
        }));

        setJobData(jobsData);

        // Format the applications with job data
        const formattedApplications = response.data.map(app => {
          const live = isValidId(app.jobId) ? jobsData[String(app.jobId)] : null;
          // Tin con -> lay tu tin; tin da go -> lay tu ban chup server luu khi xoa
          const job = live || app.jobSnapshot || {};
          const jobDeleted = !live;

          return {
            id: app.id,
            jobId: app.jobId,
            jobDeleted,
            jobTitle: job.title || app.jobTitle || 'Tin tuyển dụng không còn tồn tại',
            companyName: (live ? live.employerName : job.companyName) || app.companyName || '—',
            companyLogo: live?.employerLogo || null,
            location: formatLocation(job.location, '—'),
            appliedDate: app.appliedAt || app.createdAt,
            status: app.status || 'pending',
            salary: formatSalary(job.salary)
          };
        });
        
        // Apply filters
        let filteredData = [...formattedApplications];
        
        if (filters.keyword) {
          const keyword = filters.keyword.toLowerCase();
          filteredData = filteredData.filter(app => 
            app.jobTitle.toLowerCase().includes(keyword) || 
            app.companyName.toLowerCase().includes(keyword)
          );
        }
        
        if (filters.status) {
          filteredData = filteredData.filter(app => app.status === filters.status);
        }
        
        if (filters.dateRange && filters.dateRange[0] && filters.dateRange[1]) {
          const startDate = filters.dateRange[0].startOf('day');
          const endDate = filters.dateRange[1].endOf('day');
          
          filteredData = filteredData.filter(app => {
            const appDate = moment(app.appliedDate);
            return appDate.isSameOrAfter(startDate) && appDate.isSameOrBefore(endDate);
          });
        }
        
        // Apply pagination
        const total = filteredData.length;
        const startIndex = (pagination.current - 1) * pagination.pageSize;
        const endIndex = startIndex + pagination.pageSize;
        const paginatedData = filteredData.slice(startIndex, endIndex);
        
        setApplications(paginatedData);
        setPagination({
          ...pagination,
          total
        });
      } else {
        // No applications found
        setApplications([]);
        setPagination({
          ...pagination,
          total: 0
        });
      }
    } catch (error) {
      console.error('Error fetching applications:', error);
      message.error('Không thể tải danh sách ứng tuyển');
      setApplications([]);
    } finally {
      setLoading(false);
    }
  };

  const handleTableChange = (newPagination) => {
    setPagination({
      ...pagination,
      current: newPagination.current,
      pageSize: newPagination.pageSize
    });
  };

  const handleSearch = (value) => {
    setFilters({
      ...filters,
      keyword: value
    });
    setPagination({
      ...pagination,
      current: 1 // Reset to first page when searching
    });
  };

  const handleStatusChange = (value) => {
    setFilters({
      ...filters,
      status: value
    });
    setPagination({
      ...pagination,
      current: 1
    });
  };

  const handleDateRangeChange = (dates) => {
    setFilters({
      ...filters,
      dateRange: dates
    });
    setPagination({
      ...pagination,
      current: 1
    });
  };

  // Handle withdraw application (cancel application)
  const handleWithdrawApplication = (applicationId, jobTitle) => {
    confirm({
      title: 'Hủy đơn ứng tuyển',
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>Bạn có chắc chắn muốn hủy đơn ứng tuyển cho vị trí <strong>"{jobTitle}"</strong>?</p>
          <p style={{ color: '#e11d48', fontSize: '14px' }}>
            ⚠️ Lưu ý: Sau khi hủy, bạn có thể ứng tuyển lại vị trí này.
          </p>
        </div>
      ),
      okText: 'Hủy đơn ứng tuyển',
      okType: 'danger',
      cancelText: 'Không',
      async onOk() {
        try {
          // Update application status to 'withdrawn'
          await axios.patch(`http://localhost:5000/applications/${applicationId}`, {
            status: 'withdrawn',
            withdrawnAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
          
          message.success('Đã hủy đơn ứng tuyển thành công');
          fetchApplications(); // Refresh the list
        } catch (error) {
          console.error('Error withdrawing application:', error);
          message.error('Không thể hủy đơn ứng tuyển. Vui lòng thử lại sau.');
        }
      },
    });
  };

  const columns = [
    {
      title: 'Vị trí',
      dataIndex: 'jobTitle',
      key: 'jobTitle',
      render: (text, record) => (
        record.jobDeleted ? (
          // Tin da bi go: khong cho bam (trang /jobs/:id se 404)
          <Space size={6} wrap>
            <Text type="secondary">{text}</Text>
            <Tooltip title="Nhà tuyển dụng hoặc quản trị viên đã gỡ tin này. Đơn của bạn vẫn được lưu.">
              <Tag color="red">Tin đã gỡ</Tag>
            </Tooltip>
          </Space>
        ) : (
          <Link to={`/jobs/${record.jobId}`}>{text}</Link>
        )
      ),
    },
    {
      title: 'Công ty',
      dataIndex: 'companyName',
      key: 'companyName',
    },
    {
      title: 'Địa điểm',
      dataIndex: 'location',
      key: 'location',
    },
    {
      title: 'Mức lương',
      dataIndex: 'salary',
      key: 'salary',
    },
    {
      title: 'Ngày ứng tuyển',
      dataIndex: 'appliedDate',
      key: 'appliedDate',
      render: (date) => moment(date).format('DD/MM/YYYY'),
      sorter: (a, b) => moment(a.appliedDate).unix() - moment(b.appliedDate).unix(),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const statusConfig = {
          'pending': { color: 'warning', text: 'Chờ xử lý', icon: <ClockCircleOutlined /> },
          'reviewing': { color: 'processing', text: 'Đang xem xét', icon: <EyeOutlined /> },
          'interviewing': { color: 'blue', text: 'Phỏng vấn', icon: <ClockCircleOutlined /> },
          'offered': { color: 'success', text: 'Đã đề nghị', icon: <CheckCircleOutlined /> },
          'hired': { color: 'success', text: 'Đã tuyển', icon: <CheckCircleOutlined /> },
          'rejected': { color: 'error', text: 'Từ chối', icon: <CloseCircleOutlined /> },
          'withdrawn': { color: 'default', text: 'Đã rút hồ sơ', icon: <CloseCircleOutlined /> }
        };
        const config = statusConfig[status] || { color: 'default', text: status };
        return (
          <Tag color={config.color} icon={config.icon}>
            {config.text}
          </Tag>
        );
      },
      filters: [
        { text: 'Chờ xử lý', value: 'pending' },
        { text: 'Đang xem xét', value: 'reviewing' },
        { text: 'Phỏng vấn', value: 'interviewing' },
        { text: 'Đã đề nghị', value: 'offered' },
        { text: 'Đã tuyển', value: 'hired' },
        { text: 'Từ chối', value: 'rejected' },
        { text: 'Đã rút hồ sơ', value: 'withdrawn' },
      ],
      onFilter: (value, record) => record.status === value,
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_, record) => {
        const canWithdraw = ['pending', 'reviewing'].includes(record.status);
        
        return (
          <Space size="small">
            <Link to={`/candidate/applications/${record.id}`}>
              <Button type="primary" icon={<EyeOutlined />} size="small">
                Chi tiết
              </Button>
            </Link>
            {canWithdraw && (
              <Button 
                type="default" 
                danger 
                icon={<DeleteOutlined />} 
                size="small"
                onClick={() => handleWithdrawApplication(record.id, record.jobTitle)}
              >
                Hủy đơn
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="candidate-applications-page">
      <h1 className="mb-4">Lịch sử ứng tuyển</h1>
      
      <Card className="mb-4">
        <Space style={{ width: '100%' }} direction="vertical" size="middle">
          <div className="d-flex justify-content-between flex-wrap">
            <div style={{ marginRight: 16, marginBottom: 16, flexGrow: 1, maxWidth: 300 }}>
              <Input.Search 
                placeholder="Tìm kiếm vị trí, công ty..." 
                allowClear 
                onSearch={handleSearch}
                style={{ width: '100%' }}
              />
            </div>
            
            <div style={{ marginRight: 16, marginBottom: 16, width: 200 }}>
              <Select
                placeholder="Trạng thái"
                style={{ width: '100%' }}
                allowClear
                onChange={handleStatusChange}
              >
                <Option value="pending">Chờ xử lý</Option>
                <Option value="reviewing">Đang xem xét</Option>
                <Option value="interviewing">Phỏng vấn</Option>
                <Option value="offered">Đã đề nghị</Option>
                <Option value="hired">Đã tuyển</Option>
                <Option value="rejected">Từ chối</Option>
                <Option value="withdrawn">Đã rút hồ sơ</Option>
              </Select>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <RangePicker 
                onChange={handleDateRangeChange}
                placeholder={['Từ ngày', 'Đến ngày']}
              />
            </div>
          </div>
        </Space>
      </Card>
      
      <Card>
        {applications.length > 0 ? (
          <Table
            columns={columns}
            dataSource={applications}
            rowKey="id"
            pagination={pagination}
            loading={loading}
            onChange={handleTableChange}
          />
        ) : (
          <Empty 
            description={
              <span>
                {loading ? 'Đang tải dữ liệu...' : 'Bạn chưa có đơn ứng tuyển nào'}
              </span>
            }
          />
        )}
      </Card>
    </div>
  );
};

export default ApplicationsPage; 