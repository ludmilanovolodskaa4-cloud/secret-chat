const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Подключение к облачной базе Supabase
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Создаем таблицу (добавлена колонка avatar)
pool.query(`CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    text TEXT,
    sender TEXT,
    fileUrl TEXT,
    fileType TEXT,
    avatar TEXT,
    time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`).catch(err => console.log(err));

// Если таблица уже существовала, добавляем колонку avatar (на случай старой базы)
pool.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS avatar TEXT`).catch(err => console.log(err));

app.use(express.static(__dirname + '/public'));

// --- Временное хранение фото ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, unique + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });
app.use('/uploads', express.static('uploads'));

const SECRET_PASSWORD = "пуся"; // Твой пароль

app.post('/login', express.json(), (req, res) => {
    if (req.body.password === SECRET_PASSWORD) {
        res.json({ success: true });
    } else {
        res.json({ success: false });
    }
});

app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Файл не загружен' });
    const fileUrl = '/uploads/' + req.file.filename;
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
            if (!err) {
                io.emit('chat message', result.rows[0]);
            }
        });
    });

    socket.on('typing', (name) => {
        socket.broadcast.emit('typing', name);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Сервер запущен!`);
});