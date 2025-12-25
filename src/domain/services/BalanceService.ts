/**
 * Balance Service
 * Replaces: Complex balance calculation formulas in Google Sheets
 * 
 * Handles:
 * - Sick leave tiered calculation (12 fully paid, then PTO, then 7 at 50%, then unpaid)
 * - Balance deduction priority
 * - PPTO additions
 * - Casual leave tracking
 * - Salary deductions for negative balance
 * - All leave type balance impacts
 */

import { User, Balances, Leave, LeaveStatus } from "@prisma/client";
import prisma from "@/lib/prisma";

export interface SickLeaveImpact {
  daysFromSickBalance: number;      // Tier 1: First 12 days (100% pay)
  daysFromPTOBalance: number;        // Tier 2: Days 13-19 from PTO (100% pay)
  daysFromAdditionalSick: number;    // Tier 3: Additional 7 days (50% pay)
  unpaidDays: number;                // Tier 4: Beyond all balances (unpaid)
  paymentRate: number;               // 1.0 (100%) or 0.5 (50%)
  totalDeduction: number;
}

export interface BalanceCalculation {
  originalBalance: number;
  deductions: number;
  pptoAdded: number;
  remaining: number;
  futureRequests: number;
  ongoingRequests: number;
  pastRequests: number;
}

export class BalanceService {
  /**
   * Calculates sick leave balance impact with tiered system
   * Replaces: Complex tiered calculation in Approved Requests sheet
   * 
   * Rules:
   * - Tier 1: First 12 days from sick leave balance (100% pay)
   * - Tier 2: Days 13-19 from PTO balance if available (100% pay)
   * - Tier 3: Additional 7 days at 50% pay (if no PTO balance)
   * - Tier 4: Beyond all balances (unpaid)
   */
  async calculateSickLeaveImpact(
    requestedDays: number,
    user: User,
    year: string
  ): Promise<SickLeaveImpact> {
    if (!user.email) {
      throw new Error(`User email is required`);
    }
    
    const balance = await prisma.balances.findFirst({
      where: {
        email: user.email,
        year
      }
    });
    
    if (!balance) {
      throw new Error(`Balance not found for user ${user.email} in year ${year}`);
    }
    
    const sickUsed = balance.sickUsed || 0;
    const ptoAvailable = balance.annualAvailable || 0;
    
    let impact: SickLeaveImpact = {
      daysFromSickBalance: 0,
      daysFromPTOBalance: 0,
      daysFromAdditionalSick: 0,
      unpaidDays: 0,
      paymentRate: 1.0,
      totalDeduction: 0
    };
    
    // Tier 1: First 12 days from sick leave balance (100% pay)
    const tier1Available = Math.max(0, 12 - sickUsed);
    const tier1Days = Math.min(requestedDays, tier1Available);
    impact.daysFromSickBalance = tier1Days;
    
    let remaining = requestedDays - tier1Days;
    
    if (remaining > 0) {
      // Tier 2: Days 13-19 from PTO balance if available (100% pay)
      // Maximum 7 days from PTO (days 13-19)
      const tier2MaxDays = 7;
      const tier2Days = Math.min(remaining, tier2MaxDays, ptoAvailable);
      impact.daysFromPTOBalance = tier2Days;
      remaining -= tier2Days;
      
      if (remaining > 0) {
        // Tier 3: Additional 7 days at 50% pay (if no PTO balance or PTO exhausted)
        const tier3MaxDays = 7;
        const tier3Days = Math.min(remaining, tier3MaxDays);
        impact.daysFromAdditionalSick = tier3Days;
        impact.paymentRate = 0.5; // 50% pay
        remaining -= tier3Days;
        
        if (remaining > 0) {
          // Tier 4: Unpaid leave
          impact.unpaidDays = remaining;
        }
      }
    }
    
    impact.totalDeduction = 
      impact.daysFromSickBalance +
      impact.daysFromPTOBalance +
      impact.daysFromAdditionalSick;
    
    return impact;
  }
  
  /**
   * Calculates remaining balance
   * Replaces: Complex formula in Original Balance sheet
   */
  async calculateRemainingBalance(
    email: string,
    year: string
  ): Promise<BalanceCalculation> {
    const balance = await prisma.balances.findFirst({
      where: { email, year }
    });
    
    if (!balance) {
      throw new Error(`Balance not found for ${email} in year ${year}`);
    }
    
    // Get all approved requests
    const approvedLeaves = await prisma.leave.findMany({
      where: {
        userEmail: email,
        year,
        status: LeaveStatus.APPROVED
      }
    });
    
    const now = new Date();
    
    // Categorize requests
    const futureRequests = approvedLeaves.filter((l: Leave) => 
      new Date(l.startDate) > now
    );
    const ongoingRequests = approvedLeaves.filter((l: Leave) => {
      const start = new Date(l.startDate);
      const end = new Date(l.endDate);
      return start <= now && end >= now;
    });
    const pastRequests = approvedLeaves.filter((l: Leave) => 
      new Date(l.endDate) < now
    );
    
    // Special types that don't deduct from annual balance
    const specialTypes = ['PPTO', 'Paternity Leave', 'Maternity Leave', 
                         'Bereavement Leave', 'Sick Leave'];
    
    // Sum up annual deductions (excluding special types)
    const annualDeductions = approvedLeaves
      .filter((l: Leave) => !specialTypes.includes(l.type))
      .reduce((sum: number, l: Leave) => sum + (l.workingDays || l.days || 0), 0);
    
    // Add PPTO (negative deduction - adds to balance)
    const pptoAdded = balance.pptoAdded || 0;
    
    // Calculate remaining
    const originalBalance = balance.originalBalance || balance.annualCredit || 0;
    const remaining = originalBalance - annualDeductions + pptoAdded;
    
    return {
      originalBalance,
      deductions: annualDeductions,
      pptoAdded,
      remaining,
      futureRequests: futureRequests.length,
      ongoingRequests: ongoingRequests.length,
      pastRequests: pastRequests.length
    };
  }
  
  /**
   * Applies leave impact to balance
   * Called when leave is approved
   */
  async applyLeaveImpact(leave: Leave): Promise<void> {
    const balance = await prisma.balances.findFirst({
      where: {
        email: leave.userEmail,
        year: leave.year
      }
    });
    
    if (!balance) {
      throw new Error(`Balance not found for ${leave.userEmail} in year ${leave.year}`);
    }
    
    const days = leave.workingDays || leave.days || 0;
    
    // Store balance before for audit trail
    const balanceBefore = this.getBalanceForType(balance, leave.type);
    
    switch (leave.type) {
      case 'PTO':
      case 'Casual Leave':
        await this.applyAnnualLeaveImpact(balance, days, leave.type === 'Casual Leave');
        break;
      case 'Sick Leave':
        await this.applySickLeaveImpact(balance, days, leave);
        break;
      case 'Maternity Leave':
        await this.applyMaternityLeaveImpact(balance, days, leave);
        break;
      case 'Paternity Leave':
        await this.applyPaternityLeaveImpact(balance, days);
        break;
      case 'Bereavement Leave':
        await this.applyBereavementLeaveImpact(balance, days);
        break;
      case 'PPTO':
        await this.applyPPTOImpact(balance, days);
        break;
      case 'Unpaid':
        await this.applyUnpaidLeaveImpact(balance, days);
        break;
    }
    
    // Update balance after for audit trail
    const balanceAfter = this.getBalanceForType(balance, leave.type);
    
    // Update leave with balance before/after
    await prisma.leave.update({
      where: { id: leave.id },
      data: {
        balanceBefore,
        balanceAfter
      }
    });
  }
  
  /**
   * Reverses leave impact (for deletion or rejection)
   */
  async reverseLeaveImpact(leave: Leave): Promise<void> {
    const balance = await prisma.balances.findFirst({
      where: {
        email: leave.userEmail,
        year: leave.year
      }
    });
    
    if (!balance) {
      throw new Error(`Balance not found for ${leave.userEmail} in year ${leave.year}`);
    }
    
    const days = leave.workingDays || leave.days || 0;
    
    // Reverse the impact (opposite of apply)
    switch (leave.type) {
      case 'PTO':
      case 'Casual Leave':
        await this.reverseAnnualLeaveImpact(balance, days, leave.type === 'Casual Leave');
        break;
      case 'Sick Leave':
        await this.reverseSickLeaveImpact(balance, days, leave);
        break;
      case 'Maternity Leave':
        await this.reverseMaternityLeaveImpact(balance, days);
        break;
      case 'Paternity Leave':
        await this.reversePaternityLeaveImpact(balance, days);
        break;
      case 'Bereavement Leave':
        await this.reverseBereavementLeaveImpact(balance, days);
        break;
      case 'PPTO':
        await this.reversePPTOImpact(balance, days);
        break;
      case 'Unpaid':
        await this.reverseUnpaidLeaveImpact(balance, days);
        break;
    }
  }
  
  // Helper methods for each leave type...
  
  private async applyAnnualLeaveImpact(
    balance: Balances,
    days: number,
    isCasualLeave: boolean
  ): Promise<void> {
    if (isCasualLeave) {
      // Track casual leave separately
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          casualLeaveUsed: (balance.casualLeaveUsed || 0) + days,
          annualUsed: (balance.annualUsed || 0) + days,
          annualAvailable: (balance.annualAvailable || 0) - days
        }
      });
    } else {
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          annualUsed: (balance.annualUsed || 0) + days,
          annualAvailable: (balance.annualAvailable || 0) - days
        }
      });
    }
  }
  
  private async reverseAnnualLeaveImpact(
    balance: Balances,
    days: number,
    isCasualLeave: boolean
  ): Promise<void> {
    if (isCasualLeave) {
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          casualLeaveUsed: Math.max(0, (balance.casualLeaveUsed || 0) - days),
          annualUsed: Math.max(0, (balance.annualUsed || 0) - days),
          annualAvailable: (balance.annualAvailable || 0) + days
        }
      });
    } else {
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          annualUsed: Math.max(0, (balance.annualUsed || 0) - days),
          annualAvailable: (balance.annualAvailable || 0) + days
        }
      });
    }
  }
  
  private async applySickLeaveImpact(
    balance: Balances,
    days: number,
    leave: Leave
  ): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { email: leave.userEmail }
    });
    
    if (!user) {
      throw new Error(`User not found: ${leave.userEmail}`);
    }
    
    const impact = await this.calculateSickLeaveImpact(days, user, leave.year);
    
    // Apply tier 1: Sick balance
    if (impact.daysFromSickBalance > 0) {
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          sickUsed: (balance.sickUsed || 0) + impact.daysFromSickBalance,
          sickAvailable: (balance.sickAvailable || 0) - impact.daysFromSickBalance
        }
      });
    }
    
    // Apply tier 2: PTO balance
    if (impact.daysFromPTOBalance > 0) {
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          annualUsed: (balance.annualUsed || 0) + impact.daysFromPTOBalance,
          annualAvailable: (balance.annualAvailable || 0) - impact.daysFromPTOBalance
        }
      });
    }
    
    // Apply tier 3: Additional sick (50% pay) - track in deductions if negative
    if (impact.daysFromAdditionalSick > 0) {
      // This is handled separately - doesn't deduct from balance but tracked for payroll
      // Update payment rate in leave record
      await prisma.leave.update({
        where: { id: leave.id },
        data: { paymentRate: 0.5 }
      });
    }
    
    // Apply tier 4: Unpaid - track in unpaidUsed
    if (impact.unpaidDays > 0) {
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          unpaidUsed: (balance.unpaidUsed || 0) + impact.unpaidDays
        }
      });
    }
    
    // Handle negative balance - add to deductions field
    const updatedBalance = await prisma.balances.findUnique({
      where: { id: balance.id }
    });
    
    if (updatedBalance && (updatedBalance.annualAvailable || 0) < 0) {
      const negativeAmount = Math.abs(updatedBalance.annualAvailable || 0);
      await prisma.balances.update({
        where: { id: balance.id },
        data: {
          deductions: (balance.deductions || 0) + negativeAmount,
          annualAvailable: 0 // Reset to 0, track negative in deductions
        }
      });
    }
  }
  
  private async reverseSickLeaveImpact(
    balance: Balances,
    days: number,
    leave: Leave
  ): Promise<void> {
    // Reverse the sick leave impact
    // This is complex - need to reverse each tier
    // Simplified for now - full implementation needed
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        sickUsed: Math.max(0, (balance.sickUsed || 0) - days),
        sickAvailable: (balance.sickAvailable || 0) + days
      }
    });
  }
  
  private async applyMaternityLeaveImpact(
    balance: Balances,
    days: number,
    leave: Leave
  ): Promise<void> {
    let daysToDeduct = days;
    
    // Add 15 days for multiple births
    if (leave.isMultipleBirths) {
      daysToDeduct = days + 15;
    }
    
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        maternityUsed: (balance.maternityUsed || 0) + daysToDeduct,
        maternityAvailable: (balance.maternityAvailable || 0) - daysToDeduct
      }
    });
  }
  
  private async reverseMaternityLeaveImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        maternityUsed: Math.max(0, (balance.maternityUsed || 0) - days),
        maternityAvailable: (balance.maternityAvailable || 0) + days
      }
    });
  }
  
  private async applyPaternityLeaveImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        paternityUsed: (balance.paternityUsed || 0) + days,
        paternityAvailable: (balance.paternityAvailable || 0) - days
      }
    });
  }
  
  private async reversePaternityLeaveImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        paternityUsed: Math.max(0, (balance.paternityUsed || 0) - days),
        paternityAvailable: (balance.paternityAvailable || 0) + days
      }
    });
  }
  
  private async applyBereavementLeaveImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    // Bereavement is always 3 days per event
    const bereavementDays = 3;
    
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        bereavementUsed: (balance.bereavementUsed || 0) + bereavementDays,
        bereavementAvailable: (balance.bereavementAvailable || 0) - bereavementDays
      }
    });
  }
  
  private async reverseBereavementLeaveImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    const bereavementDays = 3;
    
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        bereavementUsed: Math.max(0, (balance.bereavementUsed || 0) - bereavementDays),
        bereavementAvailable: (balance.bereavementAvailable || 0) + bereavementDays
      }
    });
  }
  
  async applyPPTOImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    // PPTO adds to balance (negative deduction)
    // Check max limit (5 days)
    const currentPPTO = balance.pptoAdded || 0;
    if (currentPPTO + days > 5) {
      throw new Error(`PPTO limit exceeded. Current: ${currentPPTO}/5 days. Requested: ${days} days.`);
    }
    
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        pptoAdded: currentPPTO + days,
        annualAvailable: (balance.annualAvailable || 0) + days // Add to balance
      }
    });
  }
  
  private async reversePPTOImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        pptoAdded: Math.max(0, (balance.pptoAdded || 0) - days),
        annualAvailable: (balance.annualAvailable || 0) - days // Remove from balance
      }
    });
  }
  
  private async applyUnpaidLeaveImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        unpaidUsed: (balance.unpaidUsed || 0) + days
      }
    });
  }
  
  private async reverseUnpaidLeaveImpact(
    balance: Balances,
    days: number
  ): Promise<void> {
    await prisma.balances.update({
      where: { id: balance.id },
      data: {
        unpaidUsed: Math.max(0, (balance.unpaidUsed || 0) - days)
      }
    });
  }
  
  private getBalanceForType(balance: Balances, type: string): number {
    switch (type) {
      case 'PTO':
      case 'Casual Leave':
        return balance.annualAvailable || 0;
      case 'Sick Leave':
        return balance.sickAvailable || 0;
      case 'Maternity Leave':
        return balance.maternityAvailable || 0;
      case 'Paternity Leave':
        return balance.paternityAvailable || 0;
      case 'Bereavement Leave':
        return balance.bereavementAvailable || 0;
      default:
        return 0;
    }
  }
}

