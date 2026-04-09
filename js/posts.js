// KYU CONNECT Posts API Integration

const API_BASE = 'http://localhost:3001/api';

class PostsManager {
    constructor() {
        this.posts = [];
        this.currentPage = 1;
        this.loading = false;
    }

    async getAuthHeaders() {
        const token = localStorage.getItem('token');
        return token ? { 'Authorization': `Bearer ${token}` } : {};
    }

    async fetchFeed(page = 1, limit = 20) {
        if (this.loading) return;

        this.loading = true;
        try {
            const headers = await this.getAuthHeaders();
            const response = await fetch(`${API_BASE}/posts/feed?page=${page}&limit=${limit}`, {
                headers
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            if (data.success) {
                if (page === 1) {
                    this.posts = data.posts;
                } else {
                    this.posts = [...this.posts, ...data.posts];
                }
                this.currentPage = page;
                return data.posts;
            } else {
                throw new Error(data.error || 'Failed to fetch posts');
            }
        } catch (error) {
            console.error('Error fetching feed:', error);
            throw error;
        } finally {
            this.loading = false;
        }
    }

    async createPost(content, images = [], visibility = 'public', location = '') {
        try {
            const headers = await this.getAuthHeaders();
            const formData = new FormData();

            formData.append('content', content);
            formData.append('visibility', visibility);
            if (location) formData.append('location', location);

            images.forEach(image => {
                formData.append('images', image);
            });

            const response = await fetch(`${API_BASE}/posts`, {
                method: 'POST',
                headers,
                body: formData
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            if (data.success) {
                // Add to posts array at the beginning
                this.posts.unshift(data.post);
                return data.post;
            } else {
                throw new Error(data.error || 'Failed to create post');
            }
        } catch (error) {
            console.error('Error creating post:', error);
            throw error;
        }
    }

    async likePost(postId) {
        try {
            const headers = await this.getAuthHeaders();
            const response = await fetch(`${API_BASE}/posts/${postId}/like`, {
                method: 'POST',
                headers: {
                    ...headers,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            if (data.success) {
                // Update the post in our local array
                const postIndex = this.posts.findIndex(p => p._id === postId);
                if (postIndex !== -1) {
                    this.posts[postIndex] = data.post;
                }
                return data.post;
            } else {
                throw new Error(data.error || 'Failed to like post');
            }
        } catch (error) {
            console.error('Error liking post:', error);
            throw error;
        }
    }

    async addComment(postId, content) {
        try {
            const headers = await this.getAuthHeaders();
            const response = await fetch(`${API_BASE}/posts/${postId}/comment`, {
                method: 'POST',
                headers: {
                    ...headers,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ content })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            if (data.success) {
                // Update the post in our local array
                const postIndex = this.posts.findIndex(p => p._id === postId);
                if (postIndex !== -1) {
                    this.posts[postIndex] = data.post;
                }
                return data.post;
            } else {
                throw new Error(data.error || 'Failed to add comment');
            }
        } catch (error) {
            console.error('Error adding comment:', error);
            throw error;
        }
    }

    renderPost(post) {
        const postElement = document.createElement('div');
        postElement.className = 'post-card';
        postElement.dataset.postId = post._id;

        const timeAgo = this.getTimeAgo(new Date(post.createdAt));
        const authorName = post.author.firstName && post.author.lastName
            ? `${post.author.firstName} ${post.author.lastName}`
            : post.author.username;

        postElement.innerHTML = `
            <div class="post-header">
                <div class="post-avatar">
                    ${post.author.profilePicture
                        ? `<img src="${post.author.profilePicture}" alt="${authorName}">`
                        : authorName.split(' ').map(n => n[0]).join('').toUpperCase()
                    }
                </div>
                <div class="post-author">
                    <strong>${authorName}</strong>
                    <span>${timeAgo} · ${post.author.university || 'KYU'}</span>
                </div>
            </div>
            <div class="post-body">${this.escapeHtml(post.content)}</div>
            ${post.images && post.images.length > 0 ? `
                <div class="post-images">
                    ${post.images.map(img => `<img class="post-image" src="${img}" alt="Post image">`).join('')}
                </div>
            ` : ''}
            <div class="post-actions">
                <button class="feed-action-button like-btn" onclick="postsManager.likePost('${post._id}')">
                    <i class="fas fa-heart"></i> ${post.likes ? post.likes.length : 0}
                </button>
                <button class="feed-action-button comment-btn" onclick="toggleComments('${post._id}')">
                    <i class="fas fa-comment"></i> ${post.comments ? post.comments.length : 0}
                </button>
                <button class="feed-action-button share-btn" onclick="sharePost('${post._id}')">
                    <i class="fas fa-share"></i> ${post.shares ? post.shares.length : 0}
                </button>
            </div>
            <div class="comments-section" id="comments-${post._id}" style="display: none;">
                <div class="comments-list">
                    ${post.comments && post.comments.length > 0 ?
                        post.comments.map(comment => `
                            <div class="comment">
                                <strong>${comment.user.firstName} ${comment.user.lastName}:</strong>
                                ${this.escapeHtml(comment.content)}
                            </div>
                        `).join('') :
                        '<p style="color: var(--text-light); font-style: italic;">No comments yet</p>'
                    }
                </div>
                <div class="comment-input">
                    <input type="text" placeholder="Write a comment..." onkeypress="handleCommentKeyPress(event, '${post._id}')">
                    <button onclick="addComment('${post._id}')">Post</button>
                </div>
            </div>
        `;

        return postElement;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    getTimeAgo(date) {
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) return 'Just now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h`;
        if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d`;
        return date.toLocaleDateString();
    }

    displayPosts(containerId = 'feed-list') {
        const container = document.getElementById(containerId);
        if (!container) return;

        // Clear existing posts
        const existingPosts = container.querySelectorAll('.post-card');
        existingPosts.forEach(post => post.remove());

        // Add new posts
        this.posts.forEach(post => {
            const postElement = this.renderPost(post);
            container.appendChild(postElement);
        });
    }

    async loadMorePosts() {
        if (this.loading) return;
        try {
            await this.fetchFeed(this.currentPage + 1);
            this.displayPosts();
        } catch (error) {
            console.error('Error loading more posts:', error);
        }
    }
}

// Global instance
const postsManager = new PostsManager();

// Global functions for HTML onclick handlers
async function createStory(event) {
    event.preventDefault();

    const textarea = document.querySelector('.status-composer textarea');
    const fileInput = document.querySelector('.status-composer input[type="file"]');
    const content = textarea.value.trim();

    if (!content) {
        alert('Please write something to post');
        return;
    }

    try {
        const images = fileInput.files ? Array.from(fileInput.files) : [];
        const post = await postsManager.createPost(content, images);

        // Clear form
        textarea.value = '';
        fileInput.value = '';

        // Refresh feed
        await postsManager.fetchFeed(1);
        postsManager.displayPosts();

        // Show success message
        showNotification('Post created successfully!', 'success');
    } catch (error) {
        console.error('Error creating post:', error);
        showNotification('Failed to create post. Please try again.', 'error');
    }
}

async function likePost(button) {
    const postCard = button.closest('.post-card');
    const postId = postCard.dataset.postId;

    try {
        const updatedPost = await postsManager.likePost(postId);

        // Update the button
        const likeCount = updatedPost.likes.length;
        button.innerHTML = `<i class="fas fa-heart"></i> ${likeCount}`;

        // Toggle liked state
        const isLiked = updatedPost.likes.some(like => like.user.toString() === getCurrentUser()?._id);
        button.classList.toggle('liked', isLiked);

        showNotification(isLiked ? 'Post liked!' : 'Post unliked!', 'success');
    } catch (error) {
        console.error('Error liking post:', error);
        showNotification('Failed to like post. Please try again.', 'error');
    }
}

function toggleComments(postId) {
    const commentsSection = document.getElementById(`comments-${postId}`);
    commentsSection.style.display = commentsSection.style.display === 'none' ? 'block' : 'none';
}

async function addComment(postId) {
    const input = document.querySelector(`#comments-${postId} .comment-input input`);
    const content = input.value.trim();

    if (!content) return;

    try {
        const updatedPost = await postsManager.addComment(postId, content);

        // Clear input
        input.value = '';

        // Refresh comments
        const commentsList = document.querySelector(`#comments-${postId} .comments-list`);
        commentsList.innerHTML = updatedPost.comments.map(comment => `
            <div class="comment">
                <strong>${comment.user.firstName} ${comment.user.lastName}:</strong>
                ${postsManager.escapeHtml(comment.content)}
            </div>
        `).join('');

        // Update comment count
        const commentBtn = document.querySelector(`[onclick="toggleComments('${postId}')"]`);
        commentBtn.innerHTML = `<i class="fas fa-comment"></i> ${updatedPost.comments.length}`;

        showNotification('Comment added!', 'success');
    } catch (error) {
        console.error('Error adding comment:', error);
        showNotification('Failed to add comment. Please try again.', 'error');
    }
}

function handleCommentKeyPress(event, postId) {
    if (event.key === 'Enter') {
        addComment(postId);
    }
}

function sharePost(postId) {
    // For now, just show a notification
    showNotification('Share functionality coming soon!', 'info');
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;

    // Add to page
    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// Initialize posts when page loads
document.addEventListener('DOMContentLoaded', async function() {
    try {
        await postsManager.fetchFeed();
        postsManager.displayPosts();
    } catch (error) {
        console.error('Error loading posts:', error);
        // Show fallback content or error message
        const feedList = document.getElementById('feed-list');
        if (feedList) {
            feedList.innerHTML = '<p style="text-align: center; color: var(--text-light);">Unable to load posts. Please check your connection.</p>';
        }
    }
});