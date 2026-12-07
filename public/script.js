const socket = io();
let myName = "";

document.addEventListener('copy', (e) => e.preventDefault());
document.addEventListener('cut', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('selectstart', (e) => e.preventDefault());
window.addEventListener('blur', () => { document.body.style.filter = 'blur(20px)'; document.body.style.opacity = '0.1'; });
window.addEventListener('focus', () => { document.body.style.filter = 'none'; document.body.style.opacity = '1'; });

document.getElementById('login-btn').onclick = async () => {
    const name = document.getElementById('name-input').value;
    const pwd = document.getElementById('password-input').value;

    const res = await fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, password: pwd })
    });
    const data = await res.json();
    
    if (data.success) {
        myName = data.name;
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('avatar-screen').style.display = 'block';
    } else {
        document.getElementById('login-error').textContent = 'Неверное имя или пароль!';
    }
};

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
            document.getElementById('unread-badge').style.display = 'none';
            scrollToBottom();
        }, 500);
    };
});

function addMessage(msg) {
    const div = document.createElement('div');
    const isMe = msg.sender === myName;
    div.className = 'message-container ' + (isMe ? 'my-container' : 'their-container');
    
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
        const img = document.createElement('img');
        img.src = msg.fileUrl;
        img.onclick = () => {
            const win = window.open();
            win.document.write('<img src="' + msg.fileUrl + '" style="max-width:100%">');
        };
        content.appendChild(img);
    }

    if (isMe) {
        let pressTimer = null;
        const showMenu = (e) => {
            if (e) e.preventDefault();
            const action = prompt("Введите 'удалить' чтобы убрать, или 'изменить' чтобы отредактировать:");
            if (action === 'удалить') div.remove();
            else if (action === 'изменить') {
                const newText = prompt("Новый текст:", textDiv.textContent);
                if (newText !== null) textDiv.textContent = newText;
            }
        };
        content.addEventListener('contextmenu', showMenu);
        content.addEventListener('touchstart', (e) => { pressTimer = setTimeout(() => showMenu(e), 500); });
        content.addEventListener('touchend', () => clearTimeout(pressTimer));
        content.addEventListener('touchmove', () => clearTimeout(pressTimer));
    }

    div.appendChild(content);
    document.getElementById('messages').appendChild(div);
    scrollToBottom();
}

socket.on('history', (msgs) => {
    document.getElementById('messages').innerHTML = '';
    msgs.forEach(addMessage);
});
socket.on('chat message', (msg) => {
    addMessage(msg);
    if (msg.sender !== myName && document.hidden) {
        document.getElementById('unread-badge').style.display = 'block';
    }
});

function scrollToBottom() {
    const messagesContainer = document.getElementById('messages');
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

document.getElementById('scroll-down-btn').onclick = () => {
    scrollToBottom();
    document.getElementById('scroll-down-btn').style.display = 'none';
};

document.getElementById('messages').addEventListener('scroll', (e) => {
    const el = e.target;
    const isAtBottom = el.scrollHeight - el.scrollTop <= el.clientHeight + 50;
    document.getElementById('scroll-down-btn').style.display = isAtBottom ? 'none' : 'block';
});

let selectedFile = null;
document.getElementById('file-input').onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    selectedFile = file;
    document.getElementById('preview-img').src = URL.createObjectURL(file);
    document.getElementById('preview-area').style.display = 'block';
};

document.getElementById('cancel-preview').onclick = () => {
    selectedFile = null;
    document.getElementById('preview-area').style.display = 'none';
    document.getElementById('file-input').value = '';
};

function compressImage(file, maxWidth, quality) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
        };
    });
}

document.getElementById('send-btn').onclick = async () => {
    const text = document.getElementById('message-input').value;
    const myAvatar = localStorage.getItem('myAvatar') || '';

    if (selectedFile) {
        const compressedBase64 = await compressImage(selectedFile, 600, 0.6);
        socket.emit('chat message', { fileUrl: compressedBase64, fileType: 'image', sender: myName, avatar: myAvatar });
        selectedFile = null;
        document.getElementById('preview-area').style.display = 'none';
        document.getElementById('file-input').value = '';
    } else if (text.trim()) {
        socket.emit('chat message', { text: text, sender: myName, avatar: myAvatar });
        document.getElementById('message-input').value = '';
    }
};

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