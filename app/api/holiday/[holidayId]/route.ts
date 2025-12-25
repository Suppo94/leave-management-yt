/**
 * Holiday Management API - Individual Holiday
 */

import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { parseISO } from "date-fns";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { holidayId: string } }
) {
  const loggedInUser = await getCurrentUser();
  
  if (!loggedInUser || !loggedInUser.role || !["ADMIN", "HR_MANAGER", "SUPER_ADMIN"].includes(loggedInUser.role)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    await prisma.holiday.delete({
      where: { id: params.holidayId }
    });

    return NextResponse.json({ message: "Holiday deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting holiday:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { holidayId: string } }
) {
  const loggedInUser = await getCurrentUser();
  
  if (!loggedInUser || !loggedInUser.role || !["ADMIN", "HR_MANAGER", "SUPER_ADMIN"].includes(loggedInUser.role)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const { date, name, country, isRecurring } = body;

    const updateData: any = {};
    if (date) updateData.date = parseISO(date);
    if (name) updateData.name = name;
    if (country) updateData.country = country;
    if (isRecurring !== undefined) updateData.isRecurring = isRecurring;

    const holiday = await prisma.holiday.update({
      where: { id: params.holidayId },
      data: updateData
    });

    return NextResponse.json(holiday);
  } catch (error: any) {
    console.error("Error updating holiday:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

