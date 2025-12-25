/**
 * Leave Request API Route
 * Replaces: Leave creation logic in Retool
 * 
 * Handles:
 * - Leave request creation with validation
 * - Working days calculation
 * - Return date calculation
 * - Balance validation
 * - Email notifications
 */

import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { parseISO } from "date-fns";
import prisma from "@/lib/prisma";
import { ValidationService } from "@/src/domain/services/ValidationService";
import { LeaveCalculationService } from "@/src/domain/services/LeaveCalculationService";

type SubmittedLeave = {
  notes: string;
  leave: string;
  startDate: string;
  endDate: string;
  isPartialDay?: boolean;
  partialStartTime?: string;
  partialEndTime?: string;
  documentUrl?: string;
  bereavementReason?: string;
  isMultipleBirths?: boolean;
  acknowledgmentChecked?: boolean; // For maternity/paternity
  user: {
    email: string;
    image: string;
    name: string;
    role: string;
  };
};

export async function POST(req: NextRequest) {
  const loggedInUser = await getCurrentUser();
  if (!loggedInUser) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body: SubmittedLeave = await req.json();
    const { startDate, endDate, leave, notes, user, isPartialDay, 
            partialStartTime, partialEndTime, documentUrl, 
            bereavementReason, isMultipleBirths, acknowledgmentChecked } = body;

    const startDateObj = parseISO(startDate);
    const endDateObj = parseISO(endDate);
    
    // Get user with all fields
    const dbUser = await prisma.user.findUnique({
      where: { email: user.email }
    });
    
    if (!dbUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }
    
    // Get existing leaves for validation
    const existingLeaves = await prisma.leave.findMany({
      where: {
        userEmail: user.email,
        status: {
          not: 'REJECTED'
        }
      }
    });
    
    // Get holidays for working days calculation
    const holidays = await prisma.holiday.findMany({
      where: {
        country: dbUser.country || 'Egypt'
      }
    });
    
    // Initialize services
    const validationService = new ValidationService();
    const calculationService = new LeaveCalculationService();
    
    // Prepare request object for validation
    const leaveRequest = {
      type: leave,
      startDate: startDateObj,
      endDate: endDateObj,
      isPartialDay: isPartialDay || false,
      partialStartTime,
      partialEndTime,
      documentUrl,
      bereavementReason,
      isMultipleBirths: isMultipleBirths || false
    };
    
    // Validate request
    const validation = await validationService.validateLeaveRequest(
      leaveRequest,
      dbUser,
      existingLeaves
    );
    
    if (!validation.isValid) {
      return NextResponse.json(
        { 
          error: "Validation failed",
          errors: validation.errors,
          warnings: validation.warnings,
          overlappingLeaves: validation.overlappingLeaves
        },
        { status: 400 }
      );
    }
    
    // Calculate working days
    const workingDaysResult = await calculationService.calculateWorkingDays(
      startDateObj,
      endDateObj,
      dbUser,
      holidays,
      isPartialDay || false,
      partialStartTime,
      partialEndTime
    );
    
    // Calculate return date
    const returnDate = await calculationService.calculateReturnDate(
      endDateObj,
      dbUser,
      holidays
    );
    
    // Get supervisor email
    const supervisor = await prisma.user.findFirst({
      where: { email: dbUser.manager || '' }
    });
    
    // Check if HR approval required
    const hrRequiredTypes = ['Sick Leave', 'Maternity Leave', 'Paternity Leave'];
    const requiresHRApproval = hrRequiredTypes.includes(leave);
    
    // Get balance before for audit trail
    const year = new Date().getFullYear().toString();
    const balance = await prisma.balances.findFirst({
      where: {
        email: user.email,
        year
      }
    });
    
    const balanceBefore = balance ? 
      (leave === 'PTO' || leave === 'Casual Leave' ? balance.annualAvailable : 
       leave === 'Sick Leave' ? balance.sickAvailable :
       leave === 'Maternity Leave' ? balance.maternityAvailable :
       leave === 'Paternity Leave' ? balance.paternityAvailable :
       leave === 'Bereavement Leave' ? balance.bereavementAvailable : 0) : 0;
    
    // Create leave request
    const newLeave = await prisma.leave.create({
      data: {
        startDate: startDateObj,
        endDate: endDateObj,
        userEmail: user.email,
        type: leave,
        userNote: notes,
        userName: user.name,
        days: Math.floor((endDateObj.getTime() - startDateObj.getTime()) / (1000 * 60 * 60 * 24)) + 1, // Calendar days
        workingDays: workingDaysResult.workingDays,
        returnDate: returnDate,
        year,
        status: 'PENDING',
        supervisorEmail: supervisor?.email || dbUser.manager,
        hrApproval: requiresHRApproval ? false : undefined,
        documentUrl: documentUrl,
        isPartialDay: isPartialDay || false,
        partialStartTime: partialStartTime,
        partialEndTime: partialEndTime,
        bereavementReason: bereavementReason,
        isMultipleBirths: isMultipleBirths || false,
        balanceBefore: balanceBefore
      },
    });
    
    // Send email to supervisor
    try {
      const { EmailService } = await import("@/src/infrastructure/external/email/EmailService");
      const emailService = new EmailService();
      await emailService.sendLeaveRequestEmail(
        user.name || user.email || "Employee",
        user.email || "",
        supervisor?.email || dbUser.manager || "",
        leave,
        startDateObj,
        endDateObj,
        workingDaysResult.workingDays,
        notes
      );
    } catch (error) {
      console.error("Error sending leave request email:", error);
      // Don't fail the request if email fails
    }
    
    return NextResponse.json({ 
      message: "Leave request submitted successfully",
      leaveId: newLeave.id,
      warnings: validation.warnings
    }, { status: 200 });
  } catch (error: any) {
    console.error("Error creating leave request:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
