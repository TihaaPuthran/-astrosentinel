# 🚀 NASA Satellite Pro - Setup Guide for Tiha

## Welcome, Tihaa! 👋

Hello Tihaa! This project has been created and shared especially for you. NASA Satellite Pro is an interactive space weather dashboard that brings you real-time data from NASA's APIs, including stunning astronomy pictures, Mars rover photos, asteroid tracking, and Earth imagery from space.

This guide will walk you through everything you need to get the application up and running on your computer. Don't worry if you're not a developer – just follow each step carefully, and you'll be exploring space data in no time!

---

## 📋 Prerequisites

Before you begin, make sure you have the following installed on your computer:

### Required Software

| Software | Version | Purpose | Download Link |
|----------|---------|---------|---------------|
| **Python** | 3.8 or higher | Runs the backend server | [python.org/downloads](https://www.python.org/downloads/) |
| **Web Browser** | Any modern browser | Displays the application | Chrome, Firefox, Edge, Safari |

### Optional Software

| Software | Purpose |
|----------|---------|
| **Node.js** | Only needed if you want to run a development server (not required for normal use) |

### How to Check if Python is Installed

1. Open your command prompt (Windows) or terminal (Mac/Linux)
2. Type the following command and press Enter:

   ```bash
   python --version
   ```

   or

   ```bash
   python3 --version
   ```

3. You should see something like `Python 3.10.x` or higher

If Python is not installed, download it from [python.org](https://www.python.org/downloads/) and follow the installation instructions for your operating system.

---

## 📦 Step-by-Step Setup Instructions

### Step 1: Extract the Zip File

1. Locate the downloaded `NasaSatPro.zip` file (or similar name)
2. **Windows**: Right-click → "Extract All" → Choose a location
3. **Mac**: Double-click the zip file to extract automatically
4. **Linux**: Right-click → "Extract Here" or use `unzip NasaSatPro.zip`

Remember the folder location where you extracted the files!

### Step 2: Open a Terminal/Command Prompt

- **Windows**: Press `Win + R`, type `cmd`, and press Enter
- **Mac**: Press `Cmd + Space`, type `Terminal`, and press Enter
- **Linux**: Press `Ctrl + Alt + T`

Navigate to your extracted project folder:

```bash
cd path/to/NasaSatPro
```

### Step 3: Create a Virtual Environment (Recommended)

A virtual environment keeps this project's dependencies separate from other Python projects on your computer.

**Windows:**

```bash
python -m venv venv
venv\Scripts\activate
```

**Mac/Linux:**

```bash
python3 -m venv venv
source venv/bin/activate
```

You'll know it's activated when you see `(venv)` at the beginning of your command prompt.

### Step 4: Install Python Dependencies

With your virtual environment activated, install the required packages:

```bash
pip install -r backend/requirements.txt
```

This will install:

- Flask (web framework)
- Flask-CORS (cross-origin support)
- Requests (API calls)
- Python-dotenv (environment variables)
- Flask-Caching (data caching)
- Flask-Limiter (rate limiting)
- Marshmallow (data validation)

### Step 5: Configure Your Environment File

1. Navigate to the `backend` folder
2. Make a copy of `.env.example` and rename it to `.env`
3. Open `.env` in a text editor (Notepad, TextEdit, or any code editor)

**Windows Command:**

```bash
copy backend\.env.example backend\.env
```

**Mac/Linux Command:**

```bash
cp backend/.env.example backend/.env
```

### Step 6: Get Your NASA API Key

The application needs a NASA API key to fetch real space data. Here's how to get one:

1. Visit **[https://api.nasa.gov/](https://api.nasa.gov/)**
2. Click on "Generate API Key" or fill out the sign-up form
3. Enter your:
   - First Name
   - Last Name
   - Email Address
4. Check the box to agree to the terms
5. Click "Sign Up"
6. Check your email – you'll receive your API key shortly!

**Important:** Copy your API key from the email and keep it safe. It looks like a long string of random characters.

### Step 7: Add Your API Key to the .env File

Open the `.env` file you created in Step 5 and replace `DEMO_KEY` with your actual NASA API key:

```env
# NASA API Configuration
NASA_API_KEY=your_actual_api_key_here

# Flask Environment
FLASK_ENV=development

# CORS Origins
CORS_ORIGINS=http://localhost:8080
```

Save and close the file.

> **Note:** The `DEMO_KEY` works for testing but has strict rate limits. Your personal key will have much higher limits!

### Step 8: Run the Application

Now you're ready to launch the application!

**Windows:**
Simply double-click the `start.bat` file in the project folder, or run:

```bash
start.bat
```

**Mac/Linux:**
Open terminal in the project folder and run:

```bash
chmod +x start.sh
./start.sh
```

The script will:

1. Start the Flask backend server (on port 5000)
2. Start a simple HTTP server for the frontend (on port 8080)
3. Automatically open your browser to the application

### Step 9: Explore

Once the application loads, you'll see the NASA Satellite Pro dashboard with:

- 🌌 Astronomy Picture of the Day (APOD)
- 🔴 Mars Rover Photos
- ☄️ Near-Earth Object (Asteroid) Tracking
- 🌍 Earth EPIC Images
- 📊 Space Weather Data

---

## 🔧 Troubleshooting

### Port Already in Use (5000 or 8000)

**Problem:** You see an error like "Address already in use" or "Port 5000 is already in use"

**Solution:**

1. Find what's using the port:
   - **Windows:**

     ```bash
     netstat -ano | findstr :5000
     taskkill /PID <PID> /F
     ```

   - **Mac/Linux:**

     ```bash
     lsof -i :5000
     kill -9 <PID>
     ```

2. Or change the port in `backend/app.py` by modifying the `app.run()` line

### Python Not Found Error

**Problem:** You see "'python' is not recognized as an internal or external command"

**Solution:**

1. Make sure Python is installed
2. On Windows, check "Add Python to PATH" during installation
3. Try using `python3` instead of `python`
4. Restart your terminal/command prompt after installing Python

### Module Not Found Errors

**Problem:** You see errors like "ModuleNotFoundError: No module named 'flask'"

**Solution:**

1. Make sure your virtual environment is activated (you should see `(venv)` in your prompt)
2. Reinstall dependencies:

   ```bash
   pip install -r backend/requirements.txt
   ```

3. If still failing, try:

   ```bash
   pip install --upgrade pip
   pip install flask flask-cors requests python-dotenv flask-caching flask-limiter marshmallow
   ```

### API Key Issues

**Problem:** You see "Invalid API key" or "Rate limit exceeded"

**Solution:**

1. Double-check your API key in the `.env` file (no extra spaces!)
2. Make sure you copied the entire key from your email
3. Wait a few minutes if you just signed up – keys may take time to activate
4. The `DEMO_KEY` has hourly limits – use your personal key for better access

### Virtual Environment Issues on Windows

**Problem:** You see "cannot be loaded because running scripts is disabled on this system"

**Solution:**

1. Open PowerShell as Administrator
2. Run:

   ```powershell
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
   ```

3. Close and reopen your terminal, then try activating again

### Permission Denied Errors (Mac/Linux)

**Problem:** You see "Permission denied" when running `start.sh`

**Solution:**
Make the script executable:

```bash
chmod +x start.sh
./start.sh
```

### Browser Doesn't Open Automatically

**Problem:** The application starts but the browser doesn't open

**Solution:**
Manually open your browser and go to:

```
http://localhost:8080
```

### Application Loads But Shows Errors

**Problem:** The page loads but displays error messages

**Solution:**

1. Check that the backend is running (you should see Flask output in the terminal)
2. Verify your API key is correct in `.env`
3. Check the browser's developer console (F12) for specific errors
4. Make sure you have an active internet connection

---

## 📁 Project Structure Overview

Here's a quick overview of the key folders and files:

```
NasaSatPro/
├── 📁 backend/                 # Python Flask backend
│   ├── 📄 app.py              # Main application server
│   ├── 📄 config.py           # Configuration settings
│   ├── 📄 requirements.txt    # Python dependencies
│   ├── 📄 .env                # Your API keys (create from .env.example)
│   ├── 📄 .env.example        # Template for environment variables
│   ├── 📁 services/           # API clients for NASA, NOAA, etc.
│   └── 📁 utils/              # Helper functions and utilities
│
├── 📁 frontend/               # Web interface
│   ├── 📄 index.html          # Main HTML page
│   ├── 📁 css/                # Styling
│   │   └── 📄 style.css
│   └── 📁 js/                 # JavaScript files
│       ├── 📄 app.js          # Main application logic
│       ├── 📄 api.js          # API communication
│       ├── 📄 charts.js       # Data visualization
│       └── 📄 ...             # Other feature modules
│
├── 📄 start.bat               # Windows startup script
├── 📄 start.sh                # Mac/Linux startup script
├── 📄 README.md               # Project documentation
└── 📄 SETUP_GUIDE_FOR_TIHA.md # This guide!
```

### Key Files Explained

| File/Folder | Purpose |
|-------------|---------|
| `backend/app.py` | The main server that handles API requests and serves data |
| `backend/.env` | Contains your NASA API key (keep this private!) |
| `backend/requirements.txt` | List of Python packages needed |
| `frontend/index.html` | The main web page you see in the browser |
| `frontend/js/` | JavaScript files that make the dashboard interactive |
| `start.bat` / `start.sh` | Convenience scripts to launch everything at once |

---

## 📞 Need Help?

If you encounter any issues not covered in this guide, don't hesitate to reach out!

Here are some additional resources:

- **NASA API Documentation:** [https://api.nasa.gov/](https://api.nasa.gov/)
- **Python Documentation:** [https://docs.python.org/](https://docs.python.org/)
- **Flask Documentation:** [https://flask.palletsprojects.com/](https://flask.palletsprojects.com/)

---

## 🎉 You're All Set

Congratulations, Tiha! You now have everything you need to run NASA Satellite Pro. Enjoy exploring the wonders of space through real NASA data!

**Happy stargazing! 🌟**

---

*This guide was created especially for you. If you have any questions or run into any issues, feel free to ask!*
