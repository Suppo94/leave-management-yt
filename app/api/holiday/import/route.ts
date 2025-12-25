/**
 * Holiday Import API
 * Imports holidays from external API (e.g., calendarific.com, holidays-api.com)
 */

import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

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
    const { year, country = "EG" } = body; // EG = Egypt

    // Example: Using a free holidays API
    // You can replace this with any holidays API
    const apiKey = process.env.HOLIDAYS_API_KEY;
    const apiUrl = `https://date.nager.at/api/v3/PublicHolidays/${year}/${country}`;

    const response = await fetch(apiUrl);
    if (!response.ok) {
      throw new Error("Failed to fetch holidays from API");
    }

    const holidays = await response.json();
    const imported: any[] = [];
    const errors: any[] = [];

    for (const holiday of holidays) {
      try {
        const existing = await prisma.holiday.findFirst({
          where: {
            date: new Date(holiday.date),
            country: "Egypt"
          }
        });

        if (!existing) {
          const created = await prisma.holiday.create({
            data: {
              date: new Date(holiday.date),
              name: holiday.name,
              country: "Egypt",
              isRecurring: false
            }
          });
          imported.push(created);
        }
      } catch (error: any) {
        errors.push({ holiday: holiday.name, error: error.message });
      }
    }

    return NextResponse.json({
      success: true,
      imported: imported.length,
      errors: errors.length,
      details: {
        imported,
        errors
      }
    });
  } catch (error: any) {
    console.error("Error importing holidays:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

