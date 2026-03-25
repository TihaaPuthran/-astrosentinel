# 👋 Hey Tihaa! Here's Everything About This Project

Welcome! This guide was written just for you. No coding experience needed. By the end of reading this, you'll know exactly what this project is, how it works, and how to confidently explain and present it to anyone. Let's go! 🚀

---

## 1. What Is This Project? (The Simple Version)

**ASTROSENTINEL** is a real-time **space weather intelligence dashboard** — think of it like a weather app, but instead of tracking rain and sunshine, it tracks dangerous events coming from the **Sun** that can affect satellites, GPS signals, power grids, and radio communications here on Earth.

It pulls live data directly from **NASA** (yes, the actual NASA 🛸), processes it, and displays everything in a beautiful, professional-looking dashboard. It even has an AI assistant called **AIRA** that you can chat with to ask questions about space weather.

The name ASTROSENTINEL means "sentinel of the stars" — it's like a guard watching over the sky 24/7.

---

## 2. Why Was This Built?

### The Problem It Solves 🌩️

Space weather events — like solar flares, geomagnetic storms, and coronal mass ejections (giant explosions from the Sun) — happen all the time. When they hit Earth, they can:

- 📡 Knock out satellite communications
- 🛰️ Disrupt GPS signals (your phone's maps stop working)
- 📻 Cause radio blackouts for pilots and ships
- ⚡ Damage electrical power grids
- 🌌 Create beautiful auroras (Northern/Southern Lights)

The problem? This data is scattered across multiple government websites (NASA, NOAA), requires a technical background to understand, and there's no single beautiful, easy-to-use platform to see everything in one place.

**ASTROSENTINEL solves this** — it aggregates all that data, analyzes it using AI and machine learning, and presents it in a clean, beautiful dashboard anyone can understand.

### Why It Matters 🌍

Astronauts, satellite operators, airlines, power companies, and even amateur radio hobbyists all care about space weather. This platform makes that data **accessible, visual, and intelligent**.

---

## 3. What Does It Actually Look Like / Do?

### The Landing Page (First Thing You See)

When you visit the website, you're greeted by a **stunning 3D rotating Earth** floating in a field of stars. It looks like something out of a sci-fi movie! 🌍✨

- The Earth spins slowly and you can **click and drag** it to rotate it yourself
- **Satellites orbit** around the Earth in real-time animation
- Two floating cards show **live solar wind speed** and **Kp Index** (a measure of geomagnetic activity) — and these numbers actually update every few seconds!
- You can click **"Sign Up"** to create an account or **"Login"** to access the full dashboard

### The Dashboard (The Main App)

Once you're logged in, the dashboard looks like a high-tech trading terminal — dark background, glowing charts, neon-colored indicators. Here's what each section does:

**🔴 Live Briefing** — A constantly updating text summary at the top that describes what's happening in space right now in plain English (e.g., "Moderate solar activity detected. 3 CMEs recorded this week.")

**📊 Macro Stats Strip** — A row of colored tiles showing key numbers at a glance:
- TOTAL EVENTS — how many space weather events happened recently
- HIGH RISK — events that pose serious danger  
- SOLAR FLARES — explosions from the Sun's surface
- CMEs — "Coronal Mass Ejections" (giant plasma clouds shot from the Sun)
- STORMS — geomagnetic storms affecting Earth's magnetic field
- SEP EVENTS — Solar Energetic Particle events (radiation bursts)
- SHOCKS — interplanetary shocks traveling at huge speeds

**📈 Event Volatility Chart** — A line chart showing how space weather activity has changed over the past 7 days, 1 month, or 3 months. You can switch the timeframe using the dropdown at the top.

**🌍 EPIC DSCOVR Feed** — Real photographs of **Earth taken from space** by NASA's DSCOVR satellite. You can browse through different images using the PREV/NEXT buttons.

**🧠 Neural Inference (AI Predictions)** — Two AI models running in real-time:
- **FLR_PREDICT_24H** — Predicts the probability of a solar flare happening in the next 24 hours
- **SAT_DISRUPT_PROB** — Predicts the probability that satellites will be disrupted

**📟 Live Telemetry Feed** — Real-time readings from NOAA (National Oceanic and Atmospheric Administration):
- Kp Index with a live trend mini-chart
- Solar Wind Speed with a live trend mini-chart  
- X-Ray Flux class (a measure of solar flare intensity)

**📋 Event Log / Timeline** — A chronological list of all recent space weather events, like a news feed, scrollable and color-coded by severity.

**🤖 AIRA Chatbot** — A floating blue button in the bottom-right corner. Click it to open a chat window with **AIRA** (Adaptive Intelligent Response Assistant). You can:
- Ask questions like "What is a solar flare?" or "What's the current risk level?"
- Upload a space image and AIRA will analyze it using vision AI!

---

## 4. The Tools Used to Build This (And Why)

Think of building software like building a house. You need different specialized workers and tools for different parts.

---

### 🎨 Frontend (The "Face" of the App — What You See)

**React** — *The main building material for the landing page*
> React is like LEGO blocks for building websites. Instead of writing one giant messy page, you build small, reusable "blocks" (called components) and snap them together. This keeps the code organized and easy to update.

**Three.js + React Three Fiber** — *The 3D Earth and satellite animations*
> Three.js is like a 3D animation studio inside your browser. It normally requires very complex code, but React Three Fiber is like having a translator that lets you control it using React's simpler language. This powers the rotating Earth globe you see on the landing page.

**Vite** — *The "construction speed booster"*
> Think of Vite as the super-fast elevator on a construction site. When developers make changes to the code, Vite makes those changes visible in the browser almost instantly instead of waiting 30 seconds.

**Framer Motion** — *The smooth animations*
> This library handles all the beautiful "slide in," "fade in," and hover effects. It's like having a professional animator on the team who makes everything feel smooth and polished.

**Clerk** — *The login and account system*
> Clerk is a complete "login service" that handles creating accounts, logging in, and keeping users secure. Instead of building a login system from scratch (which is complicated and risky), the app uses Clerk — like hiring a security company instead of training your own guards.

**TailwindCSS** — *The styling shorthand*
> Normally, making things look pretty requires writing a lot of CSS (style code). TailwindCSS is like having a library of ready-made style descriptions — you just type `text-white` instead of writing `color: #ffffff;`. Saves enormous time.

**Chart.js** — *The charts and graphs on the dashboard*
> Think of Chart.js as a chart-drawing robot. You give it numbers, tell it what kind of chart you want, and it draws it beautifully.

**jsPDF + html2canvas** — *The PDF report exporter*
> These tools take a "photo" of the dashboard and convert it into a downloadable PDF report, like using a camera and photocopier in one step.

---

### ⚙️ Backend (The "Engine" — The Invisible Brain)

**Python** — *The main programming language for the backend*
> Python is one of the most popular programming languages in the world, especially for data and AI work. It reads like almost-plain-English, which is why scientists and data people love it.

**Flask** — *The web server framework*
> Flask is like the reception desk of a hotel. It receives incoming requests ("I want space weather data for the last 30 days!"), directs them to the right department, and sends back the answer.

**Flask-CORS** — *Lets the frontend talk to the backend*
> By default, browsers are suspicious of websites talking to servers on different addresses. Flask-CORS is like a signed permission slip that says "yes, our frontend is allowed to talk to our backend."

**Flask-Caching** — *Saves repeated answers to speed things up*
> Imagine if every time someone asked "what's 2+2?" the app had to call NASA and wait for an answer. Caching saves the answer for a while. If NASA data was fetched 10 minutes ago, just reuse it instead of asking again. Saves time and prevents hitting NASA's limits.

**Flask-Limiter** — *Prevents the app from being abused*
> This is like a bouncer at a club. If someone (or something) tries to ask for data 10,000 times per second, the limiter says "slow down" and blocks excessive requests.

**Marshmallow** — *Input validation*
> When someone asks the app for data, Marshmallow checks that their request is valid (e.g., "days" should be a number between 1-365, not "banana"). Think of it as a form-checker.

**NumPy** — *Math for the AI/ML models*
> NumPy is like a scientific calculator on steroids. It handles complex mathematical operations needed for the machine learning predictions.

**Gunicorn** — *The production server launcher*
> When the app is deployed live on the internet, Gunicorn is the engine that keeps it running reliably, handling multiple visitors at the same time.

---

### 🌐 External Services & APIs

**NASA DONKI API** — *The main space weather data source*
> DONKI stands for "Database Of Notifications, Knowledge, Information." It's NASA's own system that tracks and records every space weather event. The app fetches this data in real-time using NASA's free API (Application Programming Interface — basically a door that lets approved apps access NASA's database).

**NOAA SWPC** — *Real-time operational measurements*
> The National Oceanic and Atmospheric Administration publishes live Kp index, solar wind speed, and X-ray flux readings every minute. The app fetches these to show the live telemetry panel.

**NASA EPIC API** — *Earth photos from space*
> EPIC is a camera aboard the DSCOVR satellite sitting between the Earth and Sun. It takes full-disc photos of Earth every 1-2 hours. The app fetches the latest ones.

**NASA APOD API** — *Astronomy Picture of the Day*
> Every day NASA publishes a stunning astronomy photo with an explanation. The app can fetch and display these.

**NASA NEO API** — *Near-Earth Objects (asteroids)*
> This API tracks asteroids and other objects coming close to Earth. The app can show you which asteroids are approaching and how close they'll get.

**NASA InSight API** — *Mars weather*
> The InSight lander has (until recently) been measuring weather on Mars. The app can pull pressure and temperature readings from the Martian surface.

**Supabase** — *The database / backup cache*
> Supabase is like a filing cabinet in the cloud. When the app fetches data from NASA, it also saves a copy in Supabase. That way, if NASA's API is temporarily unavailable, the app can still serve recent data from this backup.

**Clerk (Authentication)** — *User accounts and login security*
> As mentioned above — handles all sign-up and login flows securely without the team having to build their own security system.

**Puter.js** — *Powers the AIRA AI chatbot (free AI access)*
> Puter.js is a clever service that gives free access to powerful AI models (including Grok, made by xAI). The chatbot AIRA uses this to answer questions and analyze images — no paid API key required!

**Vercel** — *Where the frontend is hosted (deployed on the internet)*
> Vercel is like a web hosting service that specializes in modern apps. You push your code to GitHub and Vercel automatically builds and publishes it to the internet.

**Render** — *Where the backend Python server is hosted*
> Render is a cloud platform for running Python servers. It keeps the Flask backend running 24/7 on the internet.

---

## 5. How the Project Is Organized (Folder & File Tour)

Think of this like a tour of the building where the project "lives":

```
📁 Nasa Sat Pro/  (the whole project)
│
├── 📁 frontend/              ← Everything the USER sees
│   ├── 📁 src/               ← React components (landing page)
│   │   ├── App.jsx           ← The main landing page with 3D Earth + login
│   │   ├── App.css           ← Styles for the landing page
│   │   ├── main.jsx          ← Entry point — "start here"
│   │   └── 📁 components/    ← Reusable building blocks (Globe, Satellites)
│   │
│   ├── 📁 js/                ← JavaScript files powering the dashboard
│   │   ├── app.js            ← Master controller — coordinates everything
│   │   ├── api.js            ← Fetches data from the Python backend
│   │   ├── charts.js         ← Draws all the charts and graphs
│   │   ├── chatbot.js        ← Powers the AIRA AI chatbot
│   │   ├── ml-models.js      ← Fetches AI predictions and displays them
│   │   ├── planetary.js      ← Shows Earth (EPIC) photos + Mars + asteroids
│   │   ├── timeline.js       ← Builds the event log/timeline
│   │   ├── ops-feeds.js      ← Shows live Kp/Solar Wind/X-ray telemetry
│   │   ├── report-export.js  ← Handles PDF report downloads
│   │   ├── cache-manager.js  ← Saves data locally so page loads fast
│   │   └── resilience.js     ← Handles when internet is slow/offline
│   │
│   ├── 📁 css/               ← All the styling / visual design
│   ├── 📁 assets/            ← Images and icons
│   ├── dashboard.html        ← The main dashboard page (HTML structure)
│   ├── index.html            ← Entry point for the landing page
│   ├── package.json          ← List of all JavaScript tools/libraries used
│   └── .env                  ← Secret configuration keys (like Clerk key)
│
├── 📁 backend/               ← The Python brain running on the server
│   ├── app.py                ← The main backend server (all routes/endpoints)
│   ├── config.py             ← Configuration settings (timeouts, keys, etc.)
│   ├── requirements.txt      ← List of all Python libraries needed
│   ├── .env.example          ← Template showing what secret keys are needed
│   ├── Procfile              ← Tells Render how to start the server
│   │
│   ├── 📁 services/          ← Individual "workers" that fetch specific data
│   │   ├── nasa_client.py    ← Fetches DONKI space weather events from NASA
│   │   ├── noaa_client.py    ← Fetches live Kp, solar wind, X-ray from NOAA
│   │   ├── epic_client.py    ← Fetches Earth photos from NASA EPIC
│   │   ├── apod_client.py    ← Fetches NASA's Astronomy Picture of the Day
│   │   ├── neo_client.py     ← Fetches near-Earth asteroid data
│   │   ├── mars_client.py    ← Fetches Mars InSight weather data
│   │   ├── ai_client.py      ← Calls Google Gemini AI for briefings
│   │   ├── ml_service.py     ← Runs the machine learning prediction models
│   │   ├── data_processor.py ← Cleans and normalizes raw NASA data
│   │   ├── risk_classifier.py← Categorizes events by risk level
│   │   ├── cache_service.py  ← Manages the Supabase database cache
│   │   └── demo_data.py      ← Realistic sample data for presentations/offline
│   │
│   └── 📁 utils/             ← Helper tools
│       └── insights.py       ← Generates summary text and statistics
│
├── start.bat                 ← Double-click this on Windows to run everything!
├── start.sh                  ← Like start.bat but for Mac/Linux
├── vercel.json               ← Tells Vercel how to deploy the frontend
└── render.yaml               ← Tells Render how to deploy the backend
```

---

## 6. How to Run This Project on Your Computer (Step-by-Step)

> ⚠️ **Important:** Follow every step in order. Don't skip any!

---

### 🔧 Step 1: Install Python

Python is the language the backend is written in.

1. Go to → **https://www.python.org/downloads/**
2. Click the big yellow **"Download Python"** button
3. Run the installer
4. ✅ **VERY IMPORTANT:** On the first screen of the installer, check the box that says **"Add Python to PATH"** before clicking Install!
5. Click **Install Now** and wait for it to finish

**How to check it worked:** Open a Terminal/Command Prompt and type:
```
python --version
```
You should see something like `Python 3.12.0` ✅

---

### 🔧 Step 2: Install Node.js

Node.js is needed to run the frontend (landing page).

1. Go to → **https://nodejs.org/**
2. Click the **LTS** (Long Term Support) version — the left button
3. Run the installer and click through with all defaults
4. Restart your computer after installing

**How to check it worked:**
```
node --version
```
You should see something like `v20.11.0` ✅

---

### 🔧 Step 3: Get a Free NASA API Key

The project needs a key to talk to NASA's servers.

1. Go to → **https://api.nasa.gov/**
2. Fill in the form (name, email) and click **"Signup"**
3. NASA will email you an API key — it looks like a random string of letters and numbers
4. Save this key somewhere safe — you'll need it in Step 5!

> 📝 If you just want to try it without signing up, use `DEMO_KEY` as the API key. It works but has stricter usage limits.

---

### 🔧 Step 4: Download/Unzip the Project

If you received a ZIP file:
1. Right-click the ZIP file → **Extract All**
2. Choose where to save it (e.g., your Desktop)
3. Open the extracted folder — you should see folders like `frontend`, `backend`, etc.

---

### 🔧 Step 5: Set Up the Backend Environment File

The backend needs a "secrets file" with your API keys.

1. Open the `backend` folder
2. Find the file named `.env.example`
3. Make a **copy** of it and rename the copy to `.env` (no `.example` at the end!)
4. Open the `.env` file with Notepad (right-click → Open with → Notepad)
5. Find the line that says `NASA_API_KEY=DEMO_KEY`
6. Replace `DEMO_KEY` with your actual NASA API key from Step 3
7. Save and close the file

---

### 🔧 Step 6: Set Up the Frontend Environment File

1. Open the `frontend` folder
2. Find the file named `.env` 
3. Open it with Notepad
4. Check that it contains: `VITE_CLERK_PUBLISHABLE_KEY=pk_test_...` (there should already be a key there)
5. If the file doesn't exist, create it with that one line

---

### 🔧 Step 7: The Easy Way — Double-Click to Start! (Windows)

If you're on Windows:

1. Go back to the main project folder (the one containing `frontend` and `backend`)
2. Find the file called **`start.bat`**
3. **Double-click it** — this automatically:
   - Installs all Python libraries
   - Starts the backend server
   - Starts the frontend server
   - Opens your browser to the app!

> ✅ Two black command windows will open — that's normal! They're the backend and frontend servers running. Don't close them.

---

### 🔧 Step 7 (Manual way — if start.bat doesn't work):

**Start the Backend:**

Open a Terminal/Command Prompt and type:
```bash
cd path\to\your\project\backend
pip install -r requirements.txt
python app.py
```
Leave this window open! You should see `Running on http://localhost:5000`

**Start the Frontend:**

Open a *second* Terminal window and type:
```bash
cd path\to\your\project\frontend
npm install
npm run dev
```
Or (simpler way):
```bash
cd path\to\your\project\frontend
python -m http.server 8080
```

---

### 🔧 Step 8: Open the App in Your Browser

Go to your browser and type:
- **Landing page:** `http://localhost:5173` (if using `npm run dev`) or `http://localhost:8080` (if using Python server)
- **Dashboard direct link:** `http://localhost:8080/dashboard.html`

> 🎉 That's it! You should see the ASTROSENTINEL landing page with the 3D Earth!

---

### ⚠️ Common Mistakes to Watch Out For

- **"python is not recognized"** → Python wasn't added to PATH. Uninstall and reinstall Python, making sure to check "Add Python to PATH"
- **"npm is not recognized"** → Node.js wasn't installed properly. Reinstall Node.js
- **Dashboard shows "UPLINK FAILED"** → The backend isn't running. Make sure the first terminal window (backend) is still open and shows no errors
- **Blank screen** → Try refreshing the browser. If still blank, check both terminal windows for error messages

---

## 7. How the App Works Behind the Scenes (The Flow)

Here's the journey from opening the app to seeing space weather data:

```
👤 YOU open the browser → visit the website
         ↓
🌍 Landing page loads with 3D Earth animation (no login needed)
         ↓
🔐 You click "Sign Up" or "Login" → Clerk handles authentication
         ↓
✅ Logged in! Click "Enter Dashboard"
         ↓
📄 Dashboard HTML page loads in your browser
         ↓
⚡ JavaScript files automatically start running:
   ├── api.js sends a request to the Python backend:
   │   "Hey, give me the last 30 days of NASA space weather data!"
   │
   └── Backend Python server (app.py) receives the request:
       ├── Checks: "Do I have this data cached already?"
       │   ├── YES → Returns cached data instantly (fast! ⚡)
       │   └── NO → Calls NASA's DONKI API:
       │             "NASA, give me space weather events for the last 30 days"
       │             ↓
       │             NASA responds with raw data (solar flares, CMEs, storms...)
       │             ↓
       │             data_processor.py cleans and normalizes the data
       │             ↓
       │             risk_classifier.py grades each event: LOW / MEDIUM / HIGH risk
       │             ↓
       │             InsightsGenerator creates summary text and statistics
       │             ↓
       │             Saves to Supabase cache for next time
       │             ↓
       │             Sends processed, organized data back to the browser
         ↓
📊 Browser receives data → JavaScript updates the dashboard:
   ├── charts.js draws the timeline chart
   ├── timeline.js builds the event log list
   ├── ops-feeds.js shows live Kp, solar wind from NOAA
   ├── ml-models.js fetches AI predictions and shows risk %
   └── planetary.js loads Earth photos from NASA EPIC
         ↓
🤖 AIRA chatbot is ready in the corner → you can ask questions!
         ↓
👀 You see a beautiful, live space weather dashboard!
```

---

## 8. If Something Goes Wrong (Common Issues & Fixes)

---

**🔴 Problem: "UPLINK FAILED" error on the dashboard**
> The backend server isn't running or crashed.
> **Fix:** Open a terminal, go to the `backend` folder, run `python app.py`. Check if there are any error messages in red.

---

**🔴 Problem: Dashboard shows "0" for everything / no data**
> Could be that NASA's API is temporarily down or your API key isn't working.
> **Fix:** Make sure your `backend/.env` file has `NASA_API_KEY=your_actual_key`. The app has demo data built-in as backup — if NASA is down, it should still show realistic sample data.

---

**🔴 Problem: Login/Sign up not working**
> The Clerk authentication key might be missing.
> **Fix:** Check that `frontend/.env` contains `VITE_CLERK_PUBLISHABLE_KEY=...`

---

**🔴 Problem: 3D Earth doesn't appear**
> Your browser might not support WebGL (the technology for 3D graphics).
> **Fix:** Try using Google Chrome or Microsoft Edge (latest version). Also make sure your graphics drivers are up to date.

---

**🔴 Problem: AIRA chatbot says "loading" forever**
> Puter.js (which powers AIRA) needs an internet connection and can sometimes take a minute to load.
> **Fix:** Wait 30 seconds and try sending a message again. Make sure you have internet.

---

**🔴 Problem: `pip install` fails with permission errors**
> Your computer's security settings are blocking the installation.
> **Fix:** Open your terminal "as Administrator" (right-click on the terminal icon and choose "Run as administrator") then try again.

---

**🔴 Problem: `npm install` fails**
> Sometimes the installation gets corrupted.
> **Fix:** Delete the `node_modules` folder inside `frontend/`, then run `npm install` again.

---

**🔴 Problem: Page loads but looks broken (no styles/colors)**
> The static server isn't configured right, or there's a path issue.
> **Fix:** If you're using `npm run dev`, always access the app at the exact address it shows in the terminal (usually `http://localhost:5173`). 

---

## 9. How to Present This Project to Someone 🎤

Here's a script you can use — memorize or adapt it in your own words:

---

**Opening line:**
> *"So let me show you something really cool — this is ASTROSENTINEL, a real-time space weather intelligence platform powered by NASA's own data."*

---

**What it is:**
> *"Think of it like a weather app, but instead of tracking rain and sunshine, it tracks dangerous events coming from the Sun — solar flares, geomagnetic storms, and solar plasma clouds called CMEs. These events can knock out GPS signals, disrupt satellite communications, and even damage power grids."*

---

**The problem it solves:**
> *"NASA publishes all this data publicly, but it's scattered, technical, and hard to understand. We built ASTROSENTINEL to bring all of it together in one beautiful, intuitive platform — and layer AI on top to help make sense of it."*

---

**The demo (walk through these):**
> *"Here's the landing page — notice the 3D Earth you can actually spin around, with satellites orbiting it. These two cards [point to them] show you live solar wind speed and the Kp Index — a measure of how active Earth's magnetic field is — and they update every few seconds.*

> *When you click to enter the dashboard — [enter dashboard] — this is where all the intelligence lives. This is what a NASA flight operations center might look like if it were redesigned today.*

> *[Point to stats] — these tiles show us 30 days of space weather at a glance: how many solar flares, CMEs, and storms happened. [Point to chart] — and this timeline chart shows the activity over time.*

> *[Point to ML section] — this is really cool — these two AI models are running predictions. This one is giving us a 24-hour probability that a solar flare will occur. This one is predicting the likelihood of satellite disruption. These aren't made up — they're based on real patterns from the data.*

> *And finally — [open AIRA] — meet AIRA, our built-in AI assistant. She can answer any question about space weather. You can even upload a space image and she'll analyze it.*"

---

**What makes it special:**
> *"The fascinating thing is that this data is actually useful. Airlines, satellite operators, GPS companies, power utilities — they all need to know about space weather events in advance. We've made that data not just accessible, but beautiful and intelligent."*

---

**Closing line:**
> *"ASTROSENTINEL proves that NASA-grade data doesn't have to be boring or confusing. With the right design and AI, we can make space intelligence something anyone can understand and use."*

---

## 10. Glossary — Words You Might Hear 📖

| Word | What It Means |
|------|---------------|
| **Solar Flare** | A sudden, intense burst of radiation from the Sun's surface — like a solar explosion. Happens in seconds to minutes. |
| **CME (Coronal Mass Ejection)** | A massive cloud of magnetized plasma shot out from the Sun. Takes 1-3 days to reach Earth if aimed at us. |
| **Geomagnetic Storm** | When a CME or solar wind hits Earth's magnetic field and disturbs it — can affect satellites, GPS, and power grids. |
| **SEP Event** | Solar Energetic Particle event — a burst of high-energy particles that can be dangerous to astronauts and satellites. |
| **Kp Index** | A 0-9 scale measuring how disturbed Earth's magnetic field is. 0-3 = quiet, 4-5 = active, 6+ = storm, 9 = extreme. |
| **Solar Wind** | A constant stream of charged particles blowing out from the Sun in all directions, like a solar breeze. Speed matters — 400 km/s is normal, 800+ km/s is fast. |
| **X-Ray Flux** | Measures the intensity of X-rays from the Sun. Higher = stronger flare. Classes go from A (tiny) → B → C → M → X (massive). |
| **DONKI** | NASA's official space weather database: "Database Of Notifications, Knowledge, Information." |
| **NOAA SWPC** | National Oceanic and Atmospheric Administration, Space Weather Prediction Center — the US government agency that monitors space weather 24/7. |
| **API** | Application Programming Interface — basically a set of rules that lets two computer systems talk to each other and share data. |
| **Machine Learning** | A type of artificial intelligence where the computer learns patterns from data to make predictions, without being explicitly programmed for each scenario. |
| **Flask** | A Python framework for building web servers — the backbone of the backend. |
| **React** | A JavaScript library for building user interfaces — powers the landing page. |
| **Frontend** | Everything the user sees and interacts with in the browser. |
| **Backend** | The invisible server-side code that processes data and talks to APIs. |
| **Cache** | Saved copies of data to avoid fetching the same thing repeatedly — makes the app faster. |
| **Supabase** | A cloud database service (think of it as Google Drive but for structured data). |
| **Vercel** | A cloud platform that hosts the frontend website. |
| **Render** | A cloud platform that hosts the Python backend server. |
| **AIRA** | The AI chatbot built into the dashboard — stands for "Adaptive Intelligent Response Assistant." |
| **Grok** | The AI model powering AIRA, made by xAI (Elon Musk's AI company). |
| **EPIC** | Earth Polychromatic Imaging Camera — NASA's camera on the DSCOVR satellite that takes full-disk photos of Earth from space. |
| **APOD** | Astronomy Picture of the Day — NASA's daily space photography feature. |
| **NEO** | Near-Earth Object — asteroids or comets that pass close to Earth. |
| **Uplink** | When the dashboard says "ESTABLISHING UPLINK" — it means it's connecting to and downloading data from the servers. |

---

✨ *You've got this, Tihaa! This guide was written with love to make sure you walk into any room and own it. ASTROSENTINEL is a genuinely impressive project, and you now know it inside and out.* 🚀🛸

---

*Document version: March 2026 | Created for Tihaa*
