import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { Badge, Dropdown, List, Avatar, Button, Spin, Empty, Typography } from 'antd';
import { BellOutlined, CheckOutlined } from '@ant-design/icons';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import moment from 'moment';
import './NotificationBell.scss';
import { getNotificationType } from '../utils/notificationTypes';

const { Text } = Typography;
const MAX_ITEMS = 6; // so thong bao hien trong o tha xuong

const NotificationBell = () => {
  const { user } = useSelector((state) => state.auth);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [visible, setVisible] = useState(false);
  const navigate = useNavigate();
  const notificationPollRef = useRef(null);

  useEffect(() => {
    // Tải thông báo ban đầu
    fetchNotifications();
    
    // Thiết lập polling để kiểm tra thông báo mới mỗi phút
    notificationPollRef.current = setInterval(() => {
      fetchNotifications(false);
    }, 60000); // 60 giây
    
    return () => {
      // Xóa interval khi component unmount
      if (notificationPollRef.current) {
        clearInterval(notificationPollRef.current);
      }
    };
  }, [user]);

  const fetchNotifications = async (showLoading = true) => {
    if (!user || !user.id) return;
    
    try {
      if (showLoading) {
        setLoading(true);
      }
      
      // Lay TAT CA thong bao chua doc de dem dung so tren chuong;
      // truoc day dung _limit=5 nen chuong toi da chi hien 5.
      const response = await axios.get(`http://localhost:5000/notifications?recipient=${user.id}&read=false&_sort=createdAt&_order=desc`);

      if (response.data) {
        setUnreadCount(response.data.length);
        setNotifications(response.data.slice(0, MAX_ITEMS));
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  const handleVisibleChange = (flag) => {
    setVisible(flag);
    
    // Nếu mở dropdown, tải lại thông báo để đảm bảo dữ liệu mới nhất
    if (flag) {
      fetchNotifications();
    }
  };

  const markAsRead = async (notification) => {
    try {
      const now = new Date().toISOString();
      await axios.patch(`http://localhost:5000/notifications/${notification.id}`, {
        read: true,
        readAt: now,
        updatedAt: now
      });

      // Tải lại thông báo sau khi đánh dấu đã đọc
      fetchNotifications(false);
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      // Lay het thong bao chua doc (khong chi nhung cai dang hien) roi danh dau
      const now = new Date().toISOString();
      const { data: unread = [] } = await axios.get(
        `http://localhost:5000/notifications?recipient=${user.id}&read=false`
      );
      await Promise.all(unread.map(n =>
        axios.patch(`http://localhost:5000/notifications/${n.id}`, { read: true, readAt: now, updatedAt: now })
      ));
      
      // Tải lại thông báo sau khi đánh dấu tất cả đã đọc
      fetchNotifications();
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const handleNotificationClick = (notification) => {
    // Đánh dấu thông báo là đã đọc
    markAsRead(notification);
    
    // Đóng dropdown
    setVisible(false);
    
    // Chuyển hướng đến đường dẫn trong thông báo
    if (notification.link) navigate(notification.link);
  };

  const getNotificationIcon = (type) => {
    const cfg = getNotificationType(type);
    return <Avatar style={{ backgroundColor: cfg.color }} icon={cfg.icon} />;
  };

  const notificationMenu = (
    <div className="notif-panel">
      <div style={{ padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)' }}>
        <Text strong>
          Thông báo{unreadCount > 0 ? ` · ${unreadCount} chưa đọc` : ''}
        </Text>
        {unreadCount > 0 && (
          <Button 
            type="link" 
            size="small" 
            onClick={markAllAsRead}
            icon={<CheckOutlined />}
          >
            Đánh dấu tất cả đã đọc
          </Button>
        )}
      </div>
      
      {loading ? (
        <div style={{ padding: 20, textAlign: 'center' }}>
          <Spin />
        </div>
      ) : (
        <>
          {notifications.length > 0 ? (
            <List
              itemLayout="horizontal"
              dataSource={notifications}
              renderItem={(item) => (
                <List.Item 
                  onClick={() => handleNotificationClick(item)}
                  style={{ 
                    padding: '10px 16px', 
                    cursor: 'pointer',
                    backgroundColor: 'var(--brand-soft)'
                  }}
                  className="notification-item"
                >
                  <List.Item.Meta
                    avatar={getNotificationIcon(item.type)}
                    title={item.title}
                    description={
                      <div>
                        <div style={{ fontSize: '13px' }}>{item.message}</div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4 }}>
                          {getNotificationType(item.type).label} · {moment(item.createdAt).fromNow()}
                        </div>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Bạn đã đọc hết thông báo"
              style={{ padding: '20px 0' }}
            />
          )}

          <div style={{ padding: '10px 16px', textAlign: 'center', borderTop: '1px solid var(--border)' }}>
            <Button
              type="link"
              onClick={() => {
                setVisible(false);
                navigate('/notifications');
              }}
            >
              {unreadCount > notifications.length
                ? `Xem tất cả (còn ${unreadCount - notifications.length} chưa đọc)`
                : 'Xem tất cả thông báo'}
            </Button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <Dropdown
      dropdownRender={() => notificationMenu}
      trigger={['click']}
      open={visible}
      onOpenChange={handleVisibleChange}
      placement="bottomRight"
    >
      <Badge count={unreadCount} overflowCount={99}>
        <Button
          type="text"
          shape="circle"
          aria-label="Thông báo"
          icon={<BellOutlined style={{ fontSize: 18 }} />}
        />
      </Badge>
    </Dropdown>
  );
};

export default NotificationBell; 