import React from 'react';
import {
  BellOutlined,
  FileDoneOutlined,
  UserAddOutlined,
  RollbackOutlined,
  StopOutlined,
  FileTextOutlined,
  CalendarOutlined,
  MessageOutlined,
  StarOutlined,
} from '@ant-design/icons';

/**
 * Cấu hình hiển thị cho từng loại thông báo — dùng chung cho chuông ở Header
 * và trang /notifications để nhãn, màu, biểu tượng luôn khớp nhau.
 * Thông báo được server tạo tự động (xem Database-main/server-with-upload.js).
 */
export const NOTIFICATION_TYPES = {
  application_status_changed: { label: 'Cập nhật hồ sơ', color: '#4f46e5', tag: 'blue', icon: <FileDoneOutlined /> },
  application_received: { label: 'Đơn ứng tuyển mới', color: '#059669', tag: 'green', icon: <UserAddOutlined /> },
  application_withdrawn: { label: 'Ứng viên rút hồ sơ', color: '#64748b', tag: 'default', icon: <RollbackOutlined /> },
  job_removed: { label: 'Tin đã gỡ', color: '#dc2626', tag: 'red', icon: <StopOutlined /> },
  job_posted: { label: 'Việc làm mới', color: '#0891b2', tag: 'cyan', icon: <FileTextOutlined /> },
  new_job_posting: { label: 'Việc làm mới', color: '#0891b2', tag: 'cyan', icon: <FileTextOutlined /> },
  job_recommendation: { label: 'Gợi ý việc làm', color: '#d97706', tag: 'orange', icon: <StarOutlined /> },
  interview_scheduled: { label: 'Lịch phỏng vấn', color: '#7c3aed', tag: 'purple', icon: <CalendarOutlined /> },
  new_message: { label: 'Tin nhắn', color: '#db2777', tag: 'magenta', icon: <MessageOutlined /> },
};

const DEFAULT_TYPE = { label: 'Thông báo', color: '#64748b', tag: 'default', icon: <BellOutlined /> };

export const getNotificationType = (type) => NOTIFICATION_TYPES[type] || DEFAULT_TYPE;
