# Crystal Counter — AI Voice Billing & Digital Udhar Management System

Crystal Counter is a full-stack voice billing and digital *Udhar* ledger MVP for local Indian shopkeepers. Speak in **Gujarati, Hindi, English, or a mix (Gujlish / Hinglish)** to generate itemized bills using real prices from **Cloud Firestore**, settle Udhar payments, view daily sales dashboards, and download **PDF receipts**.

## Folder Structure

```text
├── server.ts                       # Express + Vite server with /api/voice/parse (Gemini Interactions API)
├── firebase-applet-config.json     # Firebase client configuration (generated during provisioning)
├── firebase-blueprint.json         # Data model blueprint (entities & Firestore paths)
├── firestore.rules                 # Hardened multi-tenant Firestore security rules
├── security_spec.md                # Security invariants & Dirty Dozen adversarial specs
├── eslint.config.js                # ESLint config validating firestore.rules
├── .env.example                    # Environment variable template
├── index.html                      # App shell & typography
└── src/
    ├── index.css                   # Tailwind v4 theme, wooden counter backdrop, ruled notebook paper
    ├── main.tsx                    # React entry point
    ├── App.tsx                     # Auth gate, 3-zone top bar, workspace navigation
    ├── types/
    │   └── models.ts               # Shared TypeScript models
    ├── lib/
    │   ├── firebase.ts             # Firebase SDK init, connection test, structured error handler
    │   ├── firestoreService.ts     # Atomic billing, Udhar settlement, product & customer CRUD
    │   ├── pdfReceipt.ts           # Downloadable PDF bill receipts & customer statements (jsPDF)
    │   ├── sampleData.ts           # 8 kirana products + 2 sample customers with voice aliases
    │   └── validation.ts           # INR formatters, product/customer alias matching, limits
    ├── components/
    │   ├── ErrorBoundary.tsx       # React error boundary
    │   ├── AuthGate.tsx            # Google Sign-In & first-time Create Your Store screen
    │   ├── BillingDesk.tsx         # Voice mic recorder, notebook billing sheet, Udhar & product panels
    │   ├── ProductsView.tsx        # Product catalog & multilingual alias CRUD
    │   ├── UdharLedgerView.tsx     # Customer directory, ledger timeline, payments, PDF statements
    │   └── DashboardView.tsx       # Today's sales, payment split, pending Udhar, recent bills
    └── assets/images/              # Generated realistic teak wood counter background
```

## Run Locally on Windows (VS Code + npm)

1. **Install Prerequisites**
   - Node.js **20+** (`node -v`)
   - VS Code (with PowerShell or Git Bash terminal)

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Configure Environment Variables**
   Copy `.env.example` to `.env`:
   ```powershell
   copy .env.example .env
   ```
   Edit `.env` and add your Gemini API key:
   ```env
   GEMINI_API_KEY="your_real_gemini_api_key_here"
   APP_URL="http://localhost:3000"
   PORT=3000
   ```

4. **Firebase Setup**
   - This workspace is already connected via `firebase-applet-config.json` and `firestore.rules` have been deployed.
   - To use your own Firebase project locally:
     1. Create a project in [Firebase Console](https://console.firebase.google.com/).
     2. Enable **Authentication → Sign-in method → Google**.
     3. Create a **Cloud Firestore** database.
     4. Replace `firebase-applet-config.json` with your project's web config (including `firestoreDatabaseId`, or `"(default)"` if using the default database).
     5. Deploy `firestore.rules` using the Firebase CLI:
        ```bash
        npx firebase-tools deploy --only firestore:rules
        ```

5. **Run the Development Server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in Chrome/Edge (grant microphone permission when prompted).

6. **Lint & Production Build**
   ```bash
   npm run lint
   npm run lint:rules
   npm run build
   npm start
   ```

## Testing Voice Commands

After signing in and creating your store (with sample kirana items checked):
- **Gujlish sale:** `"Rameshbhai 2 kg sugar ane 2 packet Maggie lai gya"`
- **Hindi Udhar sale:** `"सुनीता बेन ने एक किलो चावल और आधा किलो दाल ली, उधार में लिखना"`
- **Udhar payment settlement:** `"Rameshbhai 100 rupiya jama karya cash ma"`
- Click **Review & Save Bill** → confirm → download the **PDF receipt**, then inspect the updated balance under **Udhar Ledger** and **Dashboard**.
