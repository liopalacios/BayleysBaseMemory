const { default: makeWASocket, useSingleFileAuthState, DisconnectReason } = require("@bot-whatsapp/provider/baileys");
const { Boom } = require("@hapi/boom");
const fs = require("fs");
const axios = require("axios");

const { state, saveState } = useSingleFileAuthState("./auth_info.json");

async function startBot() {
  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: true,
  });

  sock.ev.on("creds.update", saveState);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "close") {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log("connection closed due to", lastDisconnect.error, ", reconnecting", shouldReconnect);
      if (shouldReconnect) startBot();
    } else if (connection === "open") {
      console.log("🟢 Bot conectado correctamente a WhatsApp.");
    }
  });

  // 🔔 Escuchar mensajes
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    const msg = messages[0];

    if (!msg.message) return;

    const from = msg.key.remoteJid;
    const messageContent = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";

    const isGroup = from.endsWith("@g.us");
    const mentionedJidList = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    const myBotJid = sock.user.id.split(":")[0] + "@s.whatsapp.net";

    // Si te mencionan en un grupo con la palabra "reporte"
    if (isGroup && mentionedJidList.includes(myBotJid) && messageContent.toLowerCase().includes("reporte")) {
      console.log("🟡 Solicitud de reporte detectada en grupo");

      try {
        // 👉 Llama a tu API Python
        const response = await axios.get("http://localhost:8000/api/generar-reporte"); // cambia al puerto real
        const filePath = response.data.ruta_excel; // asumimos que tu API devuelve algo como: { ruta_excel: "informe_componentes_12.xlsx" }

        // 📤 Enviar el archivo al grupo
        await sock.sendMessage(from, {
          document: fs.readFileSync(filePath),
          mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          fileName: "informe_componentes_12.xlsx",
          caption: "📊 Aquí tienes el reporte solicitado."
        });

      } catch (err) {
        console.error("Error al obtener el reporte:", err);
        await sock.sendMessage(from, { text: "❌ Hubo un error al generar el reporte." });
      }
    }
  });
}

startBot();
