import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Table, Button, message } from 'antd';
import {
  FileOutlined,
  UserOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined
} from '@ant-design/icons';

const DashboardPage = () => {
  const { user } = useSelector((state) => state.auth);
  const [stats, setStats] = useState({
    totalJobs: 0,
    activeJobs: 0,
    totalApplications: 0,
    newApplications: 0,
    interviewsScheduled: 0,
    hiredCandidates: 0
  });
  const [recentApplications, setRecentApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        
        // Thử lấy dữ liệu từ API
        try {
          // Truoc day phai co ban ghi trong bang employers moi tai du lieu ->
          // tai khoan chua co ho so cong ty thi dashboard trong tron.
          // jobs.employerId luu theo users.id nen khong can bang employers.
          {
            const jobsResponse = await axios.get(`http://localhost:5000/jobs?employerId=${user.id}`);
            const jobs = jobsResponse.data || [];

            // Lấy đơn ứng tuyển cho các công việc của nhà tuyển dụng
            const jobIds = jobs.map(job => String(job.id));
            let applications = [];

            if (jobIds.length > 0) {
              // Lấy tất cả đơn ứng tuyển
              const allApplicationsResponse = await axios.get(`http://localhost:5000/applications`);
              // Lọc ra các đơn ứng tuyển thuộc về công việc của nhà tuyển dụng
              applications = (allApplicationsResponse.data || [])
                .filter(app => jobIds.includes(String(app.jobId)))
                // Moi nhat len truoc de "gan day" dung nghia
                .sort((a, b) => new Date(b.appliedAt || b.createdAt || 0) - new Date(a.appliedAt || a.createdAt || 0));
            }

            // Lấy 5 đơn ứng tuyển gần đây nhất
            const recentApplications = await Promise.all(
              applications.slice(0, 5).map(async (app) => {
                try {
                  // Lấy thông tin công việc
                  const job = jobs.find(j => String(j.id) === String(app.jobId)) || {};

                  // applications.candidateId luu users.id -> tim theo userId truoc, roi moi theo id
                  let candidateResponse = await axios.get(`http://localhost:5000/candidates?userId=${app.candidateId}`);
                  if (!candidateResponse.data?.length) {
                    candidateResponse = await axios.get(`http://localhost:5000/candidates?id=${app.candidateId}`);
                  }
                  const candidate = candidateResponse.data?.[0] || {};
                  const fullName = `${candidate.firstName || ''} ${candidate.lastName || ''}`.trim();

                  return {
                    id: app.id,
                    candidateId: app.candidateId,
                    candidateName: fullName || app.candidateName || 'Ứng viên',
                    jobId: app.jobId,
                    jobTitle: job.title || 'Không xác định',
                    appliedDate: app.appliedAt || app.createdAt,
                    status: app.status || 'pending'
                  };
                } catch (error) {
                  console.error('Error processing application:', error);
                  return {
                    id: app.id,
                    candidateId: app.candidateId,
                    candidateName: 'Unknown',
                    jobId: app.jobId,
                    jobTitle: 'Unknown',
                    appliedDate: app.appliedAt || app.createdAt,
                    status: app.status || 'pending'
                  };
                }
              })
            );
            
            // Cập nhật thống kê
            setStats({
              totalJobs: jobs.length,
              activeJobs: jobs.filter(job => job.status === 'active').length,
              totalApplications: applications.length,
              // DB dung 'pending' cho don moi, khong co 'applied'
              newApplications: applications.filter(app => app.status === 'pending' || app.status === 'applied').length,
              interviewsScheduled: applications.filter(app => app.status === 'reviewing' || app.status === 'interviewing').length,
              hiredCandidates: applications.filter(app => app.status === 'hired').length
            });
            
            setRecentApplications(recentApplications);
          }
        } catch (error) {
          console.error('Error fetching data from API:', error);
          // Khong hien du lieu gia (truoc day hien "Nguyen Van A"...) khi loi server
          message.error('Không tải được dữ liệu bảng điều khiển. Kiểm tra máy chủ dữ liệu (cổng 5000).');
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user && user.id) {
      fetchDashboardData();
    } else {
      setLoading(false);
    }
  }, [user]);

  const columns = [
    {
      title: 'Ứng viên',
      dataIndex: 'candidateName',
      key: 'candidateName',
    },
    {
      title: 'Vị trí',
      dataIndex: 'jobTitle',
      key: 'jobTitle',
    },
    {
      title: 'Ngày nộp',
      dataIndex: 'appliedDate',
      key: 'appliedDate',
      render: (date) => new Date(date).toLocaleDateString('vi-VN')
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        // Ten mau phai la class Bootstrap that (text-primary, text-danger...);
        // truoc day dung 'processing' / 'error' nen khong co mau.
        const statusConfig = {
          'pending': { color: 'warning', text: 'Chờ xử lý' },
          'reviewing': { color: 'primary', text: 'Đang xem xét' },
          'interviewing': { color: 'info', text: 'Phỏng vấn' },
          'offered': { color: 'success', text: 'Đã đề nghị' },
          'hired': { color: 'success', text: 'Đã tuyển' },
          'rejected': { color: 'danger', text: 'Từ chối' },
          'withdrawn': { color: 'secondary', text: 'Ứng viên đã rút' }
        };
        const config = statusConfig[status] || { color: 'default', text: status };
        return <span className={`text-${config.color}`}>{config.text}</span>;
      }
    },
    {
      title: 'Hành động',
      key: 'action',
      render: (_, record) => (
        <Link to={`/employer/applications/${record.id}`}>
          <Button type="link">Xem chi tiết</Button>
        </Link>
      ),
    },
  ];

  const TILES = [
    { label: 'Tin tuyển dụng', value: stats.totalJobs, icon: <FileOutlined />,
      hint: `${stats.activeJobs} tin đang hoạt động`, to: '/employer/jobs' },
    { label: 'Đơn ứng tuyển', value: stats.totalApplications, icon: <UserOutlined />,
      hint: `${stats.newApplications} đơn mới chưa xem`, to: '/employer/applications' },
    { label: 'Đang đánh giá', value: stats.interviewsScheduled, icon: <ClockCircleOutlined />,
      hint: 'Ứng viên ở vòng phỏng vấn / đánh giá', to: '/employer/applications' },
    { label: 'Đã tuyển', value: stats.hiredCandidates, icon: <CheckCircleOutlined />,
      hint: 'Ứng viên đã nhận việc', to: '/employer/applications' },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Bảng điều khiển</h1>
          <p className="page-desc">Tổng quan tin tuyển dụng và đơn ứng tuyển của công ty</p>
        </div>
        <div className="page-actions">
          <Link to="/employer/jobs/new">
            <Button type="primary" icon={<FileOutlined />}>Đăng tin tuyển dụng</Button>
          </Link>
          <Link to="/employer/jobs"><Button>Quản lý tin</Button></Link>
        </div>
      </div>

      <div className="stat-grid">
        {TILES.map((t) => (
          <Link className="stat-tile" key={t.label} to={t.to}>
            <div className="stat-tile__label">{t.icon} {t.label}</div>
            <div className="stat-tile__value">{loading ? '…' : t.value}</div>
            <div className="stat-tile__hint">{t.hint}</div>
          </Link>
        ))}
      </div>

      <div className="panel">
        <div className="panel__head">
          <h2 className="panel__title">
            Đơn ứng tuyển gần đây
            {!loading && stats.totalApplications > recentApplications.length && (
              <span style={{ fontWeight: 400, fontSize: 13, color: 'var(--text-muted)', marginLeft: 8 }}>
                ({recentApplications.length} mới nhất / {stats.totalApplications} đơn)
              </span>
            )}
          </h2>
          <Link to="/employer/applications">Xem tất cả {stats.totalApplications > 0 ? `(${stats.totalApplications})` : ''}</Link>
        </div>
        <div className="table-wrap">
          <Table
            columns={columns}
            dataSource={recentApplications}
            rowKey="id"
            loading={loading}
            pagination={false}
            locale={{ emptyText: 'Chưa có đơn ứng tuyển nào' }}
          />
        </div>
      </div>
    </>
  );
};

export default DashboardPage;
