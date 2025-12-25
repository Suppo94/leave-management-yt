/**
 * Holiday Management API
 * Handles CRUD operations for holidays
 */

import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { parseISO } from "date-fns";

export async function GET(req: NextRequest) {
  const loggedInUser = await getCurrentUser();
  if (!loggedInUser) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const country = searchParams.get("country") || "Egypt";
    const year = searchParams.get("year");

    const where: any = { country };
    if (year) {
      const startOfYear = new Date(`${year}-01-01`);
      const endOfYear = new Date(`${year}-12-31`);
      where.date = {
        gte: startOfYear,
        lte: endOfYear
      };
    }

    const holidays = await prisma.holiday.findMany({
      where,
      orderBy: { date: "asc" }
    });

    return NextResponse.json(holidays);
  } catch (error: any) {
    console.error("Error fetching holidays:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const loggedInUser = await getCurrentUser();
  
  // Only admins and HR can manage holidays
  if (!loggedInUser || !loggedInUser.role || !["ADMIN", "HR_MANAGER", "SUPER_ADMIN"].includes(loggedInUser.role)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const { date, name, country = "Egypt", isRecurring = false } = body;

    if (!date || !name) {
      return NextResponse.json(
        { error: "Date and name are required" },
        { status: 400 }
      );
    }

    const holiday = await prisma.holiday.create({
      data: {
        date: parseISO(date),
        name,
        country,
        isRecurring
      }
    });

    return NextResponse.json(holiday, { status: 201 });
  } catch (error: any) {
    console.error("Error creating holiday:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

