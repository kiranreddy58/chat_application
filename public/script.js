// Initialize Socket.IO connection
const socket = io();

// Global variables
let currentUser = null;
let selectedUser = null;
let isRegistering = false;

// DOM elements
const authSection = document.getElementById('auth-section');
const chatSection = document.getElementById('chat-section');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authButton = document.getElementById('auth-button');
const authToggle = document.getElementById('auth-toggle');
const authToggleText = document.getElementById('auth-toggle-text');
const welcomeText = document.getElementById('welcome-text');
const logoutBtn = document.getElementById('logout-btn');
const usersContainer = document.getElementById('users-container');
const noChatSelected = document.getElementById('no-chat-selected');
const chatInterface = document.getElementById('chat-interface');
const selectedUserSpan = document.getElementById('selected-user');
const messagesContainer = document.getElementById('messages-container');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');

// Check if user is already logged in
function checkAuth() {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    
    if (token && user) {
        currentUser = JSON.parse(user);
        showChatSection();
        socket.emit('join', currentUser.username);
        fetchUsers();
    }
}

// Show chat section
function showChatSection() {
    authSection.style.display = 'none';
    chatSection.style.display = 'flex';
    welcomeText.textContent = `Welcome, ${currentUser.username}!`;
}

// Show auth section
function showAuthSection() {
    authSection.style.display = 'flex';
    chatSection.style.display = 'none';
    currentUser = null;
    selectedUser = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
}

// Toggle between login and register
function toggleAuth() {
    isRegistering = !isRegistering;
    
    if (isRegistering) {
        authTitle.textContent = 'Register';
        authButton.textContent = 'Register';
        authToggleText.textContent = 'Already have an account?';
        authToggle.textContent = 'Login';
        document.getElementById('email').style.display = 'block';
    } else {
        authTitle.textContent = 'Login';
        authButton.textContent = 'Login';
        authToggleText.textContent = "Don't have an account?";
        authToggle.textContent = 'Register';
        document.getElementById('email').style.display = 'block';
    }
}

// Handle form submission
async function handleAuth(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    const endpoint = isRegistering ? '/api/register' : '/api/login';
    const data = isRegistering ? { username, email, password } : { username, password };
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            currentUser = result.user;
            showChatSection();
            socket.emit('join', currentUser.username);
            fetchUsers();
            
            // Clear form
            authForm.reset();
        } else {
            alert(result.error || 'Authentication failed');
        }
    } catch (error) {
        alert('Error connecting to server');
    }
}

// Fetch users
async function fetchUsers() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch('/api/users', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const users = await response.json();
            displayUsers(users);
        }
    } catch (error) {
        console.error('Error fetching users:', error);
    }
}

// Display users in sidebar
function displayUsers(users) {
    usersContainer.innerHTML = '';
    
    users.forEach(user => {
        if (user.username !== currentUser.username) {
            const userElement = document.createElement('div');
            userElement.className = 'user-item';
            userElement.textContent = user.username;
            userElement.onclick = () => selectUser(user);
            usersContainer.appendChild(userElement);
        }
    });
}

// Select user to chat with
function selectUser(user) {
    selectedUser = user;
    
    // Update UI
    document.querySelectorAll('.user-item').forEach(item => {
        item.classList.remove('active');
    });
    
    event.target.classList.add('active');
    selectedUserSpan.textContent = user.username;
    noChatSelected.style.display = 'none';
    chatInterface.style.display = 'flex';
    
    // Fetch and display messages
    fetchMessages(user.username);
}

// Fetch messages
async function fetchMessages(receiver) {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/api/messages/${receiver}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const messages = await response.json();
            displayMessages(messages);
        }
    } catch (error) {
        console.error('Error fetching messages:', error);
    }
}

// Display messages
function displayMessages(messages) {
    messagesContainer.innerHTML = '';
    
    messages.forEach(message => {
        const messageElement = createMessageElement(message);
        messagesContainer.appendChild(messageElement);
    });
    
    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Create message element
function createMessageElement(message) {
    const messageDiv = document.createElement('div');
    const isSent = message.sender === currentUser.username;
    
    messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
    
    const content = document.createElement('div');
    content.className = 'message-content';
    content.textContent = message.content;
    
    const time = document.createElement('div');
    time.className = 'message-time';
    time.textContent = new Date(message.timestamp).toLocaleTimeString();
    
    messageDiv.appendChild(content);
    messageDiv.appendChild(time);
    
    return messageDiv;
}

// Send message
function sendMessage() {
    const content = messageInput.value.trim();
    
    if (content && selectedUser) {
        socket.emit('private message', {
            receiver: selectedUser.username,
            content: content
        });
        
        messageInput.value = '';
    }
}

// Logout
function logout() {
    socket.disconnect();
    showAuthSection();
}

// Event listeners
authForm.addEventListener('submit', handleAuth);
authToggle.addEventListener('click', toggleAuth);
logoutBtn.addEventListener('click', logout);
sendBtn.addEventListener('click', sendMessage);

// Enter key to send message
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

// Socket.IO event listeners
socket.on('private message', (message) => {
    if (selectedUser && (message.sender === selectedUser.username || message.sender === currentUser.username)) {
        const messageElement = createMessageElement(message);
        messagesContainer.appendChild(messageElement);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
});

socket.on('message sent', (message) => {
    if (selectedUser && (message.receiver === selectedUser.username || message.sender === selectedUser.username)) {
        const messageElement = createMessageElement(message);
        messagesContainer.appendChild(messageElement);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
});

// Initialize app
checkAuth();
