/**
 * Content module - handles draft creation, approval, and publishing workflows
 */

export {
  requestApproval,
  handleApprovalResponse,
  parseCallbackData,
  getPendingApprovals,
  type ApprovalAction,
  type ApprovalRequest,
  type ApprovalLogEntry,
  type ApprovalLog
} from './approval.js';
