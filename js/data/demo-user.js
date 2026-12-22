// Tài khoản mẫu của chế độ xem thử, tách riêng để dữ liệu thật không phải tải dữ liệu mẫu.
import { t } from '../core/i18n.js';

export const DEMO_USER = {
  id: 'demo-user', displayName: 'Minh Anh', avatar: null, bio: t('account.demoBio'),
  role: 'user', createdAt: '2025-03-12T04:00:00.000Z', isDemo: true,
};
