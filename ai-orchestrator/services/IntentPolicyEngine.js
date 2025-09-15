class IntentPolicyEngine {
  constructor() {
    // Default per-tenant policies can be loaded from DB later
    this.defaultPolicy = {
      autoExecute: ['status_check', 'password_reset_help'],
      requireApproval: ['refund_request', 'account_closure', 'data_export'],
      alwaysEscalate: ['threat', 'legal']
    };
  }

  detectIntent(text) {
    const lower = (text || '').toLowerCase();
    if (lower.includes('refund')) return 'refund_request';
    if (lower.includes('password')) return 'password_reset_help';
    if (lower.includes('status')) return 'status_check';
    if (lower.includes('delete account') || lower.includes('close account')) return 'account_closure';
    if (lower.includes('lawyer') || lower.includes('legal')) return 'legal';
    return 'general';
  }

  actionForIntent(intent, tenantPolicy) {
    const policy = tenantPolicy || this.defaultPolicy;
    if (policy.alwaysEscalate.includes(intent)) return 'escalate';
    if (policy.autoExecute.includes(intent)) return 'auto';
    if (policy.requireApproval.includes(intent)) return 'approve';
    return 'approve';
  }
}

module.exports = { IntentPolicyEngine };



