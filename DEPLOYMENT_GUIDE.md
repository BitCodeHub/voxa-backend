# Voxa Backend Deployment Guide for Render.com

Complete step-by-step guide to deploy Voxa backend on Render.com.

## Prerequisites

- GitHub account
- Render.com account (free tier available)
- Gemini API key
- Git installed locally

## Step 1: Prepare Backend Code

### 1.1 Create GitHub Repository

```bash
cd backend

# Initialize git if not already done
git init

# Create .gitignore
cat > .gitignore << 'EOF'
node_modules/
.env
*.log
EOF

# Commit everything
git add .
git commit -m "Initial backend for Voxa"

# Create GitHub repo (using GitHub CLI)
gh repo create voxa-backend --public --source=. --remote=origin --push

# Or manually:
# 1. Go to github.com/new
# 2. Name: voxa-backend
# 3. Public repository
# 4. Don't initialize with README
# 5. Copy the remote URL and run:
#    git remote add origin https://github.com/YOUR_USERNAME/voxa-backend.git
#    git branch -M main
#    git push -u origin main
```

### 1.2 Verify Files

Make sure you have these files:

```
backend/
├── server.js
├── package.json
├── render.yaml
├── .gitignore
├── .env.example
├── routes/
│   ├── translation.js
│   ├── tts.js
│   └── command.js
└── README.md
```

## Step 2: Sign Up for Render.com

1. Go to [render.com](https://render.com)
2. Click "Get Started"
3. Sign up with:
   - GitHub (recommended - easiest integration)
   - GitLab
   - Or email

4. Verify your email

## Step 3: Deploy Web Service

### 3.1 Create New Web Service

1. From Render dashboard, click "New +" → "Web Service"

2. Connect GitHub:
   - Click "Connect Account" under GitHub
   - Authorize Render to access your repositories
   - Select "All repositories" or just "voxa-backend"

3. Select Repository:
   - Find `voxa-backend` in the list
   - Click "Connect"

### 3.2 Configure Service

Fill in these settings:

| Setting | Value |
|---------|-------|
| **Name** | `voxa-backend` |
| **Region** | Oregon (or closest to you) |
| **Branch** | `main` |
| **Root Directory** | (leave empty) |
| **Environment** | `Node` |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Plan** | Free |

### 3.3 Advanced Settings

Scroll down to "Advanced" and configure:

**Environment Variables:**

Click "Add Environment Variable" for each:

| Key | Value | Notes |
|-----|-------|-------|
| `GEMINI_API_KEY` | `your_gemini_api_key` | Get from [AI Studio](https://aistudio.google.com/app/apikey) |
| `API_SECRET` | `generate_random_32_char_string` | Or click "Generate" |
| `NODE_ENV` | `production` | |
| `RATE_LIMIT` | `60` | Requests per minute |
| `ALLOWED_ORIGINS` | `*` | Change to your app domain in production |

**To generate a secure API_SECRET:**
```bash
# On Mac/Linux
openssl rand -hex 32

# Or use this
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Health Check:**
- Health Check Path: `/health`

### 3.4 Deploy

1. Click "Create Web Service"
2. Render will start building and deploying
3. Wait 2-5 minutes for first deployment

## Step 4: Verify Deployment

### 4.1 Check Deployment Status

Watch the logs in real-time:
- You'll see npm install output
- Then the server starting
- Look for: `🚀 Voxa backend running on port 10000`

### 4.2 Get Your Backend URL

Once deployed, Render provides a URL:
```
https://voxa-backend.onrender.com
```

Or a custom URL like:
```
https://voxa-backend-xyz123.onrender.com
```

### 4.3 Test Endpoints

**Health Check:**
```bash
curl https://voxa-backend.onrender.com/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2025-10-21T...",
  "uptime": 123.45
}
```

**Translation Test:**
```bash
curl -X POST https://voxa-backend.onrender.com/api/translate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_SECRET" \
  -d '{
    "text": "Hello, how are you?",
    "sourceLanguage": "en",
    "targetLanguage": "ko"
  }'
```

Expected:
```json
{
  "translation": "안녕하세요, 어떻게 지내세요?",
  "cached": false,
  ...
}
```

**TTS Test:**
```bash
curl -X POST https://voxa-backend.onrender.com/api/tts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_SECRET" \
  -d '{
    "text": "Hello",
    "languageCode": "en-US"
  }'
```

## Step 5: Configure iOS App

### 5.1 Update Settings in Xcode

Open your iOS project and update `SettingsView.swift` or add these settings:

1. **Backend URL**: `https://voxa-backend.onrender.com`
2. **API Secret**: The `API_SECRET` from Step 3.3

### 5.2 Test from iOS App

1. Launch Voxa app
2. Go to Settings
3. Enable "Use Backend Server"
4. Enter Backend URL
5. Enter API Secret
6. Save settings
7. Start a translation session

## Step 6: Monitoring & Logs

### 6.1 View Logs

On Render dashboard:
1. Go to your `voxa-backend` service
2. Click "Logs" tab
3. See real-time logs

Or use Render CLI:
```bash
# Install Render CLI
npm install -g render-cli

# Login
render login

# View logs
render logs voxa-backend

# Follow logs (live)
render logs voxa-backend --follow
```

### 6.2 Metrics

In Render dashboard:
- **Events**: Deployment history
- **Metrics**: CPU, Memory, Request count
- **Settings**: Update environment variables

## Step 7: Custom Domain (Optional)

### 7.1 Add Custom Domain

1. In Render dashboard, go to your service
2. Click "Settings" → "Custom Domains"
3. Click "Add Custom Domain"
4. Enter your domain: `api.yourapp.com`

### 7.2 DNS Configuration

Add these DNS records at your domain provider:

**For subdomain (api.yourapp.com):**
```
Type: CNAME
Name: api
Value: voxa-backend.onrender.com
```

**For root domain (yourapp.com):**
```
Type: A
Name: @
Value: [IP from Render]
```

### 7.3 SSL Certificate

Render automatically provisions SSL certificates via Let's Encrypt.
- No configuration needed
- Automatic renewal
- HTTPS enabled immediately

## Step 8: Update to Production Settings

### 8.1 Environment Variables

Update these for production:

```env
# Restrict CORS to your app domain
ALLOWED_ORIGINS=https://yourapp.com,https://www.yourapp.com

# Increase rate limit if needed
RATE_LIMIT=120

# Keep these secure
GEMINI_API_KEY=your_key_here
API_SECRET=your_secret_here
```

### 8.2 iOS App Configuration

Hard-code backend URL in production builds:

```swift
#if DEBUG
let backendURL = "http://localhost:3000"
#else
let backendURL = "https://api.yourapp.com"
#endif
```

## Step 9: Scaling (If Needed)

### Free Tier Limitations

- ⚠️ Sleeps after 15 minutes of inactivity
- ⚠️ 512 MB RAM
- ⚠️ Shared CPU
- ✅ Unlimited bandwidth
- ✅ Free SSL

### Upgrade to Starter ($7/month)

Benefits:
- ✅ No sleep (always on)
- ✅ 512 MB RAM
- ✅ Priority support

To upgrade:
1. Go to service settings
2. Click "Upgrade"
3. Select "Starter"

### Upgrade to Standard ($25/month)

Benefits:
- ✅ 2 GB RAM
- ✅ Horizontal scaling
- ✅ Faster builds
- ✅ Priority support

## Step 10: Continuous Deployment

### Automatic Deployments

By default, Render auto-deploys on git push:

```bash
# Make changes
vim routes/translation.js

# Commit and push
git add .
git commit -m "Improve translation accuracy"
git push origin main

# Render automatically deploys
```

### Manual Deployments

1. Go to Render dashboard
2. Click "Manual Deploy"
3. Select "Deploy latest commit"

### Deployment Branches

To deploy from a different branch:
1. Go to Settings
2. Change "Branch" to `production` or `staging`
3. Click "Save Changes"

## Troubleshooting

### Issue: Build Fails

**Check:**
```bash
# Verify package.json is valid
npm install

# Check Node version
node --version  # Should be 18+

# Verify all dependencies install
npm ci
```

### Issue: Server Won't Start

**Check logs for:**
- Missing environment variables
- Port binding errors
- Syntax errors in code

**Solution:**
```bash
# Test locally first
npm install
npm start

# If it works locally, check Render environment variables
```

### Issue: API Returns 401

**Problem:** Invalid API_SECRET

**Solution:**
1. Check iOS app has correct API_SECRET
2. Verify environment variable in Render
3. Test with curl using the exact secret

### Issue: Service Sleeps (Free Tier)

**Problem:** Free tier sleeps after 15 minutes

**Solutions:**
1. **Upgrade to Starter plan** ($7/month)
2. **Use a ping service:**
   - [UptimeRobot](https://uptimerobot.com) (free)
   - Ping `/health` every 14 minutes
   - Keeps service awake

3. **Accept cold starts:**
   - First request after sleep takes ~30 seconds
   - Subsequent requests are fast

### Issue: High Latency

**Solutions:**
1. Deploy to region closer to users
2. Enable caching (already enabled)
3. Upgrade plan for better resources
4. Use CDN for static assets

### Issue: Rate Limit Too Low

**Solution:**
```env
# Increase in Render environment variables
RATE_LIMIT=120  # or higher
```

## Costs

### Free Tier
- $0/month
- 750 hours/month (enough for 1 always-on service)
- Sleeps after 15 minutes inactivity
- Perfect for testing & development

### Starter Plan
- $7/month per service
- No sleep
- 512 MB RAM
- Production-ready for small apps

### Standard Plan
- $25/month per service
- 2 GB RAM
- Horizontal scaling
- High-traffic production apps

## Security Checklist

- [ ] Strong `API_SECRET` generated (32+ characters)
- [ ] GEMINI_API_KEY kept secret (not in code)
- [ ] `ALLOWED_ORIGINS` set to specific domains (not `*`)
- [ ] Rate limiting enabled
- [ ] HTTPS enforced (automatic on Render)
- [ ] Logs monitored for suspicious activity
- [ ] Environment variables not committed to git

## Backup & Disaster Recovery

### Database Backup

If you add a database later:
- Render provides automatic daily backups (paid plans)
- Manual backups via Render dashboard

### Code Backup

Your code is backed up in GitHub:
```bash
# Always push to GitHub
git push origin main

# Tag releases
git tag -a v1.0.0 -m "Release 1.0.0"
git push origin v1.0.0
```

### Rollback

To rollback to previous version:
1. Go to "Events" in Render dashboard
2. Find previous successful deployment
3. Click "Rollback"

Or via git:
```bash
git revert HEAD
git push origin main
```

## Next Steps

- [ ] Test all endpoints thoroughly
- [ ] Monitor logs for errors
- [ ] Set up uptime monitoring
- [ ] Configure custom domain
- [ ] Update iOS app with backend URL
- [ ] Test from real devices
- [ ] Plan for scaling
- [ ] Set up error alerting

## Resources

- [Render Documentation](https://render.com/docs)
- [Node.js on Render](https://render.com/docs/deploy-node-express-app)
- [Environment Variables](https://render.com/docs/environment-variables)
- [Custom Domains](https://render.com/docs/custom-domains)
- [Render Status](https://status.render.com)

## Support

**Render Support:**
- Free tier: Community forum
- Paid plans: Email support
- [Community Forum](https://community.render.com)

**Voxa Backend Issues:**
- Check backend/README.md
- Review logs in Render dashboard
- Test endpoints with curl
- Check Gemini API status

---

**Deployment Complete!** 🎉

Your backend URL:
```
https://voxa-backend.onrender.com
```

Your API Secret:
```
[Save this securely!]
```

**Last Updated**: October 21, 2025
