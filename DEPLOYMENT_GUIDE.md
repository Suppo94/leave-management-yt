# Deployment Guide
## Leave Management System

This guide will help you deploy the Leave Management System to production.

## Prerequisites

- Node.js 18+ installed
- PostgreSQL database (local or cloud)
- Resend account (for emails)
- Deployment platform account (Vercel, Railway, etc.)

## Step 1: Environment Setup

1. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

2. Fill in all environment variables:
```env
DATABASE_URL="postgresql://user:password@host:5432/database"
NEXTAUTH_SECRET="generate-a-random-secret-here"
NEXTAUTH_URL="https://your-domain.com"
RESEND_API_KEY="re_your_api_key"
EMAIL_FROM="noreply@yourdomain.com"
HR_EMAIL="hr@yourdomain.com"
COUNTRY_MANAGER_EMAIL="manager@yourdomain.com"
CRON_SECRET="generate-a-random-secret-here"
```

## Step 2: Database Setup

1. Create PostgreSQL database
2. Run migrations:
```bash
npx prisma migrate deploy
```

3. (Optional) If migrating from old system, run data migration:
```bash
psql -d your_database -f prisma/migrations/migrate_data.sql
```

4. Generate Prisma client:
```bash
npx prisma generate
```

## Step 3: Initial Data Setup

### 3.1 Import Holidays

1. Log in as Admin/HR Manager
2. Go to Dashboard > Holidays
3. Click "Import Holidays"
4. Select current year and import

### 3.2 Set Ramadan Periods

1. Go to API endpoint or create admin interface:
```bash
POST /api/ramadan
{
  "year": 2025,
  "startDate": "2025-02-28",
  "endDate": "2025-03-30"
}
```

### 3.3 Create Initial Users

1. Use your authentication system to create first admin user
2. Set up user roles and permissions

### 3.4 Set Up Employee Data

1. Import employee data or create manually
2. Set starting dates (for probation calculation)
3. Enable PPTO for eligible employees
4. Set weekend configurations if different from default

## Step 4: Deploy Application

### Option A: Vercel (Recommended)

1. Install Vercel CLI:
```bash
npm i -g vercel
```

2. Deploy:
```bash
vercel
```

3. Set environment variables in Vercel dashboard

4. Set up Vercel Cron for auto-approval:
Create `vercel.json`:
```json
{
  "crons": [{
    "path": "/api/cron/auto-approve",
    "schedule": "0 * * * *"
  }]
}
```

### Option B: Railway

1. Connect your GitHub repository
2. Add PostgreSQL service
3. Set environment variables
4. Deploy

### Option C: Self-Hosted

1. Build the application:
```bash
npm run build
```

2. Start production server:
```bash
npm start
```

3. Set up reverse proxy (nginx, etc.)
4. Set up SSL certificate
5. Configure cron job for auto-approval:
```bash
0 * * * * curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-domain.com/api/cron/auto-approve
```

## Step 5: File Storage (Optional Upgrade)

Currently using local filesystem. For production, consider:

### Option A: AWS S3

1. Create S3 bucket
2. Install AWS SDK:
```bash
npm install @aws-sdk/client-s3
```

3. Update upload API to use S3

### Option B: Cloudinary

1. Create Cloudinary account
2. Install Cloudinary SDK:
```bash
npm install cloudinary
```

3. Update upload API to use Cloudinary

## Step 6: Email Configuration

1. Sign up for Resend account
2. Verify your domain
3. Get API key
4. Add to environment variables
5. Test email sending

## Step 7: Monitoring & Logging

### Recommended Services:

1. **Error Tracking:** Sentry
   - Install: `npm install @sentry/nextjs`
   - Configure in `sentry.client.config.ts`

2. **Logging:** Logtail, Datadog, or similar
   - Set up structured logging

3. **Uptime Monitoring:** UptimeRobot, Pingdom
   - Monitor API endpoints

## Step 8: Testing

1. **Test Leave Request Flow:**
   - Create leave request
   - Verify validation
   - Test approval/rejection
   - Verify balance updates
   - Check email notifications

2. **Test All Leave Types:**
   - PTO
   - Casual Leave
   - Sick Leave
   - Bereavement Leave
   - Maternity Leave
   - Paternity Leave
   - PPTO

3. **Test Admin Functions:**
   - Holiday management
   - PPTO management
   - Balance editing
   - User management

4. **Test Background Jobs:**
   - Auto-approval (wait 7 days or manually trigger)

## Step 9: Performance Optimization

1. **Enable Caching:**
   - Redis for session storage
   - Cache holiday data
   - Cache user balances

2. **Database Optimization:**
   - Add indexes on frequently queried fields
   - Set up connection pooling

3. **CDN:**
   - Use Vercel Edge Network or CloudFront
   - Serve static assets via CDN

## Step 10: Security Checklist

- [ ] All environment variables set
- [ ] NEXTAUTH_SECRET is strong and random
- [ ] CRON_SECRET is set and protected
- [ ] Database credentials are secure
- [ ] File upload size limits enforced
- [ ] File type validation working
- [ ] HTTPS enabled
- [ ] CORS configured correctly
- [ ] Rate limiting enabled (if needed)
- [ ] SQL injection protection (Prisma handles this)
- [ ] XSS protection (React handles this)

## Troubleshooting

### Database Connection Issues
- Check DATABASE_URL format
- Verify database is accessible
- Check firewall rules

### Email Not Sending
- Verify RESEND_API_KEY is correct
- Check Resend dashboard for errors
- Verify EMAIL_FROM domain is verified

### Auto-Approval Not Working
- Check cron job is configured
- Verify CRON_SECRET matches
- Check application logs

### File Upload Issues
- Check file size limits
- Verify uploads directory exists
- Check file permissions

## Support

For issues or questions, refer to:
- README.md for general information
- Code comments for implementation details
- Phase 1-4 documentation for business rules

---

**Deployment Complete! 🎉**

