/**
 * Auto-Approval Background Job
 * Runs hourly to auto-approve pending requests older than 7 days
 * Replaces: Manual approval requirement
 */

import { ApprovalService } from "@/src/domain/services/ApprovalService";

export class AutoApprovalJob {
  private approvalService: ApprovalService;

  constructor() {
    this.approvalService = new ApprovalService();
  }

  /**
   * Executes the auto-approval job
   * Should be called by a cron job or scheduler
   */
  async execute(): Promise<{ approved: number; errors: number }> {
    console.log(`[AutoApprovalJob] Starting auto-approval job at ${new Date().toISOString()}`);
    
    try {
      const approvedCount = await this.approvalService.autoApprovePendingLeaves();
      
      console.log(`[AutoApprovalJob] Completed. Approved ${approvedCount} leave requests.`);
      
      return {
        approved: approvedCount,
        errors: 0
      };
    } catch (error) {
      console.error("[AutoApprovalJob] Error:", error);
      return {
        approved: 0,
        errors: 1
      };
    }
  }
}

