# Leave Management System

A comprehensive leave management system built with Next.js, Prisma, and PostgreSQL, replacing the existing Retool + Google Sheets system.

## Features

### Core Functionality
- ✅ **7 Leave Types**: PTO, Casual Leave, Sick Leave, Bereavement Leave, Maternity Leave, Paternity Leave, PPTO
- ✅ **Working Days Calculation**: Excludes weekends and holidays, supports partial days and Ramadan adjustments
- ✅ **Complex Balance Logic**: Sick leave tiers, payment rates, balance deductions
- ✅ **Comprehensive Validation**: Probation checks, overlapping detection, balance validation, eligibility checks
- ✅ **Approval Workflow**: Supervisor approval, HR approval, auto-approval after 7 days
- ✅ **Email Notifications**: Request, approval, rejection, deletion, auto-approval emails
- ✅ **Holiday Management**: API integration and manual management
- ✅ **PPTO Management**: HR interface to add PPTO days
- ✅ **Document Management**: File upload for medical reports, birth certificates
- ✅ **Audit Trail**: Balance history tracking

## Technology Stack

- **Frontend**: Next.js 14 (App Router), React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js
- **UI Components**: shadcn/ui
- **Email**: Resend API
- **File Storage**: Local filesystem (can be upgraded to S3/Cloudinary)

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database
- npm or yarn

### Installation

1. Clone the repository
2. Install dependencies:
```bash
npm install
```

3. Set up environment variables (create `.env` file):
```env
DATABASE_URL="postgresql://user:password@localhost:5432/leave_management"
NEXTAUTH_SECRET="your-secret-key"
NEXTAUTH_URL="http://localhost:3000"
RESEND_API_KEY="your-resend-api-key"
EMAIL_FROM="noreply@tempo.fit"
HR_EMAIL="hr@tempo.fit"
COUNTRY_MANAGER_EMAIL="country-manager@tempo.fit"
CRON_SECRET="your-cron-secret"
```

4. Run database migrations:
```bash
npx prisma migrate dev
```

5. Run data migration (if migrating from old system):
```bash
# Apply the SQL migration script
psql -d leave_management -f prisma/migrations/migrate_data.sql
```

6. Generate Prisma client:
```bash
npx prisma generate
```

7. Run the development server:
```bash
npm run dev
```

## Project Structure

```
leave-management-yt/
├── app/                          # Next.js App Router
│   ├── (portal)/                # Employee portal
│   ├── (dashboard)/             # Admin dashboard
│   └── api/                     # API routes
├── src/
│   ├── domain/                  # Domain layer (business logic)
│   │   └── services/            # Domain services
│   └── infrastructure/          # Infrastructure layer
│       ├── external/            # External services (email, etc.)
│       └── jobs/                # Background jobs
├── components/                  # React components
├── lib/                         # Shared libraries
└── prisma/                      # Prisma schema and migrations
```

## Key Services

### LeaveCalculationService
- Calculates working days excluding weekends and holidays
- Handles partial day calculations
- Adjusts for Ramadan period
- Calculates return dates

### ValidationService
- Validates probation periods
- Detects overlapping requests
- Validates casual leave limits
- Checks balance availability
- Validates document requirements
- Checks eligibility

### BalanceService
- Calculates sick leave tiered impact
- Applies balance deductions
- Handles PPTO additions
- Tracks balance history

### ApprovalService
- Handles leave approval/rejection
- Prevents self-approval (except Ossama)
- Requires HR approval for specific types
- Auto-approves after 7 days
- Sends email notifications

## API Endpoints

### Leave Management
- `POST /api/leave` - Create leave request
- `POST /api/leave/validate` - Validate leave request
- `PATCH /api/leave/[leaveId]` - Approve/reject leave
- `DELETE /api/leave/[leaveId]` - Delete leave request

### Holiday Management
- `GET /api/holiday` - Get holidays
- `POST /api/holiday` - Create holiday
- `POST /api/holiday/import` - Import holidays from API
- `DELETE /api/holiday/[holidayId]` - Delete holiday

### Balance Management
- `POST /api/balance` - Create balance
- `PATCH /api/balance/[balanceId]` - Update balance
- `POST /api/balance/ppto` - Add PPTO days

### Background Jobs
- `GET /api/cron/auto-approve` - Auto-approve pending requests

## Background Jobs

### Auto-Approval Job
Runs hourly to auto-approve pending requests older than 7 days.

To set up with Vercel Cron:
```json
{
  "crons": [{
    "path": "/api/cron/auto-approve",
    "schedule": "0 * * * *"
  }]
}
```

## Testing

```bash
# Run tests (when implemented)
npm test

# Run type checking
npm run type-check

# Run linting
npm run lint
```

## Deployment

1. Build the application:
```bash
npm run build
```

2. Deploy to Vercel, Railway, or your preferred platform

3. Set up environment variables in your deployment platform

4. Run database migrations:
```bash
npx prisma migrate deploy
```

## Migration from Old System

1. Export data from Google Sheets
2. Transform data to match new schema
3. Import to PostgreSQL
4. Run data migration script
5. Verify data integrity

## Contributing

1. Follow Clean Architecture principles
2. Write tests for new features
3. Update documentation
4. Follow TypeScript best practices

## License

Proprietary - All rights reserved
