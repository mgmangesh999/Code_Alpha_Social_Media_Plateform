// ─── State ────────────────────────────────────────────────────────────────────
const API = '/api';
let token = localStorage.getItem('pulse_token');
let currentUser = JSON.parse(localStorage.getItem('pulse_user') || 'null');
let activeCommentPostId = null;

// ─── Auth ─────────────────────────────────────────────────────────────────────
async function register() {
  const username = document.getElementById('reg-username').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const err = document.getElementById('register-error');

  if (!username || !email || !password) {
    err.textContent = 'All fields are required.';
    return;
  }

  const res = await fetch(`${API}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password })
  });
  const data = await res.json();

  if (!res.ok) { err.textContent = data.error; return; }
  saveSession(data);
}

async function login() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const err = document.getElementById('login-error');

  const res = await fetch(`${API}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();

  if (!res.ok) { err.textContent = data.error; return; }
  saveSession(data);
}

function saveSession(data) {
  token = data.token;
  currentUser = data.user;
  localStorage.setItem('pulse_token', token);
  localStorage.setItem('pulse_user', JSON.stringify(currentUser));
  initApp();
}

function logout() {
  localStorage.removeItem('pulse_token');
  localStorage.removeItem('pulse_user');
  token = null;
  currentUser = null;
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
}

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('login-form').classList.add('hidden');
  document.getElementById('register-form').classList.add('hidden');

  if (tab === 'login') {
    document.querySelectorAll('.tab-btn')[0].classList.add('active');
    document.getElementById('login-form').classList.remove('hidden');
  } else {
    document.querySelectorAll('.tab-btn')[1].classList.add('active');
    document.getElementById('register-form').classList.remove('hidden');
  }
}

// ─── Init ─────────────────────────────────────────────────────────────────────
function initApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');

  document.getElementById('sidebar-username').textContent = '@' + currentUser.username;
  document.getElementById('sidebar-avatar').src = currentUser.avatar;
  document.getElementById('compose-avatar').src = currentUser.avatar;
  document.getElementById('comment-user-avatar').src = currentUser.avatar;

  showPage('feed');
  loadSuggestedUsers();
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  document.getElementById(`page-${page}`).classList.remove('hidden');
  const navBtn = document.getElementById(`nav-${page}`);
  if (navBtn) navBtn.classList.add('active');

  if (page === 'feed') loadFeed();
  if (page === 'explore') loadExplore();
}

function showMyProfile() {
  showProfile(currentUser.username);
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('nav-profile').classList.add('active');
}

// ─── API Helper ───────────────────────────────────────────────────────────────
async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  if (res.status === 401) { logout(); return null; }
  return res.json();
}

// ─── Feed ─────────────────────────────────────────────────────────────────────
async function loadFeed() {
  const posts = await api('/posts/feed');
  if (!posts) return;
  const container = document.getElementById('feed-posts');

  if (!posts.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">✨</div><p>Follow some people to see posts here!</p></div>`;
    return;
  }
  container.innerHTML = posts.map(renderPost).join('');
}

// ─── Explore ──────────────────────────────────────────────────────────────────
async function loadExplore() {
  const posts = await api('/posts/explore');
  if (!posts) return;

  const container = document.getElementById('explore-posts');
  if (!posts.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🌍</div><p>No posts yet — be the first!</p></div>`;
    return;
  }
  container.innerHTML = posts.map(renderPost).join('');
}

async function searchUsers() {
  const query = document.getElementById('search-input').value.trim();
  const container = document.getElementById('search-results');

  if (!query) { container.classList.add('hidden'); return; }
  container.classList.remove('hidden');

  const users = await api(`/users/search/${encodeURIComponent(query)}`);
  if (!users) return;

  if (!users.length) {
    container.innerHTML = '<div style="color:var(--text-muted);font-size:13px;padding:8px 0;">No users found</div>';
    return;
  }

  container.innerHTML = users.map(u => `
    <div class="user-result-item" onclick="showProfile('${u.username}')">
      <img class="user-result-avatar" src="${u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`}" alt="" />
      <div>
        <div class="user-result-name">@${u.username}</div>
        <div class="user-result-bio">${u.bio || 'No bio yet'}</div>
      </div>
    </div>
  `).join('');
}

// ─── Post Rendering ───────────────────────────────────────────────────────────
function renderPost(post) {
  const isOwn = post.user_id === currentUser.id;
  const timeAgo = formatTime(post.created_at);
  return `
    <div class="post-card" id="post-${post.id}">
      <div class="post-header">
        <img class="post-avatar" src="${post.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.username}`}"
          alt="" onclick="showProfile('${post.username}')" />
        <div class="post-meta">
          <div class="post-username" onclick="showProfile('${post.username}')">@${post.username}</div>
          <div class="post-time">${timeAgo}</div>
        </div>
        ${isOwn ? `<button class="post-delete" onclick="deletePost(${post.id})" title="Delete">✕</button>` : ''}
      </div>
      <div class="post-content">${escapeHtml(post.content)}</div>
      <div class="post-actions">
        <button class="action-btn ${post.liked_by_me ? 'liked' : ''}"
          onclick="toggleLike(${post.id}, this)">
          ${post.liked_by_me ? '❤️' : '🤍'} <span class="like-count">${post.like_count}</span>
        </button>
        <button class="action-btn" onclick="openComments(${post.id})">
          💬 ${post.comment_count}
        </button>
      </div>
    </div>
  `;
}

// ─── Create Post ──────────────────────────────────────────────────────────────
async function createPost() {
  const content = document.getElementById('post-content').value.trim();
  if (!content) return;

  const post = await api('/posts', {
    method: 'POST',
    body: JSON.stringify({ content })
  });
  if (!post || post.error) return;

  document.getElementById('post-content').value = '';

  // Prepend to feed
  const feedPosts = document.getElementById('feed-posts');
  const emptyState = feedPosts.querySelector('.empty-state');
  if (emptyState) feedPosts.innerHTML = '';

  const div = document.createElement('div');
  div.innerHTML = renderPost({ ...post, liked_by_me: 0 });
  feedPosts.insertBefore(div.firstChild, feedPosts.firstChild);
}

// ─── Delete Post ──────────────────────────────────────────────────────────────
async function deletePost(postId) {
  if (!confirm('Delete this post?')) return;
  const res = await api(`/posts/${postId}`, { method: 'DELETE' });
  if (res && res.success) {
    const el = document.getElementById(`post-${postId}`);
    if (el) el.remove();
  }
}

// ─── Like ─────────────────────────────────────────────────────────────────────
async function toggleLike(postId, btn) {
  const data = await api(`/posts/${postId}/like`, { method: 'POST' });
  if (!data) return;

  btn.className = `action-btn ${data.liked ? 'liked' : ''}`;
  btn.innerHTML = `${data.liked ? '❤️' : '🤍'} <span class="like-count">${data.count}</span>`;
}

// ─── Comments ─────────────────────────────────────────────────────────────────
async function openComments(postId) {
  activeCommentPostId = postId;
  const modal = document.getElementById('comment-modal');
  modal.classList.remove('hidden');

  const comments = await api(`/posts/${postId}/comments`);
  const list = document.getElementById('comments-list');

  if (!comments || !comments.length) {
    list.innerHTML = '<div class="empty-state"><div class="empty-icon">💬</div><p>No comments yet</p></div>';
    return;
  }

  list.innerHTML = comments.map(c => `
    <div class="comment-item">
      <img class="comment-avatar" src="${c.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.username}`}" alt="" />
      <div class="comment-body">
        <div class="comment-username">@${c.username}</div>
        <div class="comment-text">${escapeHtml(c.content)}</div>
        <div class="comment-time">${formatTime(c.created_at)}</div>
      </div>
    </div>
  `).join('');
}

async function submitComment() {
  const input = document.getElementById('comment-input');
  const content = input.value.trim();
  if (!content || !activeCommentPostId) return;

  const comment = await api(`/posts/${activeCommentPostId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ content })
  });
  if (!comment || comment.error) return;

  input.value = '';

  const list = document.getElementById('comments-list');
  const emptyState = list.querySelector('.empty-state');
  if (emptyState) list.innerHTML = '';

  const div = document.createElement('div');
  div.innerHTML = `
    <div class="comment-item">
      <img class="comment-avatar" src="${currentUser.avatar}" alt="" />
      <div class="comment-body">
        <div class="comment-username">@${currentUser.username}</div>
        <div class="comment-text">${escapeHtml(comment.content)}</div>
        <div class="comment-time">just now</div>
      </div>
    </div>
  `;
  list.appendChild(div.firstChild);
  list.scrollTop = list.scrollHeight;

  // Update comment count on post card
  const postCard = document.getElementById(`post-${activeCommentPostId}`);
  if (postCard) {
    const commentBtn = postCard.querySelectorAll('.action-btn')[1];
    if (commentBtn) {
      const count = parseInt(commentBtn.textContent.replace(/\D/g, '')) + 1;
      commentBtn.innerHTML = `💬 ${count}`;
    }
  }
}

function closeCommentModal() {
  document.getElementById('comment-modal').classList.add('hidden');
  activeCommentPostId = null;
}

function closeModal(e) {
  if (e.target === e.currentTarget) closeCommentModal();
}

function closeAiModal(e) {
  if (e.target === e.currentTarget) document.getElementById('ai-modal').classList.add('hidden');
}

// ─── Profile ─────────────────────────────────────────────────────────────────
async function showProfile(username) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  document.getElementById('page-profile').classList.remove('hidden');

  const profile = await api(`/users/${username}`);
  if (!profile) return;

  const isOwn = profile.id === currentUser.id;
  const container = document.getElementById('profile-content');

  container.innerHTML = `
    <div class="profile-header">
      <div class="profile-bg-bar"></div>
      <div class="profile-info">
        <div class="profile-avatar-wrap">
          <img class="profile-avatar" src="${profile.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.username}`}" alt="" />
        </div>
        <div class="profile-details">
          <div class="profile-username">@${profile.username}</div>
          <div class="profile-bio" id="profile-bio-display">${profile.bio || 'No bio yet'}</div>
          <div class="profile-stats">
            <div class="stat"><div class="stat-num">${profile.posts.length}</div><div class="stat-label">Posts</div></div>
            <div class="stat"><div class="stat-num" id="follower-count">${profile.followerCount}</div><div class="stat-label">Followers</div></div>
            <div class="stat"><div class="stat-num">${profile.followingCount}</div><div class="stat-label">Following</div></div>
          </div>
          <div class="profile-actions">
            ${isOwn
              ? `<button class="btn-edit-profile" onclick="editBio('${escapeAttr(profile.bio || '')}')">Edit Bio</button>`
              : `<button class="btn-follow ${profile.isFollowing ? 'following' : ''}"
                  id="follow-btn" onclick="toggleFollow(${profile.id})">
                  ${profile.isFollowing ? 'Following' : '+ Follow'}
                </button>`
            }
          </div>
        </div>
      </div>
    </div>
    <div id="profile-posts" class="posts-list">
      ${profile.posts.length ? profile.posts.map(renderPost).join('') : `<div class="empty-state"><div class="empty-icon">📝</div><p>No posts yet</p></div>`}
    </div>
  `;
}

function editBio(currentBio) {
  const bioDisplay = document.getElementById('profile-bio-display');
  const profileActions = document.querySelector('.profile-actions');

  bioDisplay.innerHTML = `
    <div class="bio-edit-area">
      <textarea id="bio-input" rows="2" placeholder="Tell people about yourself...">${currentBio}</textarea>
      <div class="bio-edit-actions">
        <button class="btn-save" onclick="saveBio()">Save</button>
        <button class="btn-cancel" onclick="showProfile('${currentUser.username}')">Cancel</button>
      </div>
    </div>
  `;
}

async function saveBio() {
  const bio = document.getElementById('bio-input').value.trim();
  await api('/users/profile', {
    method: 'PUT',
    body: JSON.stringify({ bio })
  });
  currentUser.bio = bio;
  localStorage.setItem('pulse_user', JSON.stringify(currentUser));
  showProfile(currentUser.username);
}

async function toggleFollow(userId) {
  const data = await api(`/users/${userId}/follow`, { method: 'POST' });
  if (!data) return;

  const btn = document.getElementById('follow-btn');
  const counter = document.getElementById('follower-count');
  if (!btn) return;

  if (data.following) {
    btn.textContent = 'Following';
    btn.classList.add('following');
    if (counter) counter.textContent = parseInt(counter.textContent) + 1;
  } else {
    btn.textContent = '+ Follow';
    btn.classList.remove('following');
    if (counter) counter.textContent = Math.max(0, parseInt(counter.textContent) - 1);
  }

  loadSuggestedUsers();
}

// ─── Suggested Users ──────────────────────────────────────────────────────────
async function loadSuggestedUsers() {
  const posts = await api('/posts/explore');
  if (!posts) return;

  const seen = new Set([currentUser.id]);
  const users = [];
  for (const post of posts) {
    if (!seen.has(post.user_id)) {
      seen.add(post.user_id);
      users.push({ id: post.user_id, username: post.username, avatar: post.avatar });
    }
    if (users.length >= 6) break;
  }

  const container = document.getElementById('suggested-users');
  if (!users.length) {
    container.innerHTML = '<div style="color:var(--text-dim);font-size:12px;">No suggestions yet</div>';
    return;
  }

  container.innerHTML = users.map(u => `
    <div class="suggested-user">
      <img class="suggested-avatar" src="${u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`}"
        alt="" onclick="showProfile('${u.username}')" />
      <div class="suggested-info">
        <div class="suggested-name" onclick="showProfile('${u.username}')">@${u.username}</div>
      </div>
      <button class="btn-follow-sm" id="suggest-follow-${u.id}" onclick="quickFollow(${u.id}, this)">Follow</button>
    </div>
  `).join('');
}

async function quickFollow(userId, btn) {
  const data = await api(`/users/${userId}/follow`, { method: 'POST' });
  if (!data) return;
  btn.textContent = data.following ? 'Following' : 'Follow';
  btn.className = `btn-follow-sm ${data.following ? 'following' : ''}`;
  if (data.following) loadFeed();
}

// ─── AI Caption ───────────────────────────────────────────────────────────────
function generateCaption() {
  document.getElementById('ai-modal').classList.remove('hidden');
  document.getElementById('ai-result').classList.add('hidden');
  document.getElementById('ai-error').textContent = '';
  document.getElementById('ai-topic').value = '';
}

async function fetchAiCaption() {
  const topic = document.getElementById('ai-topic').value.trim();
  if (!topic) return;

  document.getElementById('ai-loading').classList.remove('hidden');
  document.getElementById('ai-result').classList.add('hidden');
  document.getElementById('ai-error').textContent = '';

  const data = await api('/ai/caption', {
    method: 'POST',
    body: JSON.stringify({ topic })
  });

  document.getElementById('ai-loading').classList.add('hidden');

  if (!data || data.error) {
    document.getElementById('ai-error').textContent = data?.error || 'Failed to generate caption';
    return;
  }

  document.getElementById('ai-caption-text').textContent = data.caption;
  document.getElementById('ai-result').classList.remove('hidden');
}

function useCaption() {
  const caption = document.getElementById('ai-caption-text').textContent;
  document.getElementById('post-content').value = caption;
  document.getElementById('ai-modal').classList.add('hidden');
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);

  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}

function escapeAttr(str) {
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// ─── Keyboard shortcuts ───────────────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.getElementById('comment-modal').classList.add('hidden');
    document.getElementById('ai-modal').classList.add('hidden');
  }
});

// ─── Bootstrap ───────────────────────────────────────────────────────────────
if (token && currentUser) {
  initApp();
}