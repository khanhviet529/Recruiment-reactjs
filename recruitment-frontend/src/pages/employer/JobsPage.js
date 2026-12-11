import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Table, Button, Space, Tag, Input, Select, DatePicker, Card, Modal, message, Tooltip } from 'antd';
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined, ExclamationCircleOutlined, InfoCircleOutlined, CheckCircleOutlined } from '@ant-design/icons';
import moment from 'moment';

const { Search } = Input;
const { Option } = Select;
const { RangePicker } = DatePicker;
const { confirm } = Modal;

const JobsPage = () => {
  const { user } = useSelector((state) => state.auth);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    search: '',
    dateRange: null
  });

  useEffect(() => {
    fetchJobs();
  }, [filters]);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`http://localhost:5000/jobs`, {
        params: {
          employerId: user.id,
          status: filters.status !== 'all' ? filters.status : undefined,
          q: filters.search || undefined,
          _sort: 'createdAt',
          _order: 'desc'
        }
      });
      
      // Fetch applications count for each job
      const jobsWithCounts = await Promise.all(
        response.data.map(async (job) => {
          try {
            const applicationsResponse = await axios.get(`http://localhost:5000/applications?jobId=${job.id}`);
            const applicationsCount = applicationsResponse.data ? applicationsResponse.data.length : 0;
            
            return {
              ...job,
              applicationsCount,
              // Map fields properly
              position: job.positions || job.title, // Use positions field or fallback to title
              postedDate: job.createdAt || job.postedAt, // Use createdAt or postedAt
              deadline: job.applicationDeadline || job.deadline // Use applicationDeadline or deadline
            };
          } catch (error) {
            console.error(`Error fetching applications for job ${job.id}:`, error);
            return {
              ...job,
              applicationsCount: 0,
              position: job.positions || job.title,
              postedDate: job.createdAt || job.postedAt,
              deadline: job.applicationDeadline || job.deadline
            };
          }
        })
      );
      
      setJobs(jobsWithCounts);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (status) => {
    setFilters(prev => ({ ...prev, status }));
  };

  const handleSearch = (value) => {
    setFilters(prev => ({ ...prev, search: value }));
  };

  const handleDateRangeChange = (dates) => {
    setFilters(prev => ({ ...prev, dateRange: dates }));
  };

  const handleDeleteJob = async (id) => {
    confirm({
      title: 'Bạn có chắc chắn muốn xóa tin tuyển dụng này?',
      icon: <ExclamationCircleOutlined />,
      content: 'Tin sẽ bị gỡ khỏi trang và không thể khôi phục. Đơn ứng tuyển của ứng viên vẫn được giữ lại và họ sẽ nhận được thông báo.',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      async onOk() {
        try {
          await axios.delete(`http://localhost:5000/jobs/${id}`);
          message.success('Xóa tin tuyển dụng thành công');
          fetchJobs();
        } catch (error) {
          console.error('Error deleting job:', error);
          message.error('Có lỗi xảy ra khi xóa tin tuyển dụng');
        }
      },
    });
  };

  const handleResumeJob = async (id) => {
    confirm({
      title: 'Tiếp tục đăng tin tuyển dụng này?',
      icon: <CheckCircleOutlined />,
      content: 'Tin tuyển dụng sẽ được tiếp tục phát hành và hiển thị cho ứng viên.',
      okText: 'Tiếp tục',
      cancelText: 'Hủy',
      async onOk() {
        try {
          await axios.patch(`http://localhost:5000/jobs/${id}/status`, {
            status: 'active'
          });
          message.success('Đã tiếp tục đăng tin tuyển dụng');
          fetchJobs();
        } catch (error) {
          console.error('Error resuming job:', error);
          message.error('Có lỗi xảy ra khi tiếp tục đăng tin tuyển dụng');
        }
      },
    });
  };

  const columns = [
    {
      title: 'Tiêu đề',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <Link to={`/employer/jobs/${record.id}`}>{text}</Link>
      ),
    },
    // {
    //   title: 'Vị trí',
    //   dataIndex: 'position',
    //   key: 'position',
    //   render: (text, record) => {
    //     // Display positions count if available, otherwise show title
    //     if (record.positions && typeof record.positions === 'number') {
    //       return `${record.positions} vị trí`;
    //     }
    //     return text || record.title || 'N/A';
    //   },
    // },
    {
      title: 'Địa điểm',
      dataIndex: 'location',
      key: 'location',
    },
    {
      title: 'Ngày đăng',
      dataIndex: 'postedDate',
      key: 'postedDate',
      render: (date) => date ? moment(date).format('DD/MM/YYYY') : 'N/A',
    },
    {
      title: 'Hạn nộp',
      dataIndex: 'deadline',
      key: 'deadline',
      render: (date) => date ? moment(date).format('DD/MM/YYYY') : 'N/A',
    },
    {
      title: 'Số ứng viên',
      dataIndex: 'applicationsCount',
      key: 'applicationsCount',
      render: (count) => {
        return (
          <span style={{ 
            color: count > 0 ? 'black' : '#64748b' 
          }}>
            {count || 0}
          </span>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => {
        const statusConfig = {
          'active': { color: 'success', text: 'Đang tuyển' },
          'closed': { color: 'error', text: 'Đã đóng' },
          'draft': { color: 'warning', text: 'Bản nháp' },
          'paused': { color: 'orange', text: 'Tạm dừng' }
        };
        const config = statusConfig[status] || { color: 'default', text: status };
        
        return (
          <div>
            <Tag color={config.color}>{config.text}</Tag>
            {status === 'paused' && record.pauseReason && (
              <Tooltip title={record.pauseReason}>
                <InfoCircleOutlined style={{ marginLeft: 8, color: '#d97706' }} />
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: 'Hành động',
      key: 'action',
      render: (_, record) => (
        <Space size="middle">
          <Link to={`/employer/jobs/edit/${record.id}`}>
            <Button type="link" icon={<EditOutlined />}>Sửa</Button>
          </Link>
          {record.status === 'paused' && (
            <Button 
              type="link" 
              icon={<CheckCircleOutlined />}
              onClick={() => handleResumeJob(record.id)}
            >
              Tiếp tục đăng tin
            </Button>
          )}
          <Button 
            type="link" 
            danger 
            icon={<DeleteOutlined />}
            onClick={() => handleDeleteJob(record.id)}
          >
            Xóa
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="employer-jobs-page">
      <div className="page-header mb-4">
        <h2>Quản lý tin tuyển dụng</h2>
        <Link to="/employer/jobs/new">
          <Button type="primary" icon={<PlusOutlined />}>
            Đăng tin mới
          </Button>
        </Link>
      </div>

      <Card className="mb-4">
        <div className="filters">
          <Space size="large">
            <Select
              defaultValue="all"
              style={{ width: 120 }}
              onChange={handleStatusChange}
            >
              <Option value="all">Tất cả</Option>
              <Option value="active">Đang tuyển</Option>
              <Option value="paused">Tạm dừng</Option>
              <Option value="closed">Đã đóng</Option>
              <Option value="draft">Bản nháp</Option>
            </Select>

            <Search
              placeholder="Tìm kiếm tin tuyển dụng"
              allowClear
              onSearch={handleSearch}
              style={{ width: 300 }}
            />

            <RangePicker
              onChange={handleDateRangeChange}
              format="DD/MM/YYYY"
            />
          </Space>
        </div>
      </Card>

      <Table
        columns={columns}
        dataSource={jobs}
        rowKey="id"
        loading={loading}
        pagination={{
          defaultPageSize: 10,
          showSizeChanger: true,
          showTotal: (total) => `Tổng số ${total} tin tuyển dụng`
        }}
      />
    </div>
  );
};

export default JobsPage;
