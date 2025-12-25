/**
 * Validation Service
 * Replaces: All validation logic in Retool and Google Sheets
 * 
 * Handles:
 * - Probation period validation
 * - Overlapping request detection
 * - Casual leave limits
 * - Date range validation
 * - Balance validation
 * - Document requirements
 * - Eligibility checks
 */

import { User, Leave, LeaveStatus } from "@prisma/client";
import prisma from "@/lib/prisma";

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  overlappingLeaves?: Leave[];
}

export interface LeaveRequest {
  type: string;
  startDate: Date;
  endDate: Date;
  workingDays?: number;
  isPartialDay?: boolean;
  partialStartTime?: string;
  partialEndTime?: string;
  documentUrl?: string;
  bereavementReason?: string;
  isMultipleBirths?: boolean;
}

export class ValidationService {
  /**
   * Main validation method - runs all validations
   */
  async validateLeaveRequest(
    request: LeaveRequest,
    user: User,
    existingLeaves: Leave[]
  ): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let overlappingLeaves: Leave[] = [];
    
    // Run all validations
    await this.validateProbationPeriod(request, user, errors);
    const overlapping = await this.validateOverlapping(request, user, existingLeaves, errors);
    if (overlapping) {
      overlappingLeaves = overlapping;
    }
    await this.validateCasualLeaveLimits(request, user, errors);
    await this.validateDateRange(request, errors);
    await this.validateBalance(request, user, warnings);
    await this.validateDocuments(request, user, errors);
    await this.validateEligibility(request, user, errors);
    
    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      overlappingLeaves: overlappingLeaves.length > 0 ? overlappingLeaves : undefined
    };
  }
  
  /**
   * Validates probation period restriction
   * Replaces: probation.sql query
   * Rule: Cannot request leave within 6 months of hire date (STRICT - no override)
   */
  private async validateProbationPeriod(
    request: LeaveRequest,
    user: User,
    errors: string[]
  ): Promise<void> {
    if (!user.probationEndDate) {
      return; // No probation period set
    }
    
    const probationEnd = new Date(user.probationEndDate);
    const requestStart = new Date(request.startDate);
    
    if (requestStart < probationEnd) {
      errors.push(
        `Cannot request leave within 6 months of hire date. Probation ends: ${probationEnd.toLocaleDateString()}. This restriction cannot be overridden.`
      );
    }
  }
  
  /**
   * Validates overlapping requests
   * Replaces: overlappingRequest.sql query
   * Rule: Prevents submission if overlaps exist, suggests editing dates
   */
  private async validateOverlapping(
    request: LeaveRequest,
    user: User,
    existingLeaves: Leave[],
    errors: string[]
  ): Promise<Leave[] | null> {
    const overlapping = existingLeaves.filter(leave => {
      // Ignore rejected leaves
      if (leave.status === LeaveStatus.REJECTED) {
        return false;
      }
      
      const leaveStart = new Date(leave.startDate);
      const leaveEnd = new Date(leave.endDate);
      const requestStart = new Date(request.startDate);
      const requestEnd = new Date(request.endDate);
      
      // Check if dates overlap
      return (
        (requestStart <= leaveStart && requestEnd >= leaveStart) ||
        (requestStart <= leaveEnd && requestEnd >= leaveEnd) ||
        (requestStart >= leaveStart && requestEnd <= leaveEnd) ||
        (requestStart <= leaveStart && requestEnd >= leaveEnd)
      );
    });
    
    if (overlapping.length > 0) {
      errors.push(
        `Request overlaps with ${overlapping.length} existing request(s). Please edit the dates or cancel existing requests.`
      );
      return overlapping;
    }
    
    return null;
  }
  
  /**
   * Validates casual leave limits
   * Replaces: Casual leave validation in Retool
   * Rules:
   * - Maximum 7 days per year (HARD LIMIT - option disabled if exceeded)
   * - Maximum 2 days per incident
   * - Cannot be requested more than 2 working days in future or past
   */
  private async validateCasualLeaveLimits(
    request: LeaveRequest,
    user: User,
    errors: string[]
  ): Promise<void> {
    if (request.type !== 'Casual Leave') {
      return;
    }
    
    if (!user.email) {
      errors.push('User email is required');
      return;
    }
    
    const currentYear = new Date().getFullYear().toString();
    const balance = await prisma.balances.findFirst({
      where: {
        email: user.email,
        year: currentYear
      }
    });
    
    const used = balance?.casualLeaveUsed || 0;
    const requestedDays = request.workingDays || 
      Math.floor((request.endDate.getTime() - request.startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    
    // Check annual limit (7 days) - HARD LIMIT
    if (used + requestedDays > 7) {
      errors.push(
        `Casual leave annual limit exceeded. Used: ${used}/7 days. Requested: ${requestedDays} days. This option is disabled.`
      );
      return; // Disable option
    }
    
    // Check per-incident limit (2 days)
    if (requestedDays > 2) {
      errors.push(
        `Casual leave cannot exceed 2 days per incident. Requested: ${requestedDays} days.`
      );
    }
    
    // Check time restriction (max 2 working days in future/past)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = new Date(request.startDate);
    startDate.setHours(0, 0, 0, 0);
    
    // Calculate working days difference (simplified - should use working days calculation)
    const daysDiff = Math.floor(
      (startDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    
    if (Math.abs(daysDiff) > 2) {
      errors.push(
        `Casual leave cannot be requested more than 2 working days in the future or past.`
      );
    }
  }
  
  /**
   * Validates date range
   * Rules:
   * - Start date must be <= End date
   * - Casual Leave: Max 2 days duration
   * - Bereavement Leave: Max 3 days duration
   */
  private async validateDateRange(
    request: LeaveRequest,
    errors: string[]
  ): Promise<void> {
    if (request.startDate > request.endDate) {
      errors.push('Start date must be before or equal to end date.');
      return;
    }
    
    const calendarDays = Math.floor(
      (request.endDate.getTime() - request.startDate.getTime()) / (1000 * 60 * 60 * 24)
    ) + 1;
    
    if (request.type === 'Casual Leave' && calendarDays > 2) {
      errors.push('Casual leave cannot exceed 2 days duration.');
    }
    
    if (request.type === 'Bereavement Leave' && calendarDays > 3) {
      errors.push('Bereavement leave cannot exceed 3 days duration.');
    }
  }
  
  /**
   * Validates balance availability
   * Shows warnings for insufficient balance, allows overdraft with salary deduction warning
   */
  private async validateBalance(
    request: LeaveRequest,
    user: User,
    warnings: string[]
  ): Promise<void> {
    // Skip for PPTO and Exchange (they add to balance)
    if (request.type === 'PPTO' || request.type === 'Exchange') {
      return;
    }
    
    if (!user.email) {
      warnings.push('User email is required');
      return;
    }
    
    const currentYear = new Date().getFullYear().toString();
    const balance = await prisma.balances.findFirst({
      where: {
        email: user.email,
        year: currentYear
      }
    });
    
    if (!balance) {
      warnings.push('Balance not found. Please contact HR.');
      return;
    }
    
    const requestedDays = request.workingDays || 
      Math.floor((request.endDate.getTime() - request.startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    
    // Get available balance based on leave type
    let availableBalance = 0;
    
    switch (request.type) {
      case 'PTO':
      case 'Casual Leave':
        availableBalance = balance.annualAvailable || 0;
        break;
      case 'Sick Leave':
        availableBalance = balance.sickAvailable || 0;
        break;
      case 'Maternity Leave':
        availableBalance = balance.maternityAvailable || 0;
        break;
      case 'Paternity Leave':
        availableBalance = balance.paternityAvailable || 0;
        break;
      case 'Bereavement Leave':
        availableBalance = balance.bereavementAvailable || 0;
        break;
    }
    
    if (availableBalance < requestedDays) {
      const shortfall = requestedDays - availableBalance;
      warnings.push(
        `Insufficient balance. Available: ${availableBalance} days, Requested: ${requestedDays} days. ` +
        `Shortfall of ${shortfall} days will result in salary deductions.`
      );
    }
  }
  
  /**
   * Validates document requirements
   * Rules:
   * - Sick Leave: Medical report REQUIRED
   * - Maternity/Paternity: Birth certificate OR acknowledgment checkbox
   * - Constant warning displayed until document provided and marked by HR
   */
  private async validateDocuments(
    request: LeaveRequest,
    user: User,
    errors: string[]
  ): Promise<void> {
    if (request.type === 'Sick Leave') {
      if (!request.documentUrl) {
        errors.push('Medical report is required for sick leave requests.');
      }
    }
    
    if (request.type === 'Maternity Leave') {
      if (!request.documentUrl && !user.maternityDocumentProvided) {
        // Warning is shown in UI, but request can proceed with acknowledgment
        // This is handled in the UI component
      }
    }
    
    if (request.type === 'Paternity Leave') {
      if (!request.documentUrl && !user.paternityDocumentProvided) {
        // Warning is shown in UI, but request can proceed with acknowledgment
        // This is handled in the UI component
      }
    }
  }
  
  /**
   * Validates eligibility requirements
   * Rules:
   * - Maternity Leave: Requires HR enabling and MaternityStart date
   * - Paternity Leave: Requires HR enabling and PaternityStart date
   * - Casual Leave: Disabled if already used ≥7 days
   * - PPTO: Must be enabled by HR manager
   */
  private async validateEligibility(
    request: LeaveRequest,
    user: User,
    errors: string[]
  ): Promise<void> {
    if (request.type === 'Maternity Leave') {
      if (!user.maternityStart) {
        errors.push('Maternity leave is not available. Please contact HR to enable eligibility.');
      }
    }
    
    if (request.type === 'Paternity Leave') {
      if (!user.paternityStart) {
        errors.push('Paternity leave is not available. Please contact HR to enable eligibility.');
      }
      
      // Check 80% attendance requirement (180 days)
      if (user.attendanceRate !== null && user.attendanceRate < 0.8) {
        errors.push('Paternity leave requires 80% attendance in the last 180 days.');
      }
      
      // Check 1 year employment requirement
      if (user.startingDate) {
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
        
        if (user.startingDate > oneYearAgo) {
          errors.push('Paternity leave requires at least 1 year of employment.');
        }
      }
    }
    
    if (request.type === 'Casual Leave') {
      if (!user.email) {
        errors.push('User email is required');
        return;
      }
      
      const currentYear = new Date().getFullYear().toString();
      const balance = await prisma.balances.findFirst({
        where: {
          email: user.email,
          year: currentYear
        }
      });
      
      const used = balance?.casualLeaveUsed || 0;
      if (used >= 7) {
        errors.push('Casual leave annual limit (7 days) has been reached. This option is disabled.');
      }
    }
    
    if (request.type === 'PPTO') {
      if (!user.pptoEnabled) {
        errors.push('PPTO is not enabled for your account. Please contact HR manager.');
      }
    }
  }
}

