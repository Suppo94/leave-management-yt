/**
 * PPTO Management API
 * Allows HR/Admin to add PPTO days to employee balances
 */

import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { BalanceService } from "@/src/domain/services/BalanceService";

export async function POST(req: NextRequest) {
  const loggedInUser = await getCurrentUser();
  
  if (!loggedInUser || !loggedInUser.role || !["ADMIN", "HR_MANAGER", "SUPER_ADMIN"].includes(loggedInUser.role)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const { email, days, year, reason } = body;

    if (!email || !days || !year) {
      return NextResponse.json(
        { error: "Email, days, and year are required" },
        { status: 400 }
      );
    }

    // Check if user exists and has PPTO enabled
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    if (!user.pptoEnabled) {
      return NextResponse.json(
        { error: "PPTO is not enabled for this user" },
        { status: 400 }
      );
    }

    // Get or create balance
    let balance = await prisma.balances.findFirst({
      where: {
        email,
        year
      }
    });

    if (!balance) {
      // Create balance if it doesn't exist
      balance = await prisma.balances.create({
        data: {
          email,
          year,
          name: user.name || email,
          annualCredit: 0,
          annualUsed: 0,
          annualAvailable: 0,
        }
      });
    }

    // Check current PPTO
    const currentPPTO = balance.pptoAdded || 0;
    if (currentPPTO + days > 5) {
      return NextResponse.json(
        { error: `PPTO limit exceeded. Current: ${currentPPTO}/5 days. Cannot add ${days} more days.` },
        { status: 400 }
      );
    }

    // Add PPTO
    const balanceService = new BalanceService();
    await balanceService.applyPPTOImpact(balance, days);

    // Log to balance history
    await prisma.balanceHistory.create({
      data: {
        email,
        year,
        field: "pptoAdded",
        oldValue: currentPPTO,
        newValue: currentPPTO + days,
        changedBy: loggedInUser.email || "system",
        reason: reason || "PPTO added by admin"
      }
    });

    return NextResponse.json({
      message: "PPTO added successfully",
      newPPTO: currentPPTO + days
    });
  } catch (error: any) {
    console.error("Error adding PPTO:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

