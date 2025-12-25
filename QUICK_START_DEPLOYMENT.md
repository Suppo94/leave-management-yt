# ⚡ Quick Start Deployment Guide

Get your Leave Management System deployed in 10 minutes!

## Prerequisites Checklist

- [ ] GitHub account (for code hosting)
- [ ] Vercel account (free tier works)
- [ ] Resend account (for emails - free tier available)
- [ ] PostgreSQL database (Vercel Postgres, Railway, or Supabase)

---

## 🚀 Fastest Deployment Path (Vercel)

### Step 1: Push to GitHub (2 minutes)

```bash
cd "E:\Code\Leave System\leave-management-yt"

# Initialize git if not already done
git init
git add .
git commit -m "Initial commit - Leave Management System"

# Create a new repository on GitHub, then:
git remote add origin https://github.com/yourusername/leave-management.git
git push -u origin main
```

### Step 2: Deploy to Vercel (3 minutes)

1. Go to https://vercel.com
2. Click **"Add New..."** → **"Project"**
3. Import your GitHub repository
4. Configure:
   - **Framework Preset:** Next.js (auto-detected)
   - **Root Directory:** `./` (leave as is)
   - **Build Command:** `prisma generate && next build`
   - **Output Directory:** `.next` (default)
   - **Install Command:** `npm install`

5. Click **"Deploy"** (don't add env vars yet - we'll do that after)

### Step 3: Set Up Database (2 minutes)

**Option A: Vercel Postgres (Easiest)**
1. In Vercel Dashboard, go to **Storage** tab
2. Click **"Create Database"** → **"Postgres"**
3. Select your project
4. Copy the `POSTGRES_URL` connection string

**Option B: Supabase (Free)**
1. Go to https://supabase.com
2. Create new project
3. Go to Settings → Database
4. Copy the connection string (use "Connection string" → "URI")

### Step 4: Configure Environment Variables (2 minutes)

In Vercel Dashboard → Your Project → Settings → Environment Variables:

Add these variables:

```env
# Database (use the connection string from Step 3)
DATABASE_URL=postgresql://...

# NextAuth (generate with: openssl rand -base64 32)
NEXTAUTH_SECRET=paste-generated-secret-here
NEXTAUTH_URL=https://your-app.vercel.app

# Email (get from Resend dashboard)
RESEND_API_KEY=re_your_key_here
EMAIL_FROM=noreply@yourdomain.com
EMAIL_FROM_NAME=Leave Management System
HR_EMAIL=hr@yourdomain.com
COUNTRY_MANAGER_EMAIL=manager@yourdomain.com

# Cron (generate with: openssl rand -base64 32)
CRON_SECRET=paste-generated-secret-here
```

**Generate Secrets (run in terminal):**
```bash
# Windows PowerShell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))

# Or use online tool: https://generate-secret.vercel.app/32
```

### Step 5: Run Database Migrations (1 minute)

After adding DATABASE_URL, redeploy or run:

```bash
# Install Vercel CLI
npm i -g vercel

# Pull environment variables
vercel env pull .env.local

# Run migrations
npx prisma migrate deploy
```

Or use Vercel's built-in terminal:
1. Go to Vercel Dashboard → Your Project → Deployments
2. Click on latest deployment → "View Function Logs"
3. Or use Vercel's CLI in your terminal

### Step 6: Initial Setup (2 minutes)

1. **Access your app:** https://your-app.vercel.app
2. **Create admin user** (via your auth system)
3. **Log in as admin**
4. **Import holidays:**
   - Go to Dashboard → Holidays
   - Click "Import Holidays"
   - Select current year
5. **Set Ramadan period** (if needed):
   - Use API or create via admin interface

---

## ✅ Verification Checklist

After deployment, verify:

- [ ] App loads at your Vercel URL
- [ ] Can log in
- [ ] Can create leave request
- [ ] Validation works
- [ ] Can approve/reject requests
- [ ] Emails are sent (check Resend dashboard)
- [ ] Holidays are imported
- [ ] Database migrations ran successfully

---

## 🎯 Alternative: Railway Deployment

If you prefer Railway:

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Initialize project
railway init

# Add PostgreSQL
railway add postgresql

# Set environment variables
railway variables set NEXTAUTH_SECRET="your-secret"
railway variables set NEXTAUTH_URL="https://your-app.railway.app"
# ... add all other variables

# Deploy
railway up

# Run migrations
railway run npx prisma migrate deploy
```

---

## 🆘 Troubleshooting

### Build Fails
- Check all environment variables are set
- Verify DATABASE_URL format is correct
- Check Vercel build logs

### Can't Connect to Database
- Verify DATABASE_URL includes `?sslmode=require` if needed
- Check database is accessible
- Verify credentials

### Emails Not Sending
- Check Resend API key is correct
- Verify domain is verified in Resend
- Check Resend dashboard for errors

### 404 on Routes
- Ensure you're using Next.js App Router (we are)
- Check middleware.ts is configured correctly
- Verify routes exist

---

## 📞 Need Help?

1. Check deployment logs in Vercel Dashboard
2. Review environment variables
3. Test database connection
4. Check email service status

**You're all set! 🎉**

Your Leave Management System should now be live at: `https://your-app.vercel.app`

