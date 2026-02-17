# Telegram Alarm App

Wake up when you get a Telegram message! This web app monitors your Telegram account and plays a loud alarm sound when new messages arrive.

## Features

- 🔔 Loud iPhone-style alarm sound that loops until you stop it
- 📱 Monitor any Telegram channel, group, or chat (no admin access needed)
- 🌐 Works in any web browser (Safari, Chrome, Firefox, etc.)
- 🔒 Secure: Uses official Telegram User API (MTProto)
- 🆓 Completely free and open source

## Quick Deploy to Render.com (Free)

Click this button to deploy your own instance:

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/YOUR_USERNAME/telegram-alarm-app)

**Note:** You'll need to replace `YOUR_USERNAME` with your actual GitHub username after uploading this repo.

## Manual Deployment

### Prerequisites

- Node.js 18 or higher
- npm or pnpm

### Installation

1. Clone this repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/telegram-alarm-app.git
   cd telegram-alarm-app
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the server:
   ```bash
   npm start
   ```

4. Open your browser and go to `http://localhost:3000`

### Environment Variables

- `PORT` - Server port (default: 3000)

## How to Use

1. **Get Telegram API Credentials**
   - Go to https://my.telegram.org/apps
   - Log in with your phone number
   - Click "API development tools"
   - Create an app (any name works)
   - Copy your API ID and API Hash

2. **Open the App**
   - Navigate to your deployed URL or `http://localhost:3000`
   - Click "Login to Telegram"

3. **Login**
   - Enter your API ID and API Hash
   - Enter your phone number with country code (e.g., +1234567890)
   - Enter the verification code sent to your Telegram app
   - If you have 2FA enabled, enter your password

4. **Choose Channels**
   - Select "All Messages" to monitor everything
   - Or select "Selected Only" and pick specific chats

5. **Keep the Page Open**
   - Leave the browser tab open for the alarm to work
   - Turn your volume up
   - The alarm will ring when a new message arrives

## Deployment Options

### Render.com (Recommended - Free)

1. Fork this repository to your GitHub account
2. Sign up for a free account at https://render.com
3. Click "New Web Service"
4. Connect your GitHub repository
5. Use these settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
6. Click "Create Web Service"
7. Your app will be live at `https://your-app-name.onrender.com`

### Railway.app (Free Tier Available)

1. Fork this repository
2. Sign up at https://railway.app
3. Click "New Project" → "Deploy from GitHub repo"
4. Select your forked repository
5. Railway will auto-detect and deploy

### Fly.io (Free Tier Available)

1. Install the Fly CLI: `curl -L https://fly.io/install.sh | sh`
2. Run `fly launch` in the project directory
3. Follow the prompts
4. Deploy with `fly deploy`

## Technical Details

- **Frontend:** Vanilla HTML/CSS/JavaScript (no framework)
- **Backend:** Node.js + Express
- **Telegram Integration:** GramJS (official Telegram client library)
- **Architecture:** Single-page application with REST API

## Security Notes

- Your Telegram credentials are stored locally in your browser's localStorage
- The session string is encrypted by Telegram's MTProto protocol
- No data is sent to any third-party servers
- The app only connects to official Telegram servers

## Troubleshooting

**Alarm doesn't ring:**
- Make sure the browser tab is open and active
- Check your device volume
- Ensure you granted audio playback permissions

**Connection issues:**
- Verify your API ID and API Hash are correct
- Check your internet connection
- Try disconnecting and logging in again

**Server goes to sleep (Render.com free tier):**
- Free tier servers sleep after 15 minutes of inactivity
- The app pings itself every minute to stay awake while monitoring
- As long as the page is open, the server stays active

## License

MIT License - feel free to use and modify as you wish!

## Credits

Built with ❤️ for people who need a reliable wake-up alarm for important Telegram messages.
