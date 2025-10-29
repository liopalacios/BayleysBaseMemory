const { createBot, createProvider, createFlow, addKeyword } = require('@bot-whatsapp/bot')
//const { makeWASocket, useSingleFileAuthState } = require('@whiskeysockets/baileys');
const QRPortalWeb = require('@bot-whatsapp/portal')
const BaileysProvider = require('@bot-whatsapp/provider/baileys')
const MockAdapter = require('@bot-whatsapp/database/mock')
const { writeFileSync, readFileSync, existsSync } = require('fs')
const axios = require('axios')
//const { state, saveState } = useSingleFileAuthState('./auth_info.json');

/*
const sock = makeWASocket({
  auth: state,
  printQRInTerminal: true
});*/
// Configuración del almacenamiento de autenticación
const AUTH_FILE = './auth_info.json'
const getAuthData = () => existsSync(AUTH_FILE) ? JSON.parse(readFileSync(AUTH_FILE)) : null
const saveAuthData = (data) => { 
    if (!existsSync(AUTH_FILE)) {
        writeFileSync(AUTH_FILE, JSON.stringify(data, null, 2))
    }
}

let botJid;

/*sock.ev.on('connection.update', (update) => {
  if (update.qr) {
    console.log('Escanee el código QR');
  }
  
  if (update.connection === 'open') {
    botJid = sock.user.id; // JID del bot
    console.log('Bot conectado como:', botJid);
  }
});*/


let botNumberGlobal;
// 🔽 Configuración crítica para grupos (NUEVO)
const providerConfig = {
    auth: {
        creds: getAuthData()?.creds || {},
        keys: getAuthData()?.keys || {}
    },
    authTimeoutMs: 60000,
    markOnlineOnConnect: true,
    syncFullHistory: true,
    linkPreviewImageThumbnailWidth: 1920,
    getMessage: async () => ({}),
    shouldIgnoreJid: (jid) => jid === 'status@broadcast',
    shouldSyncHistoryMessage: () => true  // <-- Necesario para grupos
}

const flowGenerarReporte = addKeyword(['reporte', 'genera reporte']).addAnswer(
    async (ctx, { flowDynamic }) => {
        console.log(JSON.stringify(ctx, null, 2))
        const isGroup = ctx?.key?.remoteJid?.endsWith('@g.us')
        const mentions = ctx?.message?.extendedTextMessage?.contextInfo?.mentionedJid || []
        const sender = ctx?.key?.participant || ctx?.key?.remoteJid
        const mentionsBot = mentions.includes(sender)
        console.log('isGroup:');
        // Normaliza JIDs para comparación precisa
        const normalizedMentions = mentions.map(jid => jid.split('@')[0]);
        const mencionado = normalizedMentions.includes(botNumberGlobal.split('@')[0]);

        if (isGroup && mencionado) {
            await flowDynamic('📊 Generando reporte, dame un momento...')

            try {
                const response = await axios.get('http://localhost:5000/reporte') // Ajusta el puerto y ruta a tu API Python

                // Si quieres enviar el archivo luego:
                // const buffer = await axios.get(response.data.url, { responseType: 'arraybuffer' })

                await flowDynamic('✅ Reporte generado. Aquí está el archivo:\n' + response.data.url)
            } catch (error) {
                console.error(error)
                await flowDynamic('❌ Error generando el reporte')
            }
        } else {
            await flowDynamic('👉 Para generar el reporte, menciona al bot y escribe "genera reporte"')
        }
    }
)
const flowMencion = addKeyword('') // 🔍 Escucha cualquier mensaje
    .addAction(async (ctx, { gotoFlow, endFlow }) => {
        console.log("JSON.stringify(ctx, null, 2)")
        console.log(JSON.stringify(ctx, null, 2))
        const isGroup = ctx?.key?.remoteJid?.includes('@g.us');
        const mentions = ctx?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const messageText = ctx.message?.extendedTextMessage?.text || ctx.message?.conversation || '';
        console.log("MENSAJE WHATSSAP")
        console.log(messageText);
        // Verifica si el bot fue mencionado
        const mencionado = mentions.some(jid => jid === botNumberGlobal); //mentions.includes(botNumberGlobal);

        if (isGroup && mencionado) {

            return gotoFlow(flowGenerarReporte); // ➡️ Redirige al flujo de reporte
        }
        return endFlow(); // 🛑 No hace nada si no es una mención válida
    });

const flowPrincipal = addKeyword(['hola', 'ole', 'alo'])
    .addAnswer('🙌 Hola bienvenido a este *Chatbot*')
    .addAnswer(
        [
            'te comparto los siguientes links de interes sobre el proyecto',
            '👉 *doc* para ver la documentación',
            '👉 *gracias*  para ver la lista de videos',
            '👉 *discord* unirte al discord',
        ],
        null,
        null,
        [flowGenerarReporte]
    )

const main = async () => {
    const adapterDB = new MockAdapter()
    const adapterFlow = createFlow([
        flowMencion,       
        flowPrincipal,
        flowGenerarReporte // 👈 Añades aquí tu nuevo flujo
    ])
    const adapterProvider = createProvider(BaileysProvider, {
        logLevel: 'debug',
        authTimeout: 120,
        version: [2, 5304, 1],  // Última versión estable de WhatsApp
        ...providerConfig,
        onAuthUpdate: (authData) => saveAuthData(authData) 
    })

    createBot({
        flow: adapterFlow,
        provider: adapterProvider,
        database: adapterDB,
        onStart: async (ctx) => {
            botNumberGlobal = `${ctx.provider.phoneNumber}@s.whatsapp.net`
            console.log(`🤖 Bot conectado como: ${botNumberGlobal}`)
        }
    })

    QRPortalWeb()
}

main()
