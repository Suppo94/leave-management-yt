/**
 * Leave Approval/Rejection API Route
 * Replaces: Approval logic in Retool supervisor app
 * 
 * Handles:
 * - Leave request approval/rejection
 * - Self-approval prevention
 * - HR approval requirements
 * - Balance updates
 * - Email notifications
 */

import { getCurrentUser } from "@/lib/session";
import { LeaveStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ApprovalService } from "@/src/domain/services/ApprovalService";

type EditBody = {
  notes: string;
  status: LeaveStatus;
  id: string;
}

export async function PATCH(req: NextRequest) {
  const loggedInUser = await getCurrentUser();
  
  if (!loggedInUser) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  
  // Check permissions (ADMIN, MODERATOR, SUPERVISOR, HR_MANAGER can approve)
  const allowedRoles = ['ADMIN', 'MODERATOR', 'SUPERVISOR', 'HR_MANAGER', 'SUPER_ADMIN'];
  if (!loggedInUser.role || !allowedRoles.includes(loggedInUser.role)) {
    return NextResponse.json(
      { error: "You are not permitted to perform this action" },
      { status: 403 }
    );
  }

  try {
    const body: EditBody = await req.json();
    const { notes, status, id } = body;

    // Get approver user with all fields
    const approver = await prisma.user.findUnique({
      where: { email: loggedInUser.email || '' }
    });
    
    if (!approver) {
      return NextResponse.json(
        { error: "Approver not found" },
        { status: 404 }
      );
    }
    
    const approvalService = new ApprovalService();
    
    if (status === LeaveStatus.APPROVED) {
      await approvalService.approveLeaveRequest(id, approver, notes);
    } else if (status === LeaveStatus.REJECTED) {
      await approvalService.rejectLeaveRequest(id, approver, notes);
    } else {
      // For other statuses (PENDING, INMODERATION), just update
      await prisma.leave.update({
        where: { id },
        data: { 
          moderatorNote: notes, 
          status, 
          moderator: approver.name || approver.email,
          updatedAt: new Date()
        },
      });
    }

    return NextResponse.json({ message: "Success" }, { status: 200 });
  } catch (error: any) {
    console.error("Error updating leave request:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE endpoint for leave requests
 * Replaces: Request deletion in Retool
 */
export async function DELETE(req: NextRequest) {
  const loggedInUser = await getCurrentUser();
  
  if (!loggedInUser) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  
  try {
    const url = new URL(req.url);
    const leaveId = url.pathname.split('/').pop();
    
    if (!leaveId) {
      return NextResponse.json(
        { error: "Leave ID is required" },
        { status: 400 }
      );
    }
    
    // Get deleter user
    const deleter = await prisma.user.findUnique({
      where: { email: loggedInUser.email || '' }
    });
    
    if (!deleter) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }
    
    // Check if user can delete (own request or admin)
    const leave = await prisma.leave.findUnique({
      where: { id: leaveId }
    });
    
    if (!leave) {
      return NextResponse.json(
        { error: "Leave request not found" },
        { status: 404 }
      );
    }
    
    const canDelete = leave.userEmail === deleter.email || 
                     ['ADMIN', 'SUPER_ADMIN', 'HR_MANAGER'].includes(deleter.role);
    
    if (!canDelete) {
      return NextResponse.json(
        { error: "You are not permitted to delete this request" },
        { status: 403 }
      );
    }
    
    const approvalService = new ApprovalService();
    await approvalService.deleteLeaveRequest(leaveId, deleter);

    return NextResponse.json({ message: "Leave request deleted successfully" }, { status: 200 });
  } catch (error: any) {
    console.error("Error deleting leave request:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
