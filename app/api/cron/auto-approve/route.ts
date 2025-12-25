/**
 * Auto-Approval Cron Job Endpoint
 * Can be called by external cron service (e.g., Vercel Cron, GitHub Actions)
 */

import { NextRequest, NextResponse } from "next/server";
import { AutoApprovalJob } from "@/src/infrastructure/jobs/AutoApprovalJob";

export async function GET(req: NextRequest) {
  // Optional: Add authentication header check
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const job = new AutoApprovalJob();
    const result = await job.execute();

    return NextResponse.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error("Auto-approval cron error:", error);
    return NextResponse.json(
      { 
        success: false,
        error: error.message 
      },
      { status: 500 }
    );
  }
}

