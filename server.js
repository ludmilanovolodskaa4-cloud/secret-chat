const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

pool.query(`CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    text TEXT,
    sender TEXT,
    fileUrl TEXT,
    fileType TEXT,
    avatar TEXT,
    time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`).catch(err => console.log(err));
pool.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS avatar TEXT`).catch(err => console.log(err));

app.use(express.static(__dirname + '/public'));

// ХРАНИМ ФОТО В ПАМЯТИ (чтобы Render их не стирал)
const upload = multer({ storage: multer.memoryStorage() });

const SECRET_PASSWORD = "пуся";

app.post('/login', express.json(), (req, res) => {
    if (req.body.password === SECRET_PASSWORD) res.json({ success: true });
    else res.json({ success: false });
});

// Отдаём фото прямо из памяти
app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Файл не загружен' });
    
    // Превращаем файл в base64 строку, которую можно хранить в базе
    const base64Image = req.file.buffer.toString('base64');
    const fileUrl = `data:${req.file.mimetype};base64,${base64Image}`;
    const fileType = req.file.mimetype.startsWith('image') ? 'image' : 'video';
    
    res.json({ url: fileUrl, type: fileType });
});

io.on('connection', (socket) => {
    pool.query("SELECT * FROM messages ORDER BY id ASC", (err, result) => {
        if (!err) socket.emit('history', result.rows);
    });

    socket.on('chat message', (data) => {
        const { text, sender, fileUrl, fileType, avatar } = data;
        pool.query("INSERT INTO messages (text, sender, fileUrl, fileType, avatar) VALUES ($1, $2, $3, $4, $5) RETURNING *", [text, sender, fileUrl, fileType, avatar], (err, result) => {
            if (!err) io.emit('chat message', result.rows[0]);
        });
    });

    socket.on('typing', (name) => { socket.broadcast.emit('typing', name); });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => { console.log(`Сервер запущен!`); });