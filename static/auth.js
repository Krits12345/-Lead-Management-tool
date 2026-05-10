const tokenKey = 'leadflow_token';
const authError = document.querySelector('#loginError, #signupError');
const toastContainer = document.getElementById('toastContainer');

function setToken(token) {
    localStorage.setItem(tokenKey, token);
}

function removeToken() {
    localStorage.removeItem(tokenKey);
}

function getToken() {
    return localStorage.getItem(tokenKey);
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 400);
    }, 2500);
}

function setError(elementId, message) {
    const errorEl = document.getElementById(elementId);
    if (!errorEl) return;
    if (message) {
        errorEl.textContent = message;
        errorEl.classList.remove('hidden');
    } else {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
    }
}

async function authRequest(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
    });
    const payload = await res.json();
    return { ok: res.ok, payload };
}

async function handleLogin(event) {
    event.preventDefault();
    setError('loginError', '');
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value.trim();

    const { ok, payload } = await authRequest('/api/auth/login', { email, password });
    if (!ok) {
        setError('loginError', payload.error || 'Login failed');
        showToast(payload.error || 'Login failed', 'danger');
        return;
    }
    setToken(payload.token);
    showToast('Login successful', 'success');
    window.location.href = '/dashboard';
}

async function handleSignup(event) {
    event.preventDefault();
    setError('signupError', '');
    const full_name = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value.trim();
    const confirm_password = document.getElementById('signupConfirm').value.trim();

    if (password !== confirm_password) {
        setError('signupError', 'Passwords do not match');
        return;
    }

    const { ok, payload } = await authRequest('/api/auth/signup', { full_name, email, password, confirm_password });
    if (!ok) {
        setError('signupError', payload.error || 'Signup failed');
        showToast(payload.error || 'Signup failed', 'danger');
        return;
    }
    setToken(payload.token);
    showToast('Account created successfully', 'success');
    window.location.href = '/dashboard';
}

async function handleDemo() {
    const { ok, payload } = await authRequest('/api/auth/demo', {});
    if (!ok) {
        showToast(payload.error || 'Demo login failed', 'danger');
        return;
    }
    setToken(payload.token);
    showToast('Signed in as demo user', 'success');
    window.location.href = '/dashboard';
}

function togglePassword(event) {
    const button = event.currentTarget;
    const targetId = button.dataset.target;
    const input = document.getElementById(targetId);
    if (!input) return;
    if (input.type === 'password') {
        input.type = 'text';
        button.textContent = 'Hide';
    } else {
        input.type = 'password';
        button.textContent = 'Show';
    }
}

function attachPasswordToggles() {
    document.querySelectorAll('.password-toggle').forEach(button => {
        button.addEventListener('click', togglePassword);
    });
}

function initAuthForms() {
    if (document.getElementById('loginForm')) {
        document.getElementById('loginForm').addEventListener('submit', handleLogin);
        document.getElementById('demoUserBtn').addEventListener('click', handleDemo);
    }
    if (document.getElementById('signupForm')) {
        document.getElementById('signupForm').addEventListener('submit', handleSignup);
    }
    attachPasswordToggles();
}

window.addEventListener('DOMContentLoaded', () => {
    if (getToken()) {
        const path = window.location.pathname;
        if (path === '/' || path === '/signup') {
            window.location.href = '/dashboard';
            return;
        }
    }
    initAuthForms();
});
