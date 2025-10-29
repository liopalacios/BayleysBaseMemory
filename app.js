global.crypto = require('crypto');
const crypto = require('crypto');
const Boom = require('@hapi/boom');
const { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const BaileysProvider = require('@bot-whatsapp/provider/baileys')
const MockAdapter = require('@bot-whatsapp/database/mock')
const axios = require('axios')

let sockGlobal = null;

async function startBot() {
    const { version } = await fetchLatestBaileysVersion();
    const { state, saveCreds } = await useMultiFileAuthState('./auth_info.json');
    const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: true,
    });
    sockGlobal = sock;
    // Guarda el estado si cambia
    sock.ev.on('creds.update', saveCreds);

    // Capturar mensajes entrantes
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        const grupoObjetivo = "120363164699302767@g.us";
        const miId = "51922546925@whatsapp.net";
        try {
            const msg = messages[0];

        if (!msg.message || msg.key.fromMe) return; // Ignorar si el mensaje no tiene contenido o es enviado por el bot

        const isGroup = msg.key.remoteJid.endsWith('@g.us');
        const sender = isGroup ? msg.key.participant : msg.key.remoteJid;
        const messageContent = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '[otro tipo de mensaje]';

        // Mostrar información
        console.log(`\n🔹 Tipo: ${isGroup ? 'GRUPO' : 'PRIVADO'}`);
        console.log(`👤 Emisor: ${sender}`);
        console.log(`💬 Mensaje: ${messageContent}`);
        console.log(`📍 Enviado en: ${msg.key.remoteJid}`);

        if ( sender !== grupoObjetivo) return;

        const menciones = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const meMencionaron = menciones.includes(miId);
        const contieneReporte = texto.toLowerCase().includes("reporte");

        if (meMencionaron && contieneReporte) {
            try {
                // 1. Solicitar el reporte al backend
                const response = await axios.get("http://localhost:8000/reporte", {
                responseType: "arraybuffer", // Esperamos un archivo binario
                });
        
                // 2. Generar nombre con fecha
                const ahora = new Date();
                const nombreArchivo = `reporte_${format(ahora, "yyyyMMddHHmm")}.xlsx`;
        
                // 3. Guardar archivo localmente (opcional, puedes omitir si quieres enviar directamente desde buffer)
                writeFileSync(nombreArchivo, response.data);
        
                // 4. Enviar archivo al grupo como respuesta al mensaje
                await sock.sendMessage(
                grupoObjetivo,
                {
                    document: response.data,
                    mimetype:
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    fileName: nombreArchivo,
                    caption: "Aquí tienes el reporte de Sonarqube 📄",
                },
                { quoted: msg } // <- Responder directamente al mensaje
                );
            } catch (error) {
                console.error("❌ Error al generar o enviar el reporte:", error);
            }
        }
        }catch (error) { 
            console.error('�� Error al procesar el mensaje:', error);

        }
        

        // Aquí puedes aplicar lógica extra, por ejemplo:
        // - verificar si el grupo es permitido
        // - responder, guardar mensaje en BD, etc.
    });

    // Manejar desconexiones
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error = Boom.badImplementation(lastDisconnect?.error))?.output?.statusCode !== DisconnectReason.loggedOut;

            console.log('⚠️ Conexión cerrada. Reconectando...', shouldReconnect);
            if (shouldReconnect) {
                startBot();
            }
        } else if (connection === 'open') {
            console.log('✅ Bot conectado a WhatsApp');
        }
    });
    return sock;
}

module.exports = {
    startBot,
    getSock: () => sockGlobal
};