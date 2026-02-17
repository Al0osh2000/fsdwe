import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { TelegramClient, Api } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { NewMessage } from "telegram/events/index.js";
import { computeCheck } from "telegram/Password.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ===================== TELEGRAM SERVICE =====================

let telegramSession = null;

async function initClient(apiId, apiHash, savedSession) {
  try {
    if (telegramSession?.client) {
      try { await telegramSession.client.disconnect(); } catch {}
    }

    const session = new StringSession(savedSession || "");
    const client = new TelegramClient(session, apiId, apiHash, {
      connectionRetries: 5,
    });

    await client.connect();

    telegramSession = {
      client,
      session,
      apiId,
      apiHash,
      isConnected: true,
      monitoredChatIds: [],
      lastAlarmMessage: null,
      hasNewAlarm: false,
    };

    const authorized = await client.checkAuthorization();
    if (authorized) {
      console.log("[Telegram] Already authorized with saved session");
    }

    return { success: true };
  } catch (error) {
    console.error("[Telegram] Init failed:", error);
    return { success: false, error: error.message || "Failed to initialize" };
  }
}

async function sendCode(phoneNumber) {
  if (!telegramSession?.client) {
    return { success: false, error: "Client not initialized" };
  }

  try {
    const result = await telegramSession.client.sendCode(
      { apiId: telegramSession.apiId, apiHash: telegramSession.apiHash },
      phoneNumber
    );

    telegramSession.phoneNumber = phoneNumber;
    telegramSession.phoneCodeHash = result.phoneCodeHash;

    console.log("[Telegram] Code sent to", phoneNumber);
    return { success: true, phoneCodeHash: result.phoneCodeHash };
  } catch (error) {
    console.error("[Telegram] Send code failed:", error);
    return { success: false, error: error.message || "Failed to send code" };
  }
}

async function verifyCode(code, password) {
  if (!telegramSession?.client || !telegramSession.phoneNumber || !telegramSession.phoneCodeHash) {
    return { success: false, error: "No pending verification" };
  }

  try {
    await telegramSession.client.invoke(
      new Api.auth.SignIn({
        phoneNumber: telegramSession.phoneNumber,
        phoneCodeHash: telegramSession.phoneCodeHash,
        phoneCode: code,
      })
    );

    const sessionString = telegramSession.session.save();
    console.log("[Telegram] Authenticated successfully");
    return { success: true, sessionString };
  } catch (error) {
    if (error.errorMessage === "SESSION_PASSWORD_NEEDED") {
      if (!password) {
        return { success: false, error: "2FA_REQUIRED" };
      }

      try {
        const passwordResult = await telegramSession.client.invoke(
          new Api.account.GetPassword()
        );
        const inputPassword = await computeCheck(passwordResult, password);
        await telegramSession.client.invoke(
          new Api.auth.CheckPassword({ password: inputPassword })
        );

        const sessionString = telegramSession.session.save();
        console.log("[Telegram] Authenticated with 2FA");
        return { success: true, sessionString };
      } catch (e) {
        return { success: false, error: e.message || "2FA verification failed" };
      }
    }

    console.error("[Telegram] Verify code failed:", error);
    return { success: false, error: error.message || "Invalid code" };
  }
}

async function getDialogs() {
  if (!telegramSession?.client) {
    return { success: false, error: "Client not initialized" };
  }

  try {
    const dialogs = await telegramSession.client.getDialogs({ limit: 200 });

    const dialogInfos = dialogs
      .filter((d) => d.entity)
      .map((d) => {
        const entity = d.entity;
        let type = "unknown";
        let username;

        if (entity instanceof Api.Channel) {
          type = entity.megagroup ? "group" : "channel";
          username = entity.username || undefined;
        } else if (entity instanceof Api.Chat) {
          type = "group";
        } else if (entity instanceof Api.User) {
          type = "user";
          username = entity.username || undefined;
        }

        return {
          id: d.id?.toString() || "",
          title: d.title || "Unknown",
          type,
          username,
          unreadCount: d.unreadCount || 0,
        };
      })
      .filter((d) => d.id !== "");

    console.log("[Telegram] Found", dialogInfos.length, "dialogs");
    return { success: true, dialogs: dialogInfos };
  } catch (error) {
    console.error("[Telegram] Get dialogs failed:", error);
    return { success: false, error: error.message || "Failed to get dialogs" };
  }
}

async function messageHandler(event) {
  if (!telegramSession) return;

  const message = event.message;
  const chat = await message.getChat();
  const sender = await message.getSender();

  let chatTitle = "Unknown";
  let chatId = "";

  if (chat) {
    if (chat instanceof Api.Channel || chat instanceof Api.Chat) {
      chatTitle = chat.title || "Unknown";
    } else if (chat instanceof Api.User) {
      chatTitle = [chat.firstName, chat.lastName].filter(Boolean).join(" ") || "Unknown";
    }
    chatId = chat.id?.toString() || "";
  }

  let senderName = "Unknown";
  if (sender) {
    if (sender instanceof Api.User) {
      senderName = [sender.firstName, sender.lastName].filter(Boolean).join(" ") || "Unknown";
    } else if (sender instanceof Api.Channel || sender instanceof Api.Chat) {
      senderName = sender.title || "Unknown";
    }
  }

  telegramSession.lastAlarmMessage = {
    chatId,
    chatTitle,
    senderName,
    text: message.text || "",
    date: message.date || Math.floor(Date.now() / 1000),
  };
  telegramSession.hasNewAlarm = true;

  console.log(
    `[Telegram] NEW MESSAGE from "${senderName}" in "${chatTitle}": ${(message.text || "").substring(0, 50)}`
  );
}

async function startMonitoring(chatIds) {
  if (!telegramSession?.client) {
    return { success: false, error: "Client not initialized" };
  }

  try {
    telegramSession.client.removeEventHandler(messageHandler, new NewMessage({}));

    telegramSession.monitoredChatIds = chatIds;
    telegramSession.hasNewAlarm = false;
    telegramSession.lastAlarmMessage = null;

    if (chatIds.length === 0) {
      telegramSession.client.addEventHandler(messageHandler, new NewMessage({}));
    } else {
      const chatIdNums = chatIds.map((id) => BigInt(id));
      telegramSession.client.addEventHandler(
        messageHandler,
        new NewMessage({ chats: chatIdNums })
      );
    }

    console.log(
      "[Telegram] Monitoring started for",
      chatIds.length === 0 ? "all chats" : `${chatIds.length} chats`
    );
    return { success: true };
  } catch (error) {
    console.error("[Telegram] Start monitoring failed:", error);
    return { success: false, error: error.message || "Failed to start monitoring" };
  }
}

function checkAlarm() {
  if (!telegramSession) {
    return { hasAlarm: false, message: null };
  }

  if (telegramSession.hasNewAlarm) {
    telegramSession.hasNewAlarm = false;
    return { hasAlarm: true, message: telegramSession.lastAlarmMessage };
  }

  return { hasAlarm: false, message: null };
}

function stopMonitoring() {
  if (telegramSession?.client) {
    telegramSession.client.removeEventHandler(messageHandler, new NewMessage({}));
    telegramSession.monitoredChatIds = [];
    console.log("[Telegram] Monitoring stopped");
  }
}

async function getStatus() {
  if (!telegramSession?.client) {
    return { initialized: false, authorized: false, monitoring: false, monitoredCount: 0 };
  }

  let authorized = false;
  try {
    authorized = await telegramSession.client.checkAuthorization();
  } catch {
    authorized = false;
  }

  return {
    initialized: true,
    authorized,
    monitoring: true,
    monitoredCount: telegramSession.monitoredChatIds.length,
  };
}

async function disconnect() {
  if (telegramSession?.client) {
    try {
      telegramSession.client.removeEventHandler(messageHandler, new NewMessage({}));
      await telegramSession.client.disconnect();
    } catch {}
    telegramSession = null;
    console.log("[Telegram] Disconnected");
  }
}

// ===================== EXPRESS SERVER =====================

const app = express();
const server = createServer(app);

app.use(express.json({ limit: "10mb" }));

// CORS
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  if (req.method === "OPTIONS") {
    res.sendStatus(200);
    return;
  }
  next();
});

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});

// ---- Telegram API Routes ----

app.post("/api/telegram/init", async (req, res) => {
  const { apiId, apiHash, savedSession } = req.body;
  const result = await initClient(apiId, apiHash, savedSession);
  res.json(result);
});

app.post("/api/telegram/sendCode", async (req, res) => {
  const { phoneNumber } = req.body;
  const result = await sendCode(phoneNumber);
  res.json(result);
});

app.post("/api/telegram/verifyCode", async (req, res) => {
  const { code, password } = req.body;
  const result = await verifyCode(code, password);
  res.json(result);
});

app.get("/api/telegram/dialogs", async (_req, res) => {
  const result = await getDialogs();
  res.json(result);
});

app.post("/api/telegram/startMonitoring", async (req, res) => {
  const { chatIds } = req.body;
  const result = await startMonitoring(chatIds || []);
  res.json(result);
});

app.get("/api/telegram/checkAlarm", (_req, res) => {
  const result = checkAlarm();
  res.json(result);
});

app.post("/api/telegram/stopMonitoring", (_req, res) => {
  stopMonitoring();
  res.json({ success: true });
});

app.get("/api/telegram/status", async (_req, res) => {
  const result = await getStatus();
  res.json(result);
});

app.post("/api/telegram/disconnect", async (_req, res) => {
  await disconnect();
  res.json({ success: true });
});

// Serve static web files
app.use(express.static(path.join(__dirname, "public")));

// SPA fallback - serve index.html for all non-API routes
app.get("*", (req, res) => {
  if (!req.path.startsWith("/api/")) {
    res.sendFile(path.join(__dirname, "public", "index.html"));
  } else {
    res.status(404).json({ error: "Not found" });
  }
});

const port = parseInt(process.env.PORT || "3000");
server.listen(port, "0.0.0.0", () => {
  console.log(`[Server] Telegram Alarm app running on port ${port}`);
  console.log(`[Server] Open http://localhost:${port} in your browser`);
});
