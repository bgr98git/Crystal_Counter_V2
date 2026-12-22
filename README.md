# 🪔 Crystal Counter

### AI-Powered Voice Billing & Digital Udhar (Bahi Khata) Management System for Local Shopkeepers

> **"Just Speak, and Your Shop Accounts Are Managed Automatically!"**

| | |
|---|---|
| **Project Name** | Crystal Counter |
| **Category** | Hackathon Project: AI for Small Businesses |
| **Developer** | Gadhiya Bhakti Ranchhodbhai |
| **Live Project** | [https://parul-rangers-crystalcounter-16.ai.studio](https://parul-rangers-crystalcounter-16.ai.studio) |
| **Languages Supported** | Gujarati · Hindi · English (and mixed speech such as Hinglish / Gujlish) |

---

## 📌 Overview

Crystal Counter is a full-stack, voice-first billing and digital *Udhar* ledger for small shopkeepers and kirana stores in India. Instead of typing product names, quantities and customer details, the shopkeeper simply **speaks** in their own language:

> *"Rameshbhai 2 kg sugar ane 2 packet Maggie lai gya"*

The AI understands the sentence, finds the products and real prices in the store's **Cloud Firestore** catalogue, calculates the bill with GST, asks the shopkeeper to confirm, and then updates the customer's account automatically, whether the payment is **Cash, UPI or Udhar (credit)**. The shopkeeper can also settle Udhar payments by voice, ask for Udhar reports by voice, view daily sales dashboards, and download **PDF receipts**.

---

## ❗ Real-Life Problem

Small shopkeepers face these problems every day:

- **Rush-hour pressure.** When many customers are waiting, typing or writing every bill by hand slows the shop down and customers leave.
- **Paper notebook Udhar.** Credit sales are recorded in notebooks. Entries get lost, written wrongly, forgotten, or disputed later.
- **No clear picture of dues.** The shopkeeper cannot quickly tell how much each customer owes, since when, or who has already paid.
- **Language barrier.** Most billing software is English-only and needs typing. Many shopkeepers are more comfortable speaking Gujarati or Hindi than typing.
- **Manual calculation errors.** Adding up prices and GST by hand causes mistakes and wasted time.
- **No professional receipts.** Handwritten slips look informal and are hard to share or store.

---

## ✅ Our Solution

Crystal Counter replaces the notebook and the calculator with one simple voice-powered app:

1. The shopkeeper **speaks** the order in Gujarati, Hindi, English or a mix.
2. **Gemini AI** understands the speech and extracts the customer, items, quantities and payment method as structured JSON.
3. The app **matches the items** with the store's own product catalogue and fetches the prices. The AI never guesses prices.
4. The bill is **calculated automatically** with 5% GST (CGST 2.5% + SGST 2.5%).
5. The shopkeeper **reviews and confirms** the bill. Nothing is saved before approval.
6. A **PDF bill** (for Cash / UPI) or an **Udhar Chitthi** (for credit sales) is generated, and the customer ledger and stock are updated atomically.
7. The app **announces the result by voice** in the selected language, like a payment soundbox.

If the speech is unclear, the app politely asks the shopkeeper to speak again. If a product is not in the catalogue, it says so instead of creating a wrong bill.

---

## ✨ Key Features

### 🎙️ Voice & AI
- Voice billing in **Gujarati, Hindi and English**, including mixed-language sentences
- Text box fallback that accepts the same commands
- Handles spoken quantities such as *dedh kilo, adhu kilo, paav, dhai*
- Detects payment words (cash, UPI, udhar) and customer names with titles (Rameshbhai, Sunita Ben)
- **Voice Udhar settlement:** *"Nirja Patel paisa ni chukavani kari didhi"* (full or partial payment)
- **Voice Udhar report:** *"Nehaben ni Udhari batavo"* or *"Ketla Udhar customer che tenu pending amount display karo"* shows a date-wise summary of one customer or all customers, and reports when a customer is not available or has already cleared the Udhar
- **Product-not-found protection:** if a spoken item is not in the catalogue, no bill is created; the app shows a message, plays an alert sound and offers to add the product
- Clear "AI Heard" transcript so the shopkeeper can see what was understood
- Friendly handling of Gemini quota limits

### 🧾 Billing & GST
- Automatic price lookup from the product catalogue
- Fixed **5% GST** with CGST / SGST split, taxable value and Indian rupee formatting
- Confirmation screen before saving
- Premium dark-brown and gold **PDF bill** with Download and Print options

### 📒 Digital Udhar (Bahi Khata)
- Customer-wise purchase and payment ledger with a date-wise timeline
- Automatic Udhar balance tracking (increase on credit sale, decrease on payment)
- **Udhar Chitthi:** a credit slip instead of a tax bill for Udhar sales
- Customer statement PDF and **Reminder Letter** (EN / HI / GU)
- Share on WhatsApp

### 📦 Products & Stock
- Predefined Indian grocery products with Hindi and Gujarati voice aliases
- Add, edit and delete products with price, stock, unit and category
- Stock reduces automatically when a bill is saved

### 📊 Reports
- Today's Summary: sales, bill count, Cash / UPI / Udhar split
- Dashboard with charts: payment split, pending Udhar, recent bills and payments

### 🔊 Voice Announcements
- Chime plus spoken message after actions such as bill saved, downloaded, printed, payment received or product not found, in the selected language
- Browser voice for English and Hindi; **Gemini text-to-speech** fallback for Gujarati
- Sound on / off toggle

### 🔐 Login & Security
- **Google Sign-In** and **Username + Password** login (with show / hide password)
- Every shop gets a private, isolated store; data is stored per user ID and protected by owner-only Firestore rules
- The Gemini API key stays on the server and is never exposed to the browser

### 🎨 UI / UX
- Premium wooden-table shop theme with paper slips, clipboard and red leather ledger styling
- Live date and time, language switch (EN / हिन्दी / ગુજરાતી), About Us page, welcome mascot and footer credit

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React, Vite, TypeScript, Tailwind CSS v4 |
| **Backend** | Node.js + Express server (`server.ts`) serving Vite and the `/api/voice/parse` route |
| **AI** | Google Gemini API (speech and text to structured JSON; text-to-speech for Gujarati) |
| **Database** | Cloud Firestore |
| **Authentication** | Firebase Authentication (Google and Email/Password, used as Username + Password) |
| **PDF** | jsPDF (bills, Udhar chitthi, customer statements, reminder letters) |
| **Charts** | Recharts |
| **Voice Output** | Web Speech API, Web Audio API, Gemini TTS |
| **Linting** | ESLint, including a Firestore rules linter |
| **Hosting** | Google AI Studio and Render (Web Service) |
| **Built with** | Google AI Studio (Build mode) |

---

## 🧠 How It Works

```
Shopkeeper speaks / types
        │
        ▼
   Gemini AI  ──►  structured JSON (intent, customer, items, payment method)
        │
        ▼
 Match products in Firestore catalogue ──► price + GST calculation
        │
        ▼
 Shopkeeper confirms  ──►  Cash / UPI / Udhar
        │
        ▼
 Save bill ─► update customer ledger & stock ─► PDF bill or Udhar Chitthi
        │
        ▼
 Voice announcement in the selected language
```

**Supported intents:** `sale`, `payment` (Udhar settlement), `query` (Udhar report), and `error` (unclear speech).

---

## 🗂️ Data Model (Firestore)

```
stores/{uid}
 ├── products/{productId}
 ├── customers/{customerId}
 ├── bills/{billId}
 ├── payments/{paymentId}
 └── ledger/{entryId}
```

Each shopkeeper can read and write only their own store data.

---

## 📁 Folder Structure

```text
├── server.ts                       # Express + Vite server with /api/voice/parse (Gemini)
├── firebase-applet-config.json     # Firebase client configuration
├── firebase-blueprint.json         # Data model blueprint (entities & Firestore paths)
├── firestore.rules                 # Firestore security rules (multi-tenant, owner only)
├── security_spec.md                # Security invariants & adversarial test specs
├── eslint.config.js                # ESLint config (also validates firestore.rules)
├── .env.example                    # Environment variable template
├── .npmrc                          # npm settings (legacy-peer-deps for deployment)
├── index.html                      # App shell & typography
└── src/
    ├── index.css                   # Tailwind theme, wooden counter backdrop, notebook paper
    ├── main.tsx                    # React entry point
    ├── App.tsx                     # Auth gate, top bar, workspace navigation
    ├── types/
    │   └── models.ts               # Shared TypeScript models
    ├── lib/
    │   ├── firebase.ts             # Firebase SDK init, connection test, structured error handler
    │   ├── firestoreService.ts     # Atomic billing, Udhar settlement, product & customer CRUD
    │   ├── pdfReceipt.ts           # PDF bills, chitthi & customer statements (jsPDF)
    │   ├── sampleData.ts           # Sample kirana products & customers with voice aliases
    │   ├── validation.ts           # INR formatters, fuzzy product/customer matching, limits
    │   ├── udharShare.ts           # WhatsApp share and reminder letter helpers
    │   └── announcer.ts            # Chime + spoken announcements (browser voice / Gemini TTS)
    ├── components/
    │   ├── ErrorBoundary.tsx       # React error boundary
    │   ├── AuthScreen.tsx          # Google and Username + Password login / register
    │   ├── BillingDesk.tsx         # Voice recorder, billing sheet, Udhar summary & product panels
    │   ├── ProductsView.tsx        # Product catalogue & multilingual alias CRUD
    │   ├── UdharLedgerView.tsx     # Customer directory, ledger timeline, payments, statements
    │   ├── DashboardView.tsx       # Sales, payment split, pending Udhar, recent bills
    │   └── AboutPage.tsx           # About Us page
    └── assets/images/              # Wooden counter background and mascot
```

> Some file names (such as `udharShare.ts`, `announcer.ts` and `AboutPage.tsx`) depend on how AI Studio generated them. Check the repository and adjust this list if a name differs.

---

## 🚀 Run Locally (Windows, VS Code + npm)

### 1. Prerequisites
- Node.js **20+** (`node -v`)
- VS Code (PowerShell or Git Bash terminal)
- A Firebase project and a Gemini API key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey)

### 2. Install dependencies
```bash
npm install --legacy-peer-deps
```

### 3. Configure environment variables
Copy `.env.example` to `.env`:
```powershell
copy .env.example .env
```
Edit `.env`:
```env
MY_GEMINI_API_KEY="your_real_gemini_api_key_here"
APP_URL="http://localhost:3000"
PORT=3000
```
The server reads `MY_GEMINI_API_KEY` first and falls back to `GEMINI_API_KEY`.

### 4. Firebase setup
1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Sign-in method → Google** and **Email/Password**.
3. Create a **Cloud Firestore** database (`(default)`).
4. Put your web app config in `firebase-applet-config.json`, or set the `VITE_FIREBASE_*` variables (see below). Include `firestoreDatabaseId` as `"(default)"`.
5. Publish `firestore.rules` in **Firestore → Rules**, or deploy with the Firebase CLI:
   ```bash
   npx firebase-tools deploy --only firestore:rules
   ```

| Variable | Purpose |
|---|---|
| `MY_GEMINI_API_KEY` | Gemini API key (server side only) |
| `VITE_FIREBASE_API_KEY` | Firebase web config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase web config |
| `VITE_FIREBASE_PROJECT_ID` | Firebase web config |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase web config |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase web config |
| `VITE_FIREBASE_APP_ID` | Firebase web config |
| `VITE_FIREBASE_MEASUREMENT_ID` | Firebase web config (optional) |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | `(default)` |

> Never commit real keys. `.env` files must stay in `.gitignore`.

### 5. Run the development server
```bash
npm run dev
```
Open `http://localhost:3000` in Chrome or Edge and allow microphone permission. The microphone works on `localhost` without HTTPS.

### 6. Lint & production build
```bash
npm run lint
npm run lint:rules
npm run build
npm start
```

---

## ☁️ Deployment (Render)

1. Push the code to GitHub.
2. On Render, create a **Web Service** (not a Static Site) from the repository.
3. Build command: `npm install --legacy-peer-deps && npm run build`
4. Start command: `npm start`
5. Add all environment variables from the table above.
6. Add the Render hostname to **Firebase → Authentication → Settings → Authorized domains**, or Google sign-in will show `auth/unauthorized-domain`.

---

## 🧪 Testing Voice Commands

After signing in and creating your store (with sample kirana items checked):

| Say | Result |
|---|---|
| "Rameshbhai 2 kg sugar ane 2 packet Maggie lai gya" | Gujlish sale with GST bill |
| "Kamlesh bhai ne 5 kg atta ane 1 litre tel lidhu" | Gujarati sale |
| "सुनीता बेन ने एक किलो चावल और आधा किलो दाल ली, उधार में लिखना" | Hindi Udhar sale |
| "Nirja Patel 2 kg khand udhar ma" | Udhar sale with chitthi |
| "Rameshbhai 100 rupiya jama karya cash ma" | Udhar payment settlement |
| "Nirja Patel paisa ni chukavani kari didhi" | Full Udhar settlement |
| "Nehaben ni Udhari batavo" | Date-wise Udhar summary |
| "Ketla Udhar customer che tenu pending amount display karo" | All pending Udhar customers |
| "Priyanka Patel 1 kg gathiya lai gai" (not in catalogue) | "Product not found" alert, no bill |

Click **Review & Save Bill**, confirm, download the **PDF receipt**, then check the updated balance under **Udhar Ledger** and **Dashboard**.

---

## ⚠️ Current Limitations

- A fixed 5% GST rate is used for the prototype; per-product GST rates are not enabled yet.
- Username accounts have no password-reset email.
- Voice accuracy depends on the microphone, background noise and the Gemini API quota.
- Firestore rules are kept simple for prototype testing and should be reviewed before real shop use.
- GST handling is for demonstration; confirm tax rules with a Chartered Accountant before commercial use.

## 🔮 Future Scope

- Per-product GST rates and HSN codes
- Automatic WhatsApp reminders for pending Udhar
- Offline mode for poor internet areas
- UPI QR code on bills and payment confirmation
- Barcode scanning and low-stock alerts
- Multi-staff access with roles
- More Indian languages

---

## 👩‍💻 Developer

**Gadhiya Bhakti Ranchhodbhai**

---

## 📄 Copyright

© 2026 Crystal Counter. Developed by Gadhiya Bhakti Ranchhodbhai. All rights reserved.
