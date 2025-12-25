/**
 * Approval Service
 * Replaces: Approval logic in Retool
 * 
 * Handles:
 * - Leave request approval/rejection
 * - Self-approval prevention (except Ossama)
 * - HR approval requirements
 * - Auto-approval after 7 days
 * - Balance updates on approval
 * - Email notifications
 * - Calendar event creation
 */

import { User, Leave, LeaveStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { BalanceService } from "./BalanceService";
import { LeaveCalculationService } from "./LeaveCalculationService";
import { EmailService } from "@/src/infrastructure/external/email/EmailService";

export class ApprovalService {
  private balanceService: BalanceService;
  private calculationService: LeaveCalculationService;
  private emailService: EmailService;
  
  constructor() {
    this.balanceService = new BalanceService();
    this.calculationService = new LeaveCalculationService();
    this.emailService = new EmailService();
  }
  
  /**
   * Approves a leave request
   * Replaces: Approval logic in Retool supervisor app
   */
  async approveLeaveRequest(
    leaveId: string,
    approver: User,
    notes?: string
  ): Promise<void> {
    const leave = await prisma.leave.findUnique({
      where: { id: leaveId },
      include: { user: true }
    });
    
    if (!leave) {
      throw new Error(`Leave request not found: ${leaveId}`);
    }
    
    // Check self-approval (except Ossama ElDeeb)
    if (leave.userEmail === approver.email && 
        approver.email !== 'ossama@tempo.fit') {
      throw new Error('Supervisors cannot approve their own requests');
    }
    
    // Check if HR approval required
    const hrRequiredTypes = ['Sick Leave', 'Maternity Leave', 'Paternity Leave'];
    if (hrRequiredTypes.includes(leave.type)) {
      if (!leave.hrApproval) {
        throw new Error('HR approval required for this leave type');
      }
    }
    
    // Update status
    await prisma.leave.update({
      where: { id: leaveId },
      data: {
        status: LeaveStatus.APPROVED,
        moderator: approver.name || approver.email,
        moderatorNote: notes,
        updatedAt: new Date()
      }
    });
    
    // Calculate and update balance
    await this.balanceService.applyLeaveImpact(leave);
    
    // Create calendar event
    await this.createCalendarEvent(leave);
    
    // Send email notification
    await this.sendApprovalEmail(leave, approver);
  }
  
  /**
   * Rejects a leave request
   */
  async rejectLeaveRequest(
    leaveId: string,
    approver: User,
    notes?: string
  ): Promise<void> {
    const leave = await prisma.leave.findUnique({
      where: { id: leaveId }
    });
    
    if (!leave) {
      throw new Error(`Leave request not found: ${leaveId}`);
    }
    
    // Update status (no balance change on rejection)
    await prisma.leave.update({
      where: { id: leaveId },
      data: {
        status: LeaveStatus.REJECTED,
        moderator: approver.name || approver.email,
        moderatorNote: notes,
        updatedAt: new Date()
      }
    });
    
    // Send email notification
    await this.sendRejectionEmail(leave, approver);
  }
  
  /**
   * Deletes a leave request and restores balance
   * Replaces: Request deletion in Retool
   */
  async deleteLeaveRequest(
    leaveId: string,
    deletedBy: User
  ): Promise<void> {
    const leave = await prisma.leave.findUnique({
      where: { id: leaveId }
    });
    
    if (!leave) {
      throw new Error(`Leave request not found: ${leaveId}`);
    }
    
    // If approved, restore balance
    if (leave.status === LeaveStatus.APPROVED) {
      await this.balanceService.reverseLeaveImpact(leave);
    }
    
    // Delete the request (all calculations associated with it are gone)
    await prisma.leave.delete({
      where: { id: leaveId }
    });
    
    // Send email notification
    await this.sendDeletionEmail(leave, deletedBy);
  }
  
  /**
   * Auto-approves pending requests older than 7 days
   * Replaces: Manual approval requirement
   */
  async autoApprovePendingLeaves(): Promise<number> {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const pendingLeaves = await prisma.leave.findMany({
      where: {
        status: LeaveStatus.PENDING,
        createdAt: {
          lte: sevenDaysAgo
        }
      },
      include: { user: true }
    });
    
    let approvedCount = 0;
    
    for (const leave of pendingLeaves) {
      try {
        // Auto-approve
        await prisma.leave.update({
          where: { id: leave.id },
          data: {
            status: LeaveStatus.APPROVED,
            autoApproved: true,
            autoApprovedAt: new Date(),
            moderator: 'System (Auto-Approval)',
            moderatorNote: 'Automatically approved after 7 days without response',
            updatedAt: new Date()
          }
        });
        
        // Apply balance impact
        await this.balanceService.applyLeaveImpact(leave);
        
        // Create calendar event
        await this.createCalendarEvent(leave);
        
        // Send notification
        await this.sendAutoApprovalEmail(leave);
        
        approvedCount++;
      } catch (error) {
        console.error(`Error auto-approving leave ${leave.id}:`, error);
        // Continue with other leaves
      }
    }
    
    return approvedCount;
  }
  
  /**
   * Creates calendar event for approved leave
   * Replaces: Manual calendar blocking
   */
  private async createCalendarEvent(leave: Leave): Promise<void> {
    await prisma.events.create({
      data: {
        title: `${leave.userName} on Leave`,
        description: `${leave.type} for ${leave.workingDays || leave.days} days`,
        startDate: leave.startDate,
        endDate: leave.endDate
      }
    });
  }
  
  /**
   * Sends approval email notification
   * Replaces: Email triggers in Retool
   */
  private async sendApprovalEmail(leave: Leave, approver: User): Promise<void> {
    try {
      await this.emailService.sendApprovalEmail(
        leave.userEmail,
        leave.userName,
        leave.type,
        new Date(leave.startDate),
        new Date(leave.endDate),
        approver.name || approver.email || "System",
        leave.moderatorNote || undefined
      );
    } catch (error) {
      console.error("Error sending approval email:", error);
      // Don't throw - email failure shouldn't block approval
    }
  }
  
  /**
   * Sends rejection email notification
   */
  private async sendRejectionEmail(leave: Leave, approver: User): Promise<void> {
    try {
      await this.emailService.sendRejectionEmail(
        leave.userEmail,
        leave.userName,
        leave.type,
        new Date(leave.startDate),
        new Date(leave.endDate),
        approver.name || approver.email || "System",
        leave.moderatorNote || undefined
      );
    } catch (error) {
      console.error("Error sending rejection email:", error);
    }
  }
  
  /**
   * Sends deletion email notification
   */
  private async sendDeletionEmail(leave: Leave, deletedBy: User): Promise<void> {
    try {
      await this.emailService.sendDeletionEmail(
        leave.userEmail,
        leave.userName,
        leave.type,
        new Date(leave.startDate),
        new Date(leave.endDate),
        deletedBy.name || deletedBy.email || "System"
      );
    } catch (error) {
      console.error("Error sending deletion email:", error);
    }
  }
  
  /**
   * Sends auto-approval email notification
   */
  private async sendAutoApprovalEmail(leave: Leave): Promise<void> {
    try {
      await this.emailService.sendAutoApprovalEmail(
        leave.userEmail,
        leave.userName,
        leave.type,
        new Date(leave.startDate),
        new Date(leave.endDate)
      );
    } catch (error) {
      console.error("Error sending auto-approval email:", error);
    }
  }
}

