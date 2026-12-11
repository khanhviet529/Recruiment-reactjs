/**
 * Địa điểm có thể là chuỗi ("Hà Nội") hoặc object { address, city, country }.
 */
export const formatLocation = (location, fallback = 'Chưa cập nhật') => {
  if (!location) return fallback;
  if (typeof location === 'string') return location.trim() || fallback;
  if (typeof location === 'object') {
    const text = [location.address, location.city, location.country].filter(Boolean).join(', ');
    return text || fallback;
  }
  return fallback;
};

const PERIOD_LABELS = {
  hourly: 'giờ',
  daily: 'ngày',
  weekly: 'tuần',
  monthly: 'tháng',
  yearly: 'năm',
  annually: 'năm',
};

/**
 * Hiển thị mức lương của tin tuyển dụng.
 * Nhà tuyển dụng có thể để trống min/max (hoặc ẩn lương) khi đăng tin,
 * nên mọi trường đều có thể thiếu -> không bao giờ trả về "undefined"/"NaN".
 *
 * salary: { min, max, currency, period, isHidden }
 */
export const formatSalary = (salary, fallback = 'Thương lượng') => {
  if (!salary || typeof salary !== 'object' || salary.isHidden) return fallback;

  const min = Number(salary.min) || 0;
  const max = Number(salary.max) || 0;
  if (!min && !max) return fallback;

  const fmt = (n) => n.toLocaleString('vi-VN');
  const currency = salary.currency || 'VND';
  const period = PERIOD_LABELS[salary.period] || salary.period;
  const suffix = period ? `${currency}/${period}` : currency;

  if (min && max) return `${fmt(min)} - ${fmt(max)} ${suffix}`;
  if (min) return `Từ ${fmt(min)} ${suffix}`;
  return `Đến ${fmt(max)} ${suffix}`;
};
