const socket = io();
let myName = prompt("Имя быстро свое черканул,черт") || "петричка";

// --- ЗАЩИТА ---
document.addEventListener('copy', (e) => e.preventDefault());
document.addEventListener('cut', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('selectstart', (e) => e.preventDefault());
window.addEventListener('blur', () => { document.body.style.filter = 'blur(20px)'; document.body.style.opacity = '0.1'; });
window.addEventListener('focus', () => { document.body.style.filter = 'none'; document.body.style.opacity = '1'; });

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
        img.classList.add('clicked');
        setTimeout(() => {
            localStorage.setItem('myAvatar', img.src);
            document.getElementById('avatar-screen').style.display = 'none';
            document.getElementById('chat-screen').style.display = 'flex';
            document.getElementById('header-avatar').src = img.src;
            document.getElementById('header-avatar').style.display = 'block';
            document.getElementById('header-name').textContent = myName;
        }, 500);
    };
});

// Отрисовка сообщений (с возможностью удаления и редактирования)
function addMessage(msg) {
    const div = document.createElement('div');
    const isMe = msg.sender === myName;
    div.className = 'message-container ' + (isMe ? 'my-container' : 'their-container');
    div.dataset.id = msg.id; // Сохраняем ID для удаления
    
    if (!isMe) {
        const av = document.createElement('img');
        av.src = msg.avatar || 'avatars/avatar1.PNG';
        av.className = 'chat-avatar';
        div.appendChild(av);
    }

    const content = document.createElement('div');
    content.className = 'message-content ' + (isMe ? 'my-message' : 'their-message');
    
    const nameSpan = document.createElement('div');
    nameSpan.className = 'sender-name';
    nameSpan.textContent = msg.sender;
    nameSpan.style.color = isMe ? '#007bff' : '#e53935';
    content.appendChild(nameSpan);

    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.textContent = msg.text || '';
    content.appendChild(textDiv);

    if (msg.fileUrl) {
        if (msg.fileType === 'image') {
            const img = document.createElement('img');
            img.src = msg.fileUrl;
            content.appendChild(img);
        } else {
            const vid = document.createElement('video');
            vid.src = msg.fileUrl;
            vid.controls = true;
            content.appendChild(vid);
        }
    }

    // Меню для своих сообщений (правый клик / долгое нажатие)
    if (isMe) {
        content.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const action = prompt("Введите 'удалить' чтобы убрать сообщение, или 'изменить' чтобы отредактировать текст:");
            if (action === 'удалить') {
                div.remove(); // Удаляем только на экране
            } else if (action === 'изменить') {
                const newText = prompt("Введите новый текст:", textDiv.textContent);
                if (newText !== null) {
                    textDiv.textContent = newText; // Меняем только на экране
                }
            }
        });
    }

    div.appendChild(content);
    document.getElementById('messages').appendChild(div);
    document.getElementById('messages').scrollTop = document.getElementById('messages').scrollHeight;
}

socket.on('history', (msgs) => {
    document.getElementById('messages').innerHTML = '';
    msgs.forEach(addMessage);
});
socket.on('chat message', (msg) => addMessage(msg));

// Отправка текста
document.getElementById('send-btn').onclick = () => {
    const text = document.getElementById('message-input').value;
    const myAvatar = localStorage.getItem('myAvatar') || '';
    if (text.trim()) {
        socket.emit('chat message', { text: text, sender: myName, avatar: myAvatar });
        document.getElementById('message-input').value = '';
    }
};

// Отправка фото (исправлено)
document.getElementById('file-input').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
        const res = await fetch('/upload', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.url) {
            const myAvatar = localStorage.getItem('myAvatar') || '';
            socket.emit('chat message', { fileUrl: data.url, fileType: data.type, sender: myName, avatar: myAvatar });
        }
    } catch (err) {
        alert("Ошибка загрузки фото. Возможно, сервер перезагружается.");
    }
    e.target.value = '';
};

// Смайлики
document.querySelectorAll('.emoji').forEach(span => {
    span.onclick = () => {
        const input = document.getElementById('message-input');
        input.value += span.textContent;
        input.focus();
        document.getElementById('emoji-popup').style.display = 'none';
    };
});

const emojiBtn = document.getElementById('emoji-btn');
const emojiPopup = document.getElementById('emoji-popup');
emojiBtn.onclick = () => { emojiPopup.style.display = emojiPopup.style.display === 'flex' ? 'none' : 'flex'; };
document.addEventListener('click', (e) => {
    if (!emojiBtn.contains(e.target) && !emojiPopup.contains(e.target)) emojiPopup.style.display = 'none';
});

// Индикатор печати
const messageInput = document.getElementById('message-input');
const typingIndicator = document.getElementById('typing-indicator');
messageInput.addEventListener('input', () => socket.emit('typing', myName));
socket.on('typing', (name) => {
    if (name !== myName) {
        typingIndicator.style.display = 'block';
        typingIndicator.textContent = name + ' печатает...';
        clearTimeout(window.typingTimer);
        window.typingTimer = setTimeout(() => { typingIndicator.style.display = 'none'; }, 1500);
    }
});