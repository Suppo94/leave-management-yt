# 🚀 Production Deployment Checklist

Follow these steps to deploy your Leave Management System to production.

## Pre-Deployment Setup

### 1. Choose Your Deployment Platform

**Recommended Options:**
- ✅ **Vercel** (Easiest for Next.js) - Recommended
- **Railway** (Good for full-stack apps)
- **Render** (Simple deployment)
- **AWS/GCP** (For enterprise)

### 2. Database Setup

**Option A: Managed PostgreSQL (Recommended)**
- Vercel Postgres
- Railway PostgreSQL
- Supabase
- Neon
- AWS RDS

**Option B: Self-Hosted**
- Your own PostgreSQL server

### 3. Email Service Setup

**Resend (Recommended)**
1. Sign up at https://resend.com
2. Verify your domain
3. Get your API key
4. Add to environment variables

**Alternative:** SendGrid, AWS SES

---

## Step-by-Step Deployment

### STEP 1: Prepare Your Code

```bash
# Make sure you're in the project directory
cd "E:\Code\Leave System\leave-management-yt"

# Ensure all changes are committed
git status

# Create .gitignore if needed (already created)
```

### STEP 2: Set Up Database

#### If using Vercel Postgres:
1. Go to Vercel Dashboard
2. Create a new Postgres database
3. Copy the connection string

#### If using Railway:
1. Create new project
2. Add PostgreSQL service
3. Copy connection string

#### If using Supabase/Neon:
1. Create new project
2. Get connection string from settings
3. Copy connection string

### STEP 3: Create Environment Variables File

Create a `.env.production` file (or set in your platform):

```env
# Database
DATABASE_URL="postgresql://user:password@host:5432/database?sslmode=require"

# NextAuth
NEXTAUTH_SECRET="generate-strong-random-secret-here"
NEXTAUTH_URL="https://your-domain.vercel.app"

# Email (Resend)
RESEND_API_KEY="re_your_api_key_here"
EMAIL_FROM="noreply@yourdomain.com"
EMAIL_FROM_NAME="Leave Management System"
HR_EMAIL="hr@yourdomain.com"
COUNTRY_MANAGER_EMAIL="manager@yourdomain.com"

# Background Jobs
CRON_SECRET="generate-strong-random-secret-here"

# Optional: Holidays API
HOLIDAYS_API_KEY="your-key-if-needed"
```

**Generate Secrets:**
```bash
# Generate NEXTAUTH_SECRET
openssl rand -base64 32

# Generate CRON_SECRET
openssl rand -base64 32
```

### STEP 4: Deploy to Vercel (Recommended)

#### Option A: Using Vercel CLI

```bash
# Install Vercel CLI globally
npm i -g vercel

# Login to Vercel
vercel login

# Deploy (follow prompts)
vercel

# Deploy to production
vercel --prod
```

#### Option B: Using GitHub Integration

1. Push your code to GitHub
2. Go to https://vercel.com
3. Click "New Project"
4. Import your GitHub repository
5. Configure:
   - Framework Preset: Next.js
   - Root Directory: `./`
   - Build Command: `prisma generate && next build`
   - Output Directory: `.next`
6. Add all environment variables
7. Deploy!

### STEP 5: Run Database Migrations

After deployment, run migrations:

```bash
# Using Vercel CLI
vercel env pull .env.production
npx prisma migrate deploy

# Or connect to your database directly
npx prisma migrate deploy --schema=./prisma/schema.prisma
```

**Or use Vercel's Postgres:**
```bash
# Connect to Vercel Postgres
vercel postgres connect

# Run migrations
npx prisma migrate deploy
```

### STEP 6: Set Up Cron Job (Auto-Approval)

If using Vercel, the `vercel.json` file already configures the cron job.

For other platforms:
- **Railway:** Use Cron Jobs feature
- **Render:** Use Cron Jobs
- **Self-hosted:** Set up system cron:
  ```bash
  0 * * * * curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-domain.com/api/cron/auto-approve
  ```

### STEP 7: Initial Data Setup

After deployment, you need to:

1. **Create Admin User**
   - Use your authentication system
   - Set role to ADMIN or SUPER_ADMIN

2. **Import Holidays**
   - Log in as admin
   - Go to Dashboard > Holidays
   - Click "Import Holidays"
   - Select current year

3. **Set Ramadan Period**
   - Use API or create admin interface:
   ```bash
   curl -X POST https://your-domain.com/api/ramadan \
     -H "Content-Type: application/json" \
     -d '{
       "year": 2025,
       "startDate": "2025-02-28",
       "endDate": "2025-03-30"
     }'
   ```

4. **Set Up Employees**
   - Import employee data
   - Set starting dates
   - Configure weekend preferences
   - Enable PPTO for eligible employees

### STEP 8: Test Deployment

Test these critical flows:

- [ ] User can log in
- [ ] User can create leave request
- [ ] Validation works correctly
- [ ] Supervisor can approve/reject
- [ ] Balance updates correctly
- [ ] Email notifications are sent
- [ ] Holidays are excluded from working days
- [ ] Auto-approval works (or test manually)

### STEP 9: Set Up Custom Domain (Optional)

1. In Vercel Dashboard, go to Project Settings > Domains
2. Add your custom domain
3. Update DNS records as instructed
4. Update `NEXTAUTH_URL` environment variable

---

## Alternative: Deploy to Railway

### Railway Deployment Steps:

1. **Install Railway CLI:**
   ```bash
   npm i -g @railway/cli
   ```

2. **Login:**
   ```bash
   railway login
   ```

3. **Create Project:**
   ```bash
   railway init
   ```

4. **Add PostgreSQL:**
   ```bash
   railway add postgresql
   ```

5. **Set Environment Variables:**
   ```bash
   railway variables set NEXTAUTH_SECRET="your-secret"
   railway variables set NEXTAUTH_URL="https://your-app.railway.app"
   # ... add all other variables
   ```

6. **Deploy:**
   ```bash
   railway up
   ```

7. **Run Migrations:**
   ```bash
   railway run npx prisma migrate deploy
   ```

---

## Post-Deployment Tasks

### 1. Monitor Application

- Set up error tracking (Sentry recommended)
- Monitor logs
- Set up uptime monitoring

### 2. Backup Strategy

- Set up automated database backups
- Test restore process

### 3. Security

- [ ] All environment variables are set
- [ ] Secrets are strong and random
- [ ] HTTPS is enabled
- [ ] File upload limits are enforced
- [ ] Rate limiting is configured (if needed)

### 4. Performance

- Enable caching where appropriate
- Monitor database performance
- Optimize queries if needed

---

## Troubleshooting

### Build Fails
- Check environment variables are set
- Verify Prisma schema is correct
- Check build logs for errors

### Database Connection Issues
- Verify DATABASE_URL is correct
- Check database is accessible
- Verify SSL mode if required

### Email Not Sending
- Check Resend API key
- Verify domain is verified in Resend
- Check email logs

### Cron Job Not Running
- Verify CRON_SECRET matches
- Check cron job is configured
- Verify endpoint is accessible

---

## Quick Deploy Commands

### Vercel (Fastest)
```bash
npm i -g vercel
vercel login
vercel --prod
```

### Railway
```bash
npm i -g @railway/cli
railway login
railway init
railway up
```

---

## Support

If you encounter issues:
1. Check deployment logs
2. Verify all environment variables
3. Test database connection
4. Check email service configuration

**Ready to deploy? Start with Step 1!** 🚀

