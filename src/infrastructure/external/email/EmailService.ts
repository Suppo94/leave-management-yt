/**
 * Email Service
 * Handles all email notifications for the leave management system
 * Replaces: Email triggers in Retool
 */

export interface EmailOptions {
  to: string;
  cc?: string[];
  subject: string;
  html: string;
  text?: string;
}

export class EmailService {
  private apiKey: string;
  private fromEmail: string;
  private fromName: string;

  constructor() {
    // TODO: Move to environment variables
    this.apiKey = process.env.RESEND_API_KEY || "";
    this.fromEmail = process.env.EMAIL_FROM || "noreply@tempo.fit";
    this.fromName = process.env.EMAIL_FROM_NAME || "Leave Management System";
  }

  /**
   * Sends an email using Resend API
   */
  async sendEmail(options: EmailOptions): Promise<void> {
    if (!this.apiKey) {
      console.warn("Email API key not configured. Email not sent:", options);
      return;
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          from: `${this.fromName} <${this.fromEmail}>`,
          to: options.to,
          cc: options.cc,
          subject: options.subject,
          html: options.html,
          text: options.text || this.htmlToText(options.html),
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Email API error: ${error}`);
      }
    } catch (error) {
      console.error("Error sending email:", error);
      throw error;
    }
  }

  /**
   * Sends leave request notification to supervisor
   */
  async sendLeaveRequestEmail(
    employeeName: string,
    employeeEmail: string,
    supervisorEmail: string,
    leaveType: string,
    startDate: Date,
    endDate: Date,
    days: number,
    notes?: string
  ): Promise<void> {
    const subject = `Leave Request from ${employeeName}`;
    const html = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <h2>New Leave Request</h2>
          <p>You have received a new leave request that requires your approval.</p>
          
          <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Employee:</strong> ${employeeName} (${employeeEmail})</p>
            <p><strong>Leave Type:</strong> ${leaveType}</p>
            <p><strong>Start Date:</strong> ${startDate.toLocaleDateString()}</p>
            <p><strong>End Date:</strong> ${endDate.toLocaleDateString()}</p>
            <p><strong>Duration:</strong> ${days} day(s)</p>
            ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ""}
          </div>
          
          <p>Please review and approve or reject this request in the Leave Management System.</p>
          
          <p>This request will be automatically approved after 7 days if no action is taken.</p>
          
          <p>Best regards,<br>Leave Management System</p>
        </body>
      </html>
    `;

    await this.sendEmail({
      to: supervisorEmail,
      cc: [process.env.HR_EMAIL || "", process.env.COUNTRY_MANAGER_EMAIL || ""].filter(Boolean),
      subject,
      html,
    });
  }

  /**
   * Sends approval notification to employee
   */
  async sendApprovalEmail(
    employeeEmail: string,
    employeeName: string,
    leaveType: string,
    startDate: Date,
    endDate: Date,
    approverName: string,
    notes?: string
  ): Promise<void> {
    const subject = `Your Leave Request Has Been Approved`;
    const html = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <h2>Leave Request Approved</h2>
          <p>Dear ${employeeName},</p>
          
          <p>Your leave request has been approved by ${approverName}.</p>
          
          <div style="background-color: #d4edda; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #28a745;">
            <p><strong>Leave Type:</strong> ${leaveType}</p>
            <p><strong>Start Date:</strong> ${startDate.toLocaleDateString()}</p>
            <p><strong>End Date:</strong> ${endDate.toLocaleDateString()}</p>
            ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ""}
          </div>
          
          <p>Please remember to:</p>
          <ul>
            <li>Block the time off on your calendar</li>
            <li>Add the dates to your team's shared calendar</li>
            <li>Ensure your work is covered during your absence</li>
          </ul>
          
          <p>Best regards,<br>Leave Management System</p>
        </body>
      </html>
    `;

    await this.sendEmail({
      to: employeeEmail,
      cc: [process.env.HR_EMAIL || ""].filter(Boolean),
      subject,
      html,
    });
  }

  /**
   * Sends rejection notification to employee
   */
  async sendRejectionEmail(
    employeeEmail: string,
    employeeName: string,
    leaveType: string,
    startDate: Date,
    endDate: Date,
    approverName: string,
    notes?: string
  ): Promise<void> {
    const subject = `Your Leave Request Has Been Rejected`;
    const html = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <h2>Leave Request Rejected</h2>
          <p>Dear ${employeeName},</p>
          
          <p>Your leave request has been rejected by ${approverName}.</p>
          
          <div style="background-color: #f8d7da; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #dc3545;">
            <p><strong>Leave Type:</strong> ${leaveType}</p>
            <p><strong>Start Date:</strong> ${startDate.toLocaleDateString()}</p>
            <p><strong>End Date:</strong> ${endDate.toLocaleDateString()}</p>
            ${notes ? `<p><strong>Reason:</strong> ${notes}</p>` : ""}
          </div>
          
          <p>If you have any questions, please contact your supervisor or HR.</p>
          
          <p>Best regards,<br>Leave Management System</p>
        </body>
      </html>
    `;

    await this.sendEmail({
      to: employeeEmail,
      cc: [process.env.HR_EMAIL || ""].filter(Boolean),
      subject,
      html,
    });
  }

  /**
   * Sends auto-approval notification
   */
  async sendAutoApprovalEmail(
    employeeEmail: string,
    employeeName: string,
    leaveType: string,
    startDate: Date,
    endDate: Date
  ): Promise<void> {
    const subject = `Your Leave Request Has Been Auto-Approved`;
    const html = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <h2>Leave Request Auto-Approved</h2>
          <p>Dear ${employeeName},</p>
          
          <p>Your leave request has been automatically approved after 7 days without a response from your supervisor.</p>
          
          <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
            <p><strong>Leave Type:</strong> ${leaveType}</p>
            <p><strong>Start Date:</strong> ${startDate.toLocaleDateString()}</p>
            <p><strong>End Date:</strong> ${endDate.toLocaleDateString()}</p>
          </div>
          
          <p>Please remember to block the time off on your calendar.</p>
          
          <p>Best regards,<br>Leave Management System</p>
        </body>
      </html>
    `;

    await this.sendEmail({
      to: employeeEmail,
      cc: [process.env.HR_EMAIL || "", process.env.COUNTRY_MANAGER_EMAIL || ""].filter(Boolean),
      subject,
      html,
    });
  }

  /**
   * Sends deletion notification
   */
  async sendDeletionEmail(
    employeeEmail: string,
    employeeName: string,
    leaveType: string,
    startDate: Date,
    endDate: Date,
    deletedBy: string
  ): Promise<void> {
    const subject = `Your Leave Request Has Been Deleted`;
    const html = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <h2>Leave Request Deleted</h2>
          <p>Dear ${employeeName},</p>
          
          <p>Your leave request has been deleted by ${deletedBy}.</p>
          
          <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Leave Type:</strong> ${leaveType}</p>
            <p><strong>Start Date:</strong> ${startDate.toLocaleDateString()}</p>
            <p><strong>End Date:</strong> ${endDate.toLocaleDateString()}</p>
          </div>
          
          <p>If this was done in error, please contact HR.</p>
          
          <p>Best regards,<br>Leave Management System</p>
        </body>
      </html>
    `;

    await this.sendEmail({
      to: employeeEmail,
      cc: [process.env.HR_EMAIL || ""].filter(Boolean),
      subject,
      html,
    });
  }

  /**
   * Converts HTML to plain text (simple implementation)
   */
  private htmlToText(html: string): string {
    return html
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();
  }
}

