# UNZAHSSA Student Union Portal (v2026)

This is the customizable Student Union Portal designed for the University of Zambia Humanities and Social Sciences Association (UNZAHSSA). It includes:
- **Student side:** Profiles, news feed, discussion board, mobile money payment submissions for affiliations with printable PDF receipts, academic query tickets, and a 3-step internship sub-portal.
- **Admin side:** Registry search, affiliations approvals, query responses panel, 8 interactive analytics charts, security audit trail logs, and custom branding setting controls.

---

## Technical Specifications
- **Backend:** Node.js + Express
- **Database:** SQLite (Stored in a local file at `/data/portal.db`)
- **PDF Generation:** pdfkit
- **Visual Analytics:** Chart.js

---

## Quick Start (Run Locally)

To run the application on your computer:

1. **Install Node.js:** Download and install Node.js from [nodejs.org](https://nodejs.org/).
2. **Open Terminal:** Open a shell (PowerShell/Command Prompt) in this project folder:
   ```bash
   cd unzahssa-portal
   ```
3. **Install Dependencies:**
   ```bash
   npm install
   ```
4. **Start the Server:**
   ```bash
   npm start
   ```
5. **Access in Web Browser:**
   - Open: [http://localhost:3000](http://localhost:3000)
   - Default Administrator Credentials:
     - **Username:** `admin`
     - **Password:** `UNZAHSSA2026`
     *(You can reset this or create more admin accounts under Settings)*

---

## Sharing with Students

### Option A: Local Sharing (Same Network/WiFi)
If students are nearby and connected to the same WiFi or network as your computer:
1. Find your computer's local IP address (e.g. run `ipconfig` on Windows or `ifconfig` on Mac/Linux).
2. Students can open the portal on their laptops or mobile phones by visiting:
   `http://YOUR_COMPUTER_IP:3000`

---

### Option B: Global Sharing (Free Online Deployment)
If you want to share a link that anyone can access from their own internet anywhere:
You can deploy this repository to a free hosting service like **Render** or **Railway** in minutes:

#### Deploying on Render (Free & Fast)
1. Initialize a git repository and upload this folder to GitHub.
2. Sign up at [Render.com](https://render.com/) (Free).
3. Click **New +** → **Web Service** and connect your GitHub repository.
4. Set the following details during configuration:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Render will generate a free public link (e.g. `https://unzahssa-portal.onrender.com`) that you can share with students.
6. *Note on SQLite:* Since Render's free tier files are reset on restarts, you can optionally mount a free "Disk" on Render or use a service like Railway to persist uploaded student documents and credentials.
