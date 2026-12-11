import React from 'react';
import parse, { domToReact } from 'html-react-parser';

/**
 * Hiển thị mô tả / yêu cầu / quyền lợi của tin tuyển dụng.
 *
 * Dữ liệu có nhiều dạng tùy tin được tạo bằng cách nào:
 *   - chuỗi HTML từ trình soạn thảo ReactQuill: "<ul><li>...</li></ul>", "<p>..</p>"
 *   - mảng chuỗi thường: ["Biết React", "Biết Git"]
 *   - mảng chứa HTML (tin tạo bằng form cũ): ["<p>..</p><p>..</p>"]
 *   - chuỗi thường có xuống dòng
 * Trước đây mỗi trang tự xử lý một kiểu nên chỗ thì hiện nguyên thẻ "<p>",
 * chỗ thì báo "Không có thông tin", chỗ thì crash (parse() một mảng).
 *
 * HTML do nhà tuyển dụng nhập được LỌC: chỉ giữ thẻ định dạng cơ bản,
 * bỏ mọi thuộc tính (onclick, style...), chỉ giữ href http(s)/mailto.
 */

const ALLOWED_TAGS = new Set([
  'p', 'br', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u', 's',
  'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'span', 'div', 'code', 'pre',
]);
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template']);
const VOID_TAGS = new Set(['br']);

const hasHtml = (s) => typeof s === 'string' && /<\/?[a-z][\s\S]*?>/i.test(s);

// Ô ReactQuill bỏ trống vẫn có giá trị "<p><br></p>"
export const htmlToText = (html) =>
  String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();

export const isRichTextEmpty = (value) => {
  if (Array.isArray(value)) return value.every(isRichTextEmpty);
  return htmlToText(value) === '';
};

const parseOptions = {
  replace(node) {
    if (DROP_WITH_CONTENT.has(node.name) || node.type === 'script' || node.type === 'style') {
      return <></>;
    }
    if (node.type !== 'tag') return undefined; // text node: giữ nguyên

    const children = node.children && node.children.length
      ? domToReact(node.children, parseOptions)
      : undefined;

    // Thẻ không cho phép: bỏ thẻ nhưng giữ nội dung chữ bên trong
    if (!ALLOWED_TAGS.has(node.name)) return <>{children}</>;

    const props = {};
    if (node.name === 'a') {
      const href = (node.attribs && node.attribs.href) || '';
      if (/^(https?:|mailto:)/i.test(href.trim())) {
        props.href = href.trim();
        props.target = '_blank';
        props.rel = 'noopener noreferrer';
      }
    }
    return React.createElement(node.name, props, VOID_TAGS.has(node.name) ? undefined : children);
  },
};

const RichText = ({ value, emptyText = 'Chưa có thông tin', className }) => {
  if (value == null || isRichTextEmpty(value)) {
    return <span className="text-muted">{emptyText}</span>;
  }

  // Mảng chuỗi thường -> danh sách gạch đầu dòng
  if (Array.isArray(value)) {
    const items = value.filter((v) => !isRichTextEmpty(v));
    if (!items.some(hasHtml)) {
      return (
        <ul className={className} style={{ margin: 0, paddingLeft: 20 }}>
          {items.map((item, i) => <li key={i}>{String(item)}</li>)}
        </ul>
      );
    }
    // Mảng có HTML -> ghép lại rồi hiển thị như một khối HTML
    value = items.join('');
  }

  const text = String(value);
  if (!hasHtml(text)) {
    // Chuỗi thường: giữ xuống dòng
    return <div className={className} style={{ whiteSpace: 'pre-line' }}>{text}</div>;
  }

  return <div className={`rich-text ${className || ''}`}>{parse(text, parseOptions)}</div>;
};

export default RichText;
