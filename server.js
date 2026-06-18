const express = require('express');
const fetch = require('node-fetch');
const path = require('path');
const app = express();

// Configuración de CORS
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    if (req.method === 'OPTIONS') return res.status(200).end();
    next();
});

app.use(express.json());

// Permite a Express leer y enviar index.html, CSS y JS al navegador
app.use(express.static(__dirname));

// Ruta raíz para servir la interfaz
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Proxy para conectar con n8n de forma segura
app.post('/generar-con-ia', async (req, res) => {
    const N8N_URL = process.env.N8N_URL || 'http://host.docker.internal:5678';
    
    try {
        const n8nRes = await fetch(`${N8N_URL}/webhook-test/generar-con-ia`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body)
        });
        const data = await n8nRes.json();
        res.json(data);
    } catch (err) {
        console.error("Error de conexión con n8n:", err);
        res.status(500).json({ error: "No se pudo conectar con el motor de n8n" });
    }
});

// Se mantiene '0.0.0.0' internamente para Docker, pero limpiamos la salida de la terminal
app.listen(5000, '0.0.0.0', () => {
    console.log('==================================================');
    console.log('   Azure DevOps - IA Generator Pro Habilitado   ');
    console.log('   Local de pruebas: http://localhost:5000        ');
    console.log('==================================================');
});