/**
 * Ramadan Period Management API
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
    const year = searchParams.get("year");

    if (year) {
      const ramadan = await prisma.ramadanPeriod.findUnique({
        where: { year: parseInt(year) }
      });
      return NextResponse.json(ramadan);
    }

    const ramadanPeriods = await prisma.ramadanPeriod.findMany({
      orderBy: { year: "desc" }
    });

    return NextResponse.json(ramadanPeriods);
  } catch (error: any) {
    console.error("Error fetching Ramadan periods:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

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
    const { year, startDate, endDate } = body;

    if (!year || !startDate || !endDate) {
      return NextResponse.json(
        { error: "Year, startDate, and endDate are required" },
        { status: 400 }
      );
    }

    const ramadan = await prisma.ramadanPeriod.upsert({
      where: { year: parseInt(year) },
      update: {
        startDate: parseISO(startDate),
        endDate: parseISO(endDate)
      },
      create: {
        year: parseInt(year),
        startDate: parseISO(startDate),
        endDate: parseISO(endDate)
      }
    });

    return NextResponse.json(ramadan, { status: 201 });
  } catch (error: any) {
    console.error("Error creating/updating Ramadan period:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

