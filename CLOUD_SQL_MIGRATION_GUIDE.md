# 🗄️ Cloud SQL Migration Guide

## ✅ What's Been Done

### 1. Cloud SQL PostgreSQL Instance Created
- **Instance Name**: `retailshelf-db`
- **Database Version**: PostgreSQL 15
- **Tier**: db-f1-micro (shared-core, cost-effective)
- **Region**: asia-southeast1 (Singapore)
- **Status**: ✅ RUNNABLE
- **IP Address**: 34.126.156.254
- **Connection Name**: `jovial-evening-479108-e1:asia-southeast1:retailshelf-db`

### 2. Database Infrastructure Setup
- ✅ Database `retailshelf` created
- ✅ PostgreSQL schema prepared ([000_complete_schema_postgres.sql](svc-api/database/migrations/000_complete_schema_postgres.sql))
- ✅ PostgreSQL connector module created ([db_postgres.py](svc-api/database/db_postgres.py))
- ✅ Migration script created ([migrate_to_cloudsql.py](svc-api/migrate_to_cloudsql.py))

### 3. API Updated for Multi-Database Support
- ✅ [main.py](svc-api/main.py) auto-detects SQLite vs PostgreSQL
- ✅ Environment variable `USE_CLOUD_SQL=true` switches to PostgreSQL
- ✅ Dependencies added to [requirements.txt](svc-api/requirements.txt):
  - `psycopg2-binary>=2.9.9`
  - `pg8000>=1.30.0`
  - `cloud-sql-python-connector[pg8000]>=1.7.0`

### 4. Deployment Scripts Created
- ✅ [SETUP_CLOUD_SQL.sh](deploy/SETUP_CLOUD_SQL.sh) - Initializes schema and migrates data
- ✅ [DEPLOY_API_CLOUDSQL.sh](deploy/DEPLOY_API_CLOUDSQL.sh) - Deploys API with Cloud SQL

---

## 📊 Your Data to Be Migrated

| Table | Count |
|-------|-------|
| **sales_transactions** | 11,700 |
| **detections** | 361 |
| **actions** | 276 |
| **violations** | 149 |
| **scans** | 31 |
| **products** | 9 |
| **users** | 6 |
| **stores** | 3 |
| **planograms** | 2 |

**Total Database Size**: 7.2 MB

---

## 🚀 Migration Steps

### Step 1: Set Up Application Default Credentials (In Progress)
```bash
gcloud auth application-default login
```

###Step 2: Run Migration Script
```bash
cd /Users/abinayavelusamy/Documents/AI\ Hackathon/RetailShelf
./deploy/SETUP_CLOUD_SQL.sh
```

This script will:
1. ✅ Verify Cloud SQL instance is running
2. ✅ Create database `retailshelf`
3. 🔄 Initialize PostgreSQL schema
4. 🔄 Migrate all data from SQLite to Cloud SQL
5. ✅ Verify data integrity

### Step 3: Deploy API with Cloud SQL
```bash
./deploy/DEPLOY_API_CLOUDSQL.sh
```

This will deploy the API service with:
- Cloud SQL connection
- Persistent data storage
- Cloud Storage for images
- All your existing data preserved

---

## 💰 Cost Estimate

### Cloud SQL PostgreSQL (db-f1-micro)
- **Compute**: ~$9/month (shared-core instance)
- **Storage**: ~$0.17/GB/month (10GB = $1.70/month)
- **Backups**: ~$0.08/GB/month (automated daily backups)
- **Total**: ~$10-12/month

### Cloud Storage (for images)
- **Storage**: ~$0.02/GB/month
- **With current usage**: ~$0.20/month

**Grand Total**: ~$10-12/month for persistent production infrastructure

---

## 🎯 Benefits

### Before (SQLite + /tmp)
❌ Data lost on every redeploy
❌ Images lost on restart
❌ No concurrent access
❌ Manual backups required

### After (Cloud SQL + Cloud Storage)
✅ Data persists across deployments
✅ Images permanently stored
✅ Multiple concurrent connections
✅ Automatic daily backups
✅ Point-in-time recovery
✅ Scalable for production

---

## 🔐 Connection Details

### For Local Development
```bash
# Set environment variables
export USE_CLOUD_SQL=true
export CLOUD_SQL_INSTANCE="jovial-evening-479108-e1:asia-southeast1:retailshelf-db"
export DB_NAME="retailshelf"
export DB_USER="postgres"
export DB_PASSWORD="RetailShelf2024!"

# Run API locally with Cloud SQL
cd svc-api
source venv/bin/activate
uvicorn main:app --reload
```

### For Cloud Run Deployment
Environment variables automatically set by deployment script:
```
USE_CLOUD_SQL=true
CLOUD_SQL_INSTANCE=jovial-evening-479108-e1:asia-southeast1:retailshelf-db
DB_NAME=retailshelf
DB_USER=postgres
DB_PASSWORD=RetailShelf2024!
```

---

## 🔍 Verification

After migration, verify your data:

```bash
# Connect to Cloud SQL
gcloud sql connect retailshelf-db --user=postgres --project=jovial-evening-479108-e1

# Check tables
\dt

# Count records
SELECT 'sales_transactions', COUNT(*) FROM sales_transactions
UNION ALL SELECT 'detections', COUNT(*) FROM detections
UNION ALL SELECT 'scans', COUNT(*) FROM scans;

# Exit
\q
```

---

##  📱 Impact on Mobile/Web Apps

**No changes needed!** Your mobile and web apps will continue to work exactly as before because:
- API endpoints remain the same
- Response format unchanged
- Data structure identical
- The only difference is data now persists

---

## 🛠️ Troubleshooting

### Connection Issues
If you see "connection refused" errors:
```bash
# Check instance status
gcloud sql instances describe retailshelf-db --project=jovial-evening-479108-e1

# Check Cloud Run service permissions
gcloud run services describe retailshelf-api --region=asia-southeast1 --project=jovial-evening-479108-e1
```

### Authentication Issues
```bash
# Re-authenticate
gcloud auth application-default login
```

### Schema Issues
```bash
# Re-initialize schema
cd svc-api
source venv/bin/activate
python3 << EOF
from database.db_postgres import db, init_db
init_db()
EOF
```

---

## 📝 Next Steps After Migration

1. **Test API**: `curl https://retailshelf-api-ndve7dgc4a-as.a.run.app/health`
2. **Test Login**: Use manager@retail.com / demo123
3. **Upload Scan**: Test image upload and verify Cloud Storage
4. **Check Data**: Verify all historical data is present
5. **Monitor**: Check Cloud SQL metrics in GCP Console

---

## 🎉 Success Criteria

- [ ] Cloud SQL instance running
- [ ] Database schema initialized
- [ ] All 11,700+ transactions migrated
- [ ] API deployed and healthy
- [ ] Login works
- [ ] Historical scans visible
- [ ] New scans persist after redeploy

---

**Questions? Issues?**
Check the logs: `gcloud run services logs read retailshelf-api --region=asia-southeast1 --limit=50`
