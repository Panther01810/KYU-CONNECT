// API Base URL
const API_BASE = 'http://localhost:3001/api';

// Auth functions
async function registerUser(userData) {
  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(userData)
    });

    const data = await response.json();

    if (data.success) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      return { success: true, user: data.user };
    } else {
      return { success: false, error: data.error };
    }
  } catch (error) {
    console.error('Registration error:', error);
    return { success: false, error: 'Network error. Please try again.' };
  }
}

async function loginUser(credentials) {
  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(credentials)
    });

    const data = await response.json();

    if (data.success) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      return { success: true, user: data.user };
    } else {
      return { success: false, error: data.error };
    }
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, error: 'Network error. Please try again.' };
  }
}

async function getCurrentUser() {
  try {
    const token = localStorage.getItem('token');
    if (!token) return null;

    const response = await fetch(`${API_BASE}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (data.success) {
      localStorage.setItem('user', JSON.stringify(data.user));
      return data.user;
    } else {
      // Token invalid, clear storage
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      return null;
    }
  } catch (error) {
    console.error('Get current user error:', error);
    return null;
  }
}

async function logoutUser() {
  try {
    const token = localStorage.getItem('token');
    if (token) {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
    }
  } catch (error) {
    console.error('Logout error:', error);
  } finally {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.reload();
  }
}

async function updateUserProfile(updates) {
  try {
    const token = localStorage.getItem('token');
    if (!token) return { success: false, error: 'Not authenticated' };

    const response = await fetch(`${API_BASE}/auth/update-profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(updates)
    });

    const data = await response.json();

    if (data.success) {
      // Update stored user data
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      const updatedUser = { ...currentUser, ...data.user };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return { success: true, user: data.user };
    } else {
      return { success: false, error: data.error };
    }
  } catch (error) {
    console.error('Update profile error:', error);
    return { success: false, error: 'Network error. Please try again.' };
  }
}

function getStoredUser() {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

function getStoredToken() {
  return localStorage.getItem('token');
}

function isAuthenticated() {
  return !!getStoredToken();
}

function getUserInitials(name) {
  if (!name) return 'KY';
  return name.split(' ').map(part => part[0].toUpperCase()).slice(0, 2).join('');
}

function notifyParentUserChange() {
  if (window.parent && typeof window.parent.updateHeaderUser === 'function') {
    window.parent.updateHeaderUser();
  }
}

async function redirectToHome() {
  const user = await getCurrentUser();
  if (user) {
    changePage('home');
  } else {
    changePage('login');
  }
}

function logoutAndRedirect() {
  clearCurrentUser();
  const parentFrame = window.parent && window.parent.document && window.parent.document.getElementById('content-frame');
  if (parentFrame) {
    parentFrame.src = 'pages/login.html';
    notifyParentUserChange();
    return;
  }
  window.location.href = '../index.html';
}

function clearCurrentUser() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

function createAuthNotice(message, type = 'info') {
  const notice = document.createElement('div');
  notice.className = `auth-notice auth-notice-${type}`;
  notice.textContent = message;
  document.body.prepend(notice);
  setTimeout(() => notice.remove(), 3500);
}

// Initialize auth state on page load
document.addEventListener('DOMContentLoaded', async () => {
  const user = await getCurrentUser();
  if (typeof updateHeaderUser === 'function') {
    updateHeaderUser();
  }
});
