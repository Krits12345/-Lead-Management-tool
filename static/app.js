const tokenKey = 'leadflow_token';
const statusOptions = ['New', 'Contacted', 'Qualified', 'Proposal Sent', 'Won', 'Lost'];
let activeStatus = 'All';
let selectedLead = null;
let leads = [];
const aiState = { suggestions: [] };

const filterButtons = document.getElementById('filterButtons');
const leadList = document.getElementById('leadList');
const analyticsCards = document.getElementById('analyticsCards');
const addLeadBtn = document.getElementById('addLeadBtn');
const addLeadModal = document.getElementById('addLeadModal');
const leadDialog = document.getElementById('leadDialog');
const searchInput = document.getElementById('searchInput');
const logoutBtn = document.getElementById('logoutBtn');
const userGreeting = document.getElementById('userGreeting');
const toastContainer = document.getElementById('toastContainer');

const leadName = document.getElementById('leadName');
const leadCompany = document.getElementById('leadCompany');
const leadPhone = document.getElementById('leadPhone');
const saveLeadBtn = document.getElementById('saveLeadBtn');

const dialogTitle = document.getElementById('dialogTitle');
const dialogMeta = document.getElementById('dialogMeta');
const leadStatusSelect = document.getElementById('leadStatusSelect');
const timelineItems = document.getElementById('timelineItems');
const aiSuggestions = document.getElementById('aiSuggestions');
const aiSuggestionList = document.getElementById('aiSuggestionList');
const noteContent = document.getElementById('noteContent');
const hasFollowup = document.getElementById('hasFollowup');
const followupDatetime = document.getElementById('followupDatetime');
const saveNoteBtn = document.getElementById('saveNoteBtn');

function getToken() {
    return localStorage.getItem(tokenKey);
}

function setToken(token) {
    if (token) {
        localStorage.setItem(tokenKey, token);
    }
}

function removeToken() {
    localStorage.removeItem(tokenKey);
}

function apiHeaders(includeJson = true) {
    const headers = {};
    if (includeJson) {
        headers['Content-Type'] = 'application/json';
    }
    const token = getToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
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

function handleUnauthorized() {
    removeToken();
    showToast('Session expired, please log in again.', 'danger');
    window.location.href = '/';
}

function buildFilters() {
    const buttons = ['All', ...statusOptions];
    filterButtons.innerHTML = buttons.map(status => `
        <button class="filter-chip ${activeStatus === status ? 'active' : ''}" data-status="${status}">${status}</button>
    `).join('');
}

function formatDateTime(value) {
    if (!value) return '';
    const date = new Date(value);
    return date.toLocaleString();
}

function timeAgo(value) {
    if (!value) return 'No notes yet';
    const date = new Date(value);
    const diff = Date.now() - date;
    const minutes = Math.round(diff / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
}

function isToday(value) {
    if (!value) return false;
    const date = new Date(value);
    const now = new Date();
    return date.toDateString() === now.toDateString();
}

function getBadgeClass(status) {
    return `status-badge badge-${status.replace(/ /g, '\\ ')}`;
}

function isOverdue(value) {
    if (!value) return false;
    return new Date(value) < new Date();
}

function calculateLeadRisk(lead) {
    const lastNoteDate = lead.last_note_at ? new Date(lead.last_note_at) : null;
    const noActivity = !lastNoteDate || (Date.now() - lastNoteDate.getTime()) > 14 * 24 * 60 * 60 * 1000;
    const overdue = lead.followup_at && isOverdue(lead.followup_at);
    const stuckStatus = ['Contacted', 'Qualified'].includes(lead.status) && noActivity;
    if (overdue) {
        return { highRisk: true, reason: 'Overdue follow-up' };
    }
    if (stuckStatus) {
        return { highRisk: true, reason: `Status stuck in ${lead.status}` };
    }
    if (noActivity && lead.last_note_at) {
        return { highRisk: true, reason: 'No discussion in >14 days' };
    }
    return { highRisk: false, reason: '' };
}

function renderAnalytics() {
    const totalLeads = leads.length;
    const todayFollowups = leads.filter(lead => lead.followup_at && isToday(lead.followup_at)).length;
    const overdueFollowups = leads.filter(lead => lead.followup_at && isOverdue(lead.followup_at)).length;
    const wonLeads = leads.filter(lead => lead.status === 'Won').length;
    const conversionRate = totalLeads ? Math.round((wonLeads / totalLeads) * 100) : 0;

    analyticsCards.innerHTML = `
        <div class="analytics-card">
            <span>Total Leads</span>
            <strong>${totalLeads}</strong>
        </div>
        <div class="analytics-card">
            <span>Today’s Follow-ups</span>
            <strong>${todayFollowups}</strong>
        </div>
        <div class="analytics-card">
            <span>Overdue</span>
            <strong>${overdueFollowups}</strong>
        </div>
        <div class="analytics-card">
            <span>Conversion</span>
            <strong>${conversionRate}%</strong>
        </div>
    `;
}

function buildNoteSummaryContent(content) {
    if (!content || content.length < 80) return null;
    const sentences = content.split(/(?<=[.!?])\s+/).filter(Boolean);
    const summary = [];
    for (const sentence of sentences) {
        if (summary.length >= 2) break;
        if (sentence.length > 30) summary.push(sentence.trim());
    }
    if (!summary.length && sentences.length) {
        summary.push(sentences[0].trim());
    }
    return summary.length ? summary : null;
}

function buildAiSuggestions(noteText, currentStatus) {
    const text = noteText.toLowerCase();
    const suggestions = new Set();

    if (text.includes('pricing') || text.includes('price')) {
        suggestions.add('Send pricing deck');
    }
    if (text.includes('demo')) {
        suggestions.add('Schedule product demo');
    }
    if (text.includes('budget')) {
        suggestions.add('Discuss enterprise pricing');
    }
    if (text.includes('proposal')) {
        suggestions.add('Follow up on proposal feedback');
    }
    if (text.includes('contract')) {
        suggestions.add('Review contract terms');
    }
    if (text.includes('decision') || text.includes('approval') || text.includes('boss')) {
        suggestions.add('Confirm internal approval timeline');
    }
    if (text.includes('demo') || text.includes('proposal')) {
        suggestions.add('Move lead to Qualified');
    }
    if (text.includes('budget') && currentStatus === 'Contacted') {
        suggestions.add('Move lead to Qualified');
    }
    if (!suggestions.size) {
        suggestions.add('Review the note and choose a next action');
        suggestions.add('Consider a follow-up in 2 days');
        if (currentStatus === 'New') {
            suggestions.add('Move lead to Contacted');
        } else if (currentStatus === 'Contacted') {
            suggestions.add('Move lead to Qualified');
        }
    }
    return Array.from(suggestions).slice(0, 4);
}

function renderLeadCard(lead) {
    const riskInfo = calculateLeadRisk(lead);
    const followupClass = lead.followup_at && isOverdue(lead.followup_at) ? 'overdue' : '';

    return `
        <div class="lead-card" data-id="${lead.id}">
            <div class="lead-row-top">
                <div>
                    <h3>${lead.name}</h3>
                    <p>${lead.company || 'No company'} • ${lead.phone || 'No phone'}</p>
                </div>
                <div class="lead-card-meta">
                    <span class="${getBadgeClass(lead.status)}">${lead.status}</span>
                    ${riskInfo.highRisk ? `<span class="risk-badge">⚠️ High Risk</span>` : ''}
                </div>
            </div>
            <div class="meta-row">
                <span>${lead.last_note || 'No notes yet'}</span>
                <span>${timeAgo(lead.last_note_at)}</span>
                ${lead.followup_at ? `<span class="followup-pill ${followupClass}">Follow-up: ${formatDateTime(lead.followup_at)}</span>` : ''}
            </div>
            ${riskInfo.highRisk ? `<div class="risk-note">${riskInfo.reason}</div>` : ''}
        </div>
    `;
}

function renderLeads() {
    const searchText = searchInput.value.trim().toLowerCase();
    let filteredLeads = leads;
    if (activeStatus !== 'All') {
        filteredLeads = filteredLeads.filter(lead => lead.status === activeStatus);
    }
    if (searchText) {
        filteredLeads = filteredLeads.filter(lead => lead.name.toLowerCase().includes(searchText));
    }
    const followups = filteredLeads.filter(lead => lead.followup_at);
    const noFollowups = filteredLeads.filter(lead => !lead.followup_at);
    leadList.innerHTML = [...followups, ...noFollowups].map(renderLeadCard).join('') || '<p>No leads found.</p>';
}

function renderAiSuggestions() {
    if (!aiState.suggestions.length) {
        aiSuggestions.classList.add('hidden');
        return;
    }
    aiSuggestionList.innerHTML = aiState.suggestions.map(suggestion => `
        <li>${suggestion}</li>
    `).join('');
    aiSuggestions.classList.remove('hidden');
}

function renderTimelineItems(notes) {
    return notes.map(note => {
        const summaryItems = buildNoteSummaryContent(note.content);
        const summaryHtml = summaryItems ? `
            <div class="ai-summary">
                <strong>📝 AI Summary</strong>
                <ul>${summaryItems.map(item => `<li>${item}</li>`).join('')}</ul>
            </div>
        ` : '';
        return `
            <div class="timeline-item">
                <p>${note.content}</p>
                <time>${formatDateTime(note.created_at)}${note.followup_at ? ' • follow-up: ' + formatDateTime(note.followup_at) : ''}</time>
                ${summaryHtml}
            </div>
        `;
    }).join('');
}

async function loadUser() {
    const token = getToken();
    if (!token) {
        window.location.href = '/';
        return;
    }
    const res = await fetch('/api/auth/me', {
        headers: apiHeaders(false),
    });
    if (!res.ok) {
        handleUnauthorized();
        return;
    }
    const user = await res.json();
    userGreeting.textContent = `Welcome back, ${user.full_name.split(' ')[0]} 👋`;
}

async function loadLeads() {
    const query = new URLSearchParams();
    if (activeStatus !== 'All') query.append('status', activeStatus);
    if (searchInput.value.trim()) query.append('search', searchInput.value.trim());
    const res = await fetch(`/api/leads?${query}`, {
        headers: apiHeaders(false),
    });
    if (res.status === 401) {
        handleUnauthorized();
        return;
    }
    if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        showToast(error.error || 'Unable to load leads', 'danger');
        return;
    }
    leads = await res.json();
    renderAnalytics();
    renderLeads();
}

function showModal(modal) {
    modal.classList.remove('hidden');
}

function hideModal(modal) {
    modal.classList.add('hidden');
}

function attachCloseButtons() {
    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => {
            hideModal(btn.closest('.modal'));
        });
    });
}

async function openLeadDialog(id) {
    const res = await fetch(`/api/leads/${id}`, {
        headers: apiHeaders(false),
    });
    if (res.status === 401) {
        handleUnauthorized();
        return;
    }
    if (!res.ok) return;
    const lead = await res.json();
    selectedLead = lead;
    const latestNote = lead.notes && lead.notes.length ? lead.notes[0] : null;
    aiState.suggestions = latestNote ? buildAiSuggestions(latestNote.content, lead.status) : [];
    dialogTitle.textContent = `${lead.name}${lead.company ? ' (' + lead.company + ')' : ''}`;
    dialogMeta.textContent = lead.phone ? `Phone: ${lead.phone}` : 'No phone number';
    leadStatusSelect.innerHTML = statusOptions.map(status => `
        <option value="${status}" ${status === lead.status ? 'selected' : ''}>${status}</option>
    `).join('');
    timelineItems.innerHTML = renderTimelineItems(lead.notes);
    noteContent.value = '';
    hasFollowup.checked = false;
    followupDatetime.value = '';
    followupDatetime.disabled = true;
    renderAiSuggestions();
    showModal(leadDialog);
}

async function saveNewLead() {
    const body = {
        name: leadName.value.trim(),
        company: leadCompany.value.trim(),
        phone: leadPhone.value.trim(),
    };
    const res = await fetch('/api/leads', {
        method: 'POST',
        headers: apiHeaders(true),
        body: JSON.stringify(body),
    });
    if (res.status === 401) {
        handleUnauthorized();
        return;
    }
    if (res.ok) {
        leadName.value = '';
        leadCompany.value = '';
        leadPhone.value = '';
        hideModal(addLeadModal);
        await loadLeads();
        showToast('Lead added successfully', 'success');
    } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Could not save lead', 'danger');
    }
}

async function saveNote() {
    if (!selectedLead) return;
    const content = noteContent.value.trim();
    if (!content) {
        showToast('Please add a note text.', 'danger');
        return;
    }
    const body = {
        content,
        status: leadStatusSelect.value,
        followup_at: hasFollowup.checked ? followupDatetime.value : null,
    };
    saveNoteBtn.disabled = true;
    saveNoteBtn.textContent = 'Saving...';
    const res = await fetch(`/api/leads/${selectedLead.id}/notes`, {
        method: 'POST',
        headers: apiHeaders(true),
        body: JSON.stringify(body),
    });
    saveNoteBtn.disabled = false;
    saveNoteBtn.textContent = 'Save Note';
    if (res.status === 401) {
        handleUnauthorized();
        return;
    }
    if (res.ok) {
        aiState.suggestions = buildAiSuggestions(content, leadStatusSelect.value);
        await loadLeads();
        await openLeadDialog(selectedLead.id);
        noteContent.value = '';
        renderAiSuggestions();
        showToast('Note saved successfully', 'success');
    } else {
        const err = await res.json();
        showToast(err.error || 'Could not save note', 'danger');
    }
}

function attachEvents() {
    addLeadBtn.addEventListener('click', () => showModal(addLeadModal));
    saveLeadBtn.addEventListener('click', saveNewLead);
    saveNoteBtn.addEventListener('click', saveNote);
    hasFollowup.addEventListener('change', () => {
        followupDatetime.disabled = !hasFollowup.checked;
    });
    filterButtons.addEventListener('click', event => {
        const btn = event.target.closest('button');
        if (!btn) return;
        activeStatus = btn.dataset.status;
        buildFilters();
        loadLeads();
    });
    searchInput.addEventListener('input', () => {
        loadLeads();
    });
    leadList.addEventListener('click', event => {
        const card = event.target.closest('.lead-card');
        if (!card) return;
        openLeadDialog(card.dataset.id);
    });
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            removeToken();
            window.location.href = '/';
        });
    }
}

function init() {
    buildFilters();
    attachCloseButtons();
    attachEvents();
    loadUser();
    loadLeads();
}

init();
