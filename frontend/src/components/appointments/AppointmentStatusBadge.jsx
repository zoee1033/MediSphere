import React from 'react';
import { Badge } from '../ui';

const STATUS_VARIANT_MAP = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  CHECKED_IN: 'default',
  WAITING: 'warning',
  IN_CONSULTATION: 'default',
  COMPLETED: 'success',
  CANCELLED: 'danger',
  NO_SHOW: 'neutral',
};

export function AppointmentStatusBadge({ status, theme = 'patient' }) {
  return (
    <Badge theme={theme} variant={STATUS_VARIANT_MAP[status] || 'neutral'}>
      {String(status || '').replace('_', ' ')}
    </Badge>
  );
}
