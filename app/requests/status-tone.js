// The badge tone of each collaboration request status (SC-24 table, SC-25 header); the status is always in words too.
export const STATUS_TONE = {
  pending: 'info', under_review: 'warning', info_requested: 'warning', accepted: 'success',
  confirmed: 'success', declined: 'danger', withdrawn: 'neutral'
};
export const statusTone = (status) => STATUS_TONE[status] || 'neutral';
