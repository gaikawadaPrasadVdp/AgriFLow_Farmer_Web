export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface NotificationOut {
  id: string;
  title: string;
  message: string;
  type: NotificationType | string;
  is_read: boolean;
  reference_type?: string | null;
  reference_id?: string | null;
  created_at: string;
}

export interface UnreadCountOut {
  unread_count: number;
}
