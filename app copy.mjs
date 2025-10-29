import baileys from '@whiskeysockets/baileys';
import P from 'pino';
import { Boom } from '@hapi/boom';

const {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = baileys;

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info');

  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: P({ level: 'silent' }),
    printQRInTerminal: true,
    auth: state,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message) return;

    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    console.log(`Mensaje recibido: ${text}`);
  });
}

startBot();