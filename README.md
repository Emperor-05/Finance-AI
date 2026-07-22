# FinanceAI

## Setup

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# Fill in MONGODB_URI and FIREBASE_SERVICE_ACCOUNT_BASE64 in .env
python main.py        # runs on http://localhost:8000
```

### Frontend
```bash
cd frontend
npm install
npm start             # runs on http://localhost:3000
```

### Firebase Service Account (for auth)
1. Firebase Console → Project Settings → Service Accounts
2. Click "Generate new private key" → download JSON
3. Run: `python -c "import base64,open; print(base64.b64encode(open('key.json','rb').read()).decode())"`
4. Paste result into `backend/.env` → `FIREBASE_SERVICE_ACCOUNT_BASE64=...`

## Routes
| Path | Description |
|---|---|
| `/` | Login / Sign up |
| `/home` | Dashboard |
| `/stocks` | AI Stock Analyst (streaming chat) |
