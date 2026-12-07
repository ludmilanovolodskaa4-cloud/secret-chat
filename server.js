const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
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

// ПАРОЛИ
const USERS = {
    "Люда": "12345",
    "Карина": "54321"
};

app.post('/login', express.json(), (req, res) => {
    const { name, password } = req.body;
    if (USERS[name] && USERS[name] === password) {
        res.json({ success: true, name: name });
    } else {
        res.json({ success: false });
    }
});

io.on('connection', (socket) => {
    pool.query("SELECT * FROM messages ORDER BY id ASC", (err, result) => {
        if (!err) socket.emit('history', result.rows);
    });

    socket.on('chat message', (data) => {
        const { text, sender, fileUrl, fileType, avatar } = data;
        pool.query("INSERT INTO messages (text, sender, fileUrl, fileType, avatar) VALUES ($1, $2, $3, $4, $5) RETURNING *", [text, sender, fileUrl, fileType, avatar], (err, result) => {
            if (!err) io.emit('chat message', result.rows[0]);
            else console.log(err);
        });
    });

    socket.on('typing', (name) => { socket.broadcast.emit('typing', name); });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => { console.log(`Сервер запущен!`); });