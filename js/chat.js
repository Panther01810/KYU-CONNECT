// KYU CONNECT Real-time Chat Integration

const API_BASE = 'http://localhost:3001/api';

class ChatManager {
    constructor() {
        this.socket = null;
        this.currentUser = null;
        this.currentChatId = null;
        this.currentChatType = null; // 'private' or 'group'
        this.conversations = [];
        this.onlineUsers = new Set();
        this.typingTimeouts = new Map();
    }

    async initialize() {
        this.currentUser = getCurrentUser();
        if (!this.currentUser) {
            console.error('No user logged in');
            return false;
        }

        // Connect to Socket.IO
        this.socket = io('http://localhost:3001', {
            auth: {
                token: localStorage.getItem('token')
            }
        });

        this.setupSocketListeners();
        await this.loadConversations();
        return true;
    }

    setupSocketListeners() {
        this.socket.on('connect', () => {
            console.log('Connected to chat server');
            // Join user's personal room
            this.socket.emit('join', this.currentUser._id);
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from chat server');
        });

        this.socket.on('private_message', (message) => {
            this.handleIncomingMessage(message, 'private');
        });

        this.socket.on('group_message', (message) => {
            this.handleIncomingMessage(message, 'group');
        });

        this.socket.on('typing_indicator', (data) => {
            this.handleTypingIndicator(data);
        });

        this.socket.on('user_online', (userId) => {
            this.onlineUsers.add(userId);
            this.updateUserOnlineStatus(userId, true);
        });

        this.socket.on('user_offline', (userId) => {
            this.onlineUsers.delete(userId);
            this.updateUserOnlineStatus(userId, false);
        });

        this.socket.on('message_error', (error) => {
            console.error('Message error:', error);
            showNotification('Failed to send message', 'error');
        });
    }

    async loadConversations() {
        try {
            const response = await fetch(`${API_BASE}/chat/conversations`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (!response.ok) throw new Error('Failed to load conversations');

            const data = await response.json();
            this.conversations = data.conversations || [];
            this.renderConversations();
        } catch (error) {
            console.error('Error loading conversations:', error);
        }
    }

    async loadConversation(userId, page = 1) {
        try {
            const response = await fetch(`${API_BASE}/chat/conversation/${userId}?page=${page}`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (!response.ok) throw new Error('Failed to load conversation');

            const data = await response.json();
            return {
                messages: data.messages || [],
                otherUser: data.otherUser
            };
        } catch (error) {
            console.error('Error loading conversation:', error);
            return { messages: [], otherUser: null };
        }
    }

    renderConversations() {
        const chatList = document.querySelector('.chat-list');
        if (!chatList) return;

        // Clear existing conversations except headers
        const existingItems = chatList.querySelectorAll('.chat-item');
        existingItems.forEach(item => item.remove());

        // Add conversations
        this.conversations.forEach(conv => {
            const chatItem = document.createElement('div');
            chatItem.className = 'chat-item';
            chatItem.dataset.chatId = conv.user.id;
            chatItem.dataset.chatType = 'private';

            const avatar = conv.user.profilePicture
                ? `<img src="${conv.user.profilePicture}" alt="${conv.user.firstName}">`
                : conv.user.firstName.charAt(0) + (conv.user.lastName ? conv.user.lastName.charAt(0) : '');

            const displayName = conv.user.firstName && conv.user.lastName
                ? `${conv.user.firstName} ${conv.user.lastName}`
                : conv.user.username;

            const lastMessage = conv.lastMessage ? conv.lastMessage.content : 'No messages yet';
            const timeAgo = conv.lastMessage ? this.getTimeAgo(new Date(conv.lastMessage.createdAt)) : '';

            chatItem.innerHTML = `
                <div class="chat-item-avatar ${this.onlineUsers.has(conv.user.id) ? 'online' : ''}">${avatar}</div>
                <div class="chat-item-info">
                    <h4>${displayName}</h4>
                    <p>${this.truncateMessage(lastMessage)}</p>
                    ${timeAgo ? `<span class="chat-time">${timeAgo}</span>` : ''}
                    ${conv.unreadCount > 0 ? `<span class="unread-badge">${conv.unreadCount}</span>` : ''}
                </div>
            `;

            chatItem.addEventListener('click', () => this.openChat(conv.user.id, 'private'));
            chatList.appendChild(chatItem);
        });
    }

    async openChat(chatId, chatType) {
        this.currentChatId = chatId;
        this.currentChatType = chatType;

        // Update active state
        document.querySelectorAll('.chat-item').forEach(item => item.classList.remove('active'));
        const activeItem = document.querySelector(`[data-chat-id="${chatId}"]`);
        if (activeItem) activeItem.classList.add('active');

        // Load conversation
        const { messages, otherUser } = await this.loadConversation(chatId);

        // Update chat header
        const chatTitle = document.getElementById('chat-title');
        if (chatTitle && otherUser) {
            const displayName = otherUser.firstName && otherUser.lastName
                ? `${otherUser.firstName} ${otherUser.lastName}`
                : otherUser.username;
            chatTitle.textContent = displayName;
        }

        // Render messages
        this.renderMessages(messages);

        // Mark as read
        await this.markAsRead(chatId);
    }

    renderMessages(messages) {
        const messagesDiv = document.getElementById('messages');
        if (!messagesDiv) return;

        messagesDiv.innerHTML = '';

        messages.forEach(message => {
            const messageEl = document.createElement('div');
            messageEl.className = `message ${message.sender.toString() === this.currentUser._id ? 'sent' : 'received'}`;

            const time = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            messageEl.innerHTML = `
                ${message.content}
                <div class="message-time">${time}</div>
            `;

            messagesDiv.appendChild(messageEl);
        });

        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }

    handleIncomingMessage(message, type) {
        if (type === 'private' && (message.sender.toString() === this.currentChatId || message.receiver.toString() === this.currentChatId)) {
            // Add to current chat if it's the active conversation
            this.renderMessages([...document.querySelectorAll('.message')].map(el => ({
                content: el.textContent.replace(el.querySelector('.message-time')?.textContent || '', '').trim(),
                sender: el.classList.contains('sent') ? this.currentUser._id : this.currentChatId,
                createdAt: new Date()
            })).concat([message]));
        }

        // Update conversations list
        this.loadConversations();
    }

    handleTypingIndicator(data) {
        // Handle typing indicators if needed
        console.log('Typing indicator:', data);
    }

    updateUserOnlineStatus(userId, isOnline) {
        const chatItem = document.querySelector(`[data-chat-id="${userId}"] .chat-item-avatar`);
        if (chatItem) {
            if (isOnline) {
                chatItem.classList.add('online');
            } else {
                chatItem.classList.remove('online');
            }
        }
    }

    async sendMessage(content) {
        if (!this.currentChatId || !content.trim()) return;

        try {
            if (this.currentChatType === 'private') {
                this.socket.emit('private_message', {
                    senderId: this.currentUser._id,
                    receiverId: this.currentChatId,
                    message: content.trim(),
                    messageType: 'text'
                });
            } else {
                this.socket.emit('group_message', {
                    senderId: this.currentUser._id,
                    groupId: this.currentChatId,
                    message: content.trim(),
                    messageType: 'text'
                });
            }

            // Optimistically add message to UI
            this.addMessageToUI(content.trim(), true);

        } catch (error) {
            console.error('Error sending message:', error);
            showNotification('Failed to send message', 'error');
        }
    }

    addMessageToUI(content, isSent = false) {
        const messagesDiv = document.getElementById('messages');
        if (!messagesDiv) return;

        const messageEl = document.createElement('div');
        messageEl.className = `message ${isSent ? 'sent' : 'received'}`;

        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        messageEl.innerHTML = `
            ${content}
            <div class="message-time">${time}</div>
        `;

        messagesDiv.appendChild(messageEl);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }

    async markAsRead(chatId) {
        try {
            await fetch(`${API_BASE}/chat/mark-read/${chatId}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
        } catch (error) {
            console.error('Error marking as read:', error);
        }
    }

    truncateMessage(message, maxLength = 30) {
        return message.length > maxLength ? message.substring(0, maxLength) + '...' : message;
    }

    getTimeAgo(date) {
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) return 'now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h`;
        return date.toLocaleDateString();
    }

    startTyping() {
        if (this.currentChatId && this.currentChatType === 'private') {
            this.socket.emit('typing', {
                senderId: this.currentUser._id,
                receiverId: this.currentChatId,
                isTyping: true
            });

            // Clear previous timeout
            if (this.typingTimeouts.has(this.currentChatId)) {
                clearTimeout(this.typingTimeouts.get(this.currentChatId));
            }

            // Set timeout to stop typing
            this.typingTimeouts.set(this.currentChatId, setTimeout(() => {
                this.stopTyping();
            }, 3000));
        }
    }

    stopTyping() {
        if (this.currentChatId && this.currentChatType === 'private') {
            this.socket.emit('typing', {
                senderId: this.currentUser._id,
                receiverId: this.currentChatId,
                isTyping: false
            });
            this.typingTimeouts.delete(this.currentChatId);
        }
    }
}

// Global instance
const chatManager = new ChatManager();

// Global functions for HTML onclick handlers
function openChat(element, chatId) {
    chatManager.openChat(chatId, 'private');
}

function sendMessage() {
    const input = document.getElementById('message-input');
    if (!input) return;

    const content = input.value.trim();
    if (content) {
        chatManager.sendMessage(content);
        input.value = '';
        chatManager.stopTyping();
    }
}

function handleTyping() {
    chatManager.startTyping();
}

// Initialize chat when page loads
document.addEventListener('DOMContentLoaded', async function() {
    const initialized = await chatManager.initialize();
    if (!initialized) {
        console.error('Failed to initialize chat');
        return;
    }

    // Set up message input
    const messageInput = document.getElementById('message-input');
    if (messageInput) {
        messageInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });

        messageInput.addEventListener('input', handleTyping);
    }

    // Open first conversation if available
    if (chatManager.conversations.length > 0) {
        chatManager.openChat(chatManager.conversations[0].user.id, 'private');
    }
});