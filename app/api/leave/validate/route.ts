/**
 * Leave Validation API Route
 * Provides real-time validation for leave requests
 */

import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { parseISO } from "date-fns";
import prisma from "@/lib/prisma";
import { ValidationService } from "@/src/domain/services/ValidationService";

type ValidationRequest = {
  type: string;
  startDate: string;
  endDate: string;
  isPartialDay?: boolean;
  partialStartTime?: string;
  partialEndTime?: string;
  user: {
    email: string;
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
    const body: ValidationRequest = await req.json();
    const { startDate, endDate, type, isPartialDay, partialStartTime, partialEndTime, user } = body;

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

    // Initialize validation service
    const validationService = new ValidationService();

    // Prepare request object for validation
    const leaveRequest = {
      type,
      startDate: startDateObj,
      endDate: endDateObj,
      isPartialDay: isPartialDay || false,
      partialStartTime,
      partialEndTime,
    };

    // Validate request
    const validation = await validationService.validateLeaveRequest(
      leaveRequest,
      dbUser,
      existingLeaves
    );

    return NextResponse.json({
      isValid: validation.isValid,
      errors: validation.errors,
      warnings: validation.warnings,
      overlappingLeaves: validation.overlappingLeaves
    }, { status: 200 });
  } catch (error: any) {
    console.error("Validation error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

