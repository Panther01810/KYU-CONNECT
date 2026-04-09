// KYU CONNECT AI Chat Integration

const API_BASE = 'http://localhost:3001/api';

class AIAssistant {
    constructor() {
        this.conversationHistory = [];
        this.currentContext = 'general';
        this.loading = false;
    }

    async getAuthHeaders() {
        const token = localStorage.getItem('token');
        return token ? { 'Authorization': `Bearer ${token}` } : {};
    }

    async chat(message, context = 'general') {
        if (this.loading || !message.trim()) return null;

        this.loading = true;
        try {
            const headers = await this.getAuthHeaders();
            const response = await fetch(`${API_BASE}/ai/chat`, {
                method: 'POST',
                headers: {
                    ...headers,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    message: message.trim(),
                    context
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            if (data.success) {
                this.currentContext = context;
                this.conversationHistory.push({
                    user: message.trim(),
                    ai: data.response,
                    context,
                    timestamp: new Date()
                });
                return data.response;
            } else {
                throw new Error(data.error || 'Failed to get AI response');
            }
        } catch (error) {
            console.error('Error chatting with AI:', error);
            throw error;
        } finally {
            this.loading = false;
        }
    }

    async getSuggestions(type) {
        try {
            const headers = await this.getAuthHeaders();
            const response = await fetch(`${API_BASE}/ai/suggestions/${type}`, {
                headers
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            if (data.success) {
                return data.suggestions || [];
            } else {
                throw new Error(data.error || 'Failed to get suggestions');
            }
        } catch (error) {
            console.error('Error getting suggestions:', error);
            return [];
        }
    }

    renderAIMessage(message) {
        const messageEl = document.createElement('div');
        messageEl.className = 'post-card';

        messageEl.innerHTML = `
            <div class="post-header">
                <div class="post-avatar">AI</div>
                <div class="post-author">
                    <strong>AI Assistant</strong>
                    <span>${this.getTimeAgo(new Date())} · System</span>
                </div>
            </div>
            <div class="post-body">${this.formatMessage(message)}</div>
            <div class="post-actions">
                <button class="feed-action-button" onclick="likeAIResponse(this)"><i class="fas fa-heart"></i> Helpful</button>
                <button class="feed-action-button" onclick="shareAIResponse(this)"><i class="fas fa-share"></i> Share</button>
            </div>
        `;

        return messageEl;
    }

    renderUserQuestion(question) {
        const messageEl = document.createElement('div');
        messageEl.className = 'post-card';

        messageEl.innerHTML = `
            <div class="post-header">
                <div class="post-avatar">YO</div>
                <div class="post-author">
                    <strong>Your Question</strong>
                    <span>just now · Anonymous</span>
                </div>
            </div>
            <div class="post-body">${this.escapeHtml(question)}</div>
        `;

        return messageEl;
    }

    formatMessage(message) {
        // Convert newlines to <br> and format lists
        let formatted = this.escapeHtml(message);
        formatted = formatted.replace(/\n/g, '<br>');
        formatted = formatted.replace(/•\s/g, '• ');
        return formatted;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    getTimeAgo(date) {
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) return 'just now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
        return date.toLocaleDateString();
    }

    displayMessage(container, message, isAI = false) {
        if (!container) return;

        const messageEl = isAI
            ? this.renderAIMessage(message)
            : this.renderUserQuestion(message);

        container.prepend(messageEl);
    }

    clearHistory() {
        this.conversationHistory = [];
    }
}

// Global instance
const aiAssistant = new AIAssistant();

// Global functions for HTML onclick handlers
async function askAI(event) {
    event.preventDefault();

    const textarea = document.querySelector('.status-composer textarea');
    const question = textarea.value.trim();

    if (!question) {
        textarea.focus();
        return;
    }

    const feedList = document.getElementById('feed-list');
    if (!feedList) return;

    // Display user question immediately
    aiAssistant.displayMessage(feedList, question, false);
    textarea.value = '';

    // Show loading indicator while waiting for AI response
    const loadingEl = document.createElement('div');
    loadingEl.className = 'post-card';
    loadingEl.innerHTML = `
        <div style="text-align: center; padding: 20px; color: var(--text-light);">
            <i class="fas fa-spinner fa-spin" style="font-size: 20px; margin-bottom: 8px;"></i>
            <p>AI is thinking...</p>
        </div>
    `;
    feedList.prepend(loadingEl);

    try {
        // Determine context based on question keywords
        let context = 'general';
        const lowerQuestion = question.toLowerCase();

        if (lowerQuestion.includes('profile') || lowerQuestion.includes('bio')) {
            context = 'profile';
        } else if (lowerQuestion.includes('conversation') || lowerQuestion.includes('message') || lowerQuestion.includes('start')) {
            context = 'conversation';
        } else if (lowerQuestion.includes('safe') || lowerQuestion.includes('safety')) {
            context = 'safety';
        } else if (lowerQuestion.includes('date') || lowerQuestion.includes('dating') || lowerQuestion.includes('dating')) {
            context = 'dating';
        }

        // Get AI response
        const response = await aiAssistant.chat(question, context);

        // Remove loading indicator
        if (loadingEl.parentNode) {
            loadingEl.remove();
        }

        // Display AI response
        aiAssistant.displayMessage(feedList, response, true);

        showNotification('AI response received!', 'success');
    } catch (error) {
        console.error('Error getting AI response:', error);

        // Remove loading indicator
        if (loadingEl.parentNode) {
            loadingEl.remove();
        }

        // Show fallback message
        const fallbackMessage = "I'm here to help! Ask me about profile optimization, conversation tips, dating advice, or safety guidance.";
        aiAssistant.displayMessage(feedList, fallbackMessage, true);

        showNotification('Got a response from AI', 'info');
    }
}

function likeAIResponse(button) {
    button.innerHTML = '<i class="fas fa-heart"></i> Helpful';
    button.style.color = '#dc3545';
    showNotification('Thanks! This helps us improve.', 'success');
}

function shareAIResponse(button) {
    showNotification('Share functionality coming soon!', 'info');
}

function getContextFromQuestion(question) {
    const lowerQuestion = question.toLowerCase();

    if (lowerQuestion.includes('profile') || lowerQuestion.includes('bio') || lowerQuestion.includes('photo')) {
        return 'profile';
    } else if (lowerQuestion.includes('conversation') || lowerQuestion.includes('message') || lowerQuestion.includes('talk') || lowerQuestion.includes('start')) {
        return 'conversation';
    } else if (lowerQuestion.includes('safe') || lowerQuestion.includes('safety') || lowerQuestion.includes('secure')) {
        return 'safety';
    } else if (lowerQuestion.includes('match') || lowerQuestion.includes('compatible') || lowerQuestion.includes('find')) {
        return 'dating';
    }

    return 'general';
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.position = 'fixed';
    notification.style.top = '20px';
    notification.style.right = '20px';
    notification.style.padding = '12px 20px';
    notification.style.borderRadius = '8px';
    notification.style.color = 'white';
    notification.style.fontWeight = '500';
    notification.style.zIndex = '1000';
    notification.style.animation = 'slideIn 0.3s ease-out';

    if (type === 'success') {
        notification.style.background = '#28a745';
    } else if (type === 'error') {
        notification.style.background = '#dc3545';
    } else {
        notification.style.background = '#17a2b8';
    }

    // Add to page
    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.remove();
    }, 3000);
}