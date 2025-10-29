const express = require('express');
const { startBot, getSock } = require('./app');
const app = express();
app.use(express.json());
// Iniciar el bot
startBot().then(() => {
    console.log('🤖 Bot WhatsApp listo');
    // Endpoint para recibir alertas
    app.post('/alerta-sonarqube', async (req, res) => {
        const sock = getSock();
        const { mensaje } = req.body;
        const grupoObjetivo = '120363164699302767@g.us';
        if (!mensaje) {
            return res.status(400).json({ error: 'Falta el campo mensaje' });
        }
        console.log('Recibida alerta desde SonarQube:', mensaje);
        try {
            await sock.groupMetadata(grupoObjetivo); // fuerza lectura
            await sock.sendPresenceUpdate('available', grupoObjetivo); // presencia
            await sock.sendMessage(grupoObjetivo, {
                text: mensaje
            }, { timeoutMs: 10000 });
            return res.status(200).json({ success: true });
        } catch (error) {
            console.error('❌ Error al enviar mensaje al grupo:', error);
            return res.status(500).json({ error: 'No se pudo enviar el mensaje' });
        }
    });
    app.listen(3000, () => {
        console.log('🚀 Servidor Express iniciado en http://localhost:3000');
    });
});