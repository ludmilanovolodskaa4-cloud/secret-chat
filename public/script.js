const socket = io();
let myName = prompt("Имя быстро свое черканул,черт") || "петричка";

// --- ЗАЩИТА ОТ КОПИРОВАНИЯ И СКРИНШОТОВ ---
document.addEventListener('copy', (e) => e.preventDefault());
document.addEventListener('cut', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('selectstart', (e) => e.preventDefault());

// Защита от скриншота на Android (при потере фокуса страница темнеет)
window.addEventListener('blur', () => {
    document.body.style.filter = 'blur(20px)';
    document.body.style.opacity = '0.1';
});
window.addEventListener('focus', () => {
    document.body.style.filter = 'none';
    document.body.style.opacity = '1';
});


// Вход
document.getElementById('login-btn').onclick = async () => {
    const pwd = document.getElementById('password-input').value;
    const res = await fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd })
    });
    const data = await res.json();
    if (data.success) {
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('avatar-screen').style.display = 'block';
    } else {
        document.getElementById('login-error').textContent = 'Неверный пароль!';
    }
};

// Выбор аватарки
document.querySelectorAll('.avatar-option').forEach(img => {
    img.onclick = () => {
        img.classList.add('clicked'); // Увеличение
        setTimeout(() => {
            localStorage.setItem('myAvatar', img.src);
            document.getElementById('avatar-screen').style.display = 'none';
            document.getElementById('chat-screen').style.display = 'flex';
            
            // Настраиваем шапку
            const headerAvatar = document.getElementById('header-avatar');
            const headerName = document.getElementById('header-name');
            headerAvatar.src = img.src;
            headerAvatar.style.display = 'block';
            headerName.textContent = myName;
        }, 500); // 500 мс задержка, чтобы вы успели увидеть увеличение (можно поменять на 2000 для 2 секунд)
    };
});

// Отрисовка сообщений
function addMessage(msg) {
    const div = document.createElement('div');
    div.className = 'message ' + (msg.sender === myName ? 'my-message' : 'their-message');
    
    if (msg.text) {
        const p = document.createElement('p');
        p.textContent = msg.sender + ': ' + msg.text;
        div.appendChild(p);
    }
    if (msg.fileUrl) {
        if (msg.fileType === 'image') {
            const img = document.createElement('img');
            img.src = msg.fileUrl;
            img.style.pointerEvents = 'none'; // Нельзя сохранить картинку
            div.appendChild(img);
        } else {
            const vid = document.createElement('video');
            vid.src = msg.fileUrl;
            vid.controls = true;
            div.appendChild(vid);
        }
    }
    document.getElementById('messages').appendChild(div);
    document.getElementById('messages').scrollTop = document.getElementById('messages').scrollHeight;
}

// История и новые сообщения
socket.on('history', (msgs) => {
    document.getElementById('messages').innerHTML = '';
    msgs.forEach(addMessage);
});
socket.on('chat message', (msg) => addMessage(msg));

// Отправка текста
document.getElementById('send-btn').onclick = () => {
    const text = document.getElementById('message-input').value;
    if (text.trim()) {
        socket.emit('chat message', { text: text, sender: myName });
        document.getElementById('message-input').value = '';
    }
};

// Отправка фото
document.getElementById('file-input').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.url) {
        socket.emit('chat message', { fileUrl: data.url, fileType: data.type, sender: myName });
    }
    e.target.value = '';
};

// Эмодзи
document.querySelectorAll('.emoji').forEach(span => {
    span.onclick = () => {
        const input = document.getElementById('message-input');
        input.value += span.textContent;
        input.focus();
    };
});
// --- ИНДИКАТОР ПЕЧАТИ ---
const messageInput = document.getElementById('message-input');
const typingIndicator = document.getElementById('typing-indicator');

messageInput.addEventListener('input', () => {
    socket.emit('typing', myName);
});

socket.on('typing', (name) => {
    if (name !== myName) {
        typingIndicator.style.display = 'block';
        typingIndicator.textContent = name + ' суетит чета...';
        clearTimeout(window.typingTimer);
        window.typingTimer = setTimeout(() => {
            typingIndicator.style.display = 'none';
        }, 1500);
    }
});
// --- КНОПКА ЭМОДЗИ ---
const emojiBtn = document.getElementById('emoji-btn');
const emojiPopup = document.getElementById('emoji-popup');

emojiBtn.onclick = () => {
    emojiPopup.style.display = emojiPopup.style.display === 'flex' ? 'none' : 'flex';
};

// Закрыть при клике мимо
document.addEventListener('click', (e) => {
    if (!emojiBtn.contains(e.target) && !emojiPopup.contains(e.target)) {
        emojiPopup.style.display = 'none';
    }
});