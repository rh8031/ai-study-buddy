const API = "";
const tokenKey = "ai_study_buddy_token";

const landing = document.getElementById("landing");
const authSection = document.getElementById("authSection");
const dashboard = document.getElementById("dashboard");
const message = document.getElementById("message");
const logoutBtn = document.getElementById("logoutBtn");
const showLoginBtn = document.getElementById("showLoginBtn");
const showSignupBtn = document.getElementById("showSignupBtn");
const heroSignupBtn = document.getElementById("heroSignupBtn");

function getToken() {
  return localStorage.getItem(tokenKey);
}

function setToken(token) {
  localStorage.setItem(tokenKey, token);
}

function clearToken() {
  localStorage.removeItem(tokenKey);
}

function showMessage(text) {
  message.textContent = text;
  message.classList.remove("hidden");
  setTimeout(() => message.classList.add("hidden"), 3000);
}

async function apiFetch(url, options = {}) {
  const headers = options.headers || {};
  headers["Content-Type"] = "application/json";

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(API + url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

function showDashboard(user) {
  landing.classList.add("hidden");
  authSection.classList.add("hidden");
  dashboard.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");
  showLoginBtn.classList.add("hidden");
  showSignupBtn.classList.add("hidden");
  document.getElementById("welcomeText").textContent = `Welcome, ${user.username}`;
  loadChats();
}

function showPublic() {
  landing.classList.remove("hidden");
  authSection.classList.remove("hidden");
  dashboard.classList.add("hidden");
  logoutBtn.classList.add("hidden");
  showLoginBtn.classList.remove("hidden");
  showSignupBtn.classList.remove("hidden");
}

async function checkLogin() {
  if (!getToken()) return showPublic();

  try {
    const data = await apiFetch("/api/me");
    showDashboard(data.user);
  } catch {
    clearToken();
    showPublic();
  }
}

document.getElementById("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    const data = await apiFetch("/api/signup", {
      method: "POST",
      body: JSON.stringify({
        username: document.getElementById("signupUsername").value,
        email: document.getElementById("signupEmail").value,
        password: document.getElementById("signupPassword").value
      })
    });

    setToken(data.token);
    showMessage("Account created.");
    showDashboard(data.user);
  } catch (err) {
    showMessage(err.message);
  }
});

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    const data = await apiFetch("/api/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value,
        password: document.getElementById("loginPassword").value
      })
    });

    setToken(data.token);
    showMessage("Logged in.");
    showDashboard(data.user);
  } catch (err) {
    showMessage(err.message);
  }
});

document.getElementById("chatForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const answerBox = document.getElementById("answerBox");
  const prompt = document.getElementById("promptInput").value;

  answerBox.classList.remove("hidden");
  answerBox.textContent = "Thinking...";

  try {
    const data = await apiFetch("/api/chat", {
      method: "POST",
      body: JSON.stringify({ prompt })
    });

    answerBox.textContent = data.response;
    document.getElementById("promptInput").value = "";
    loadChats();
  } catch (err) {
    answerBox.textContent = err.message;
  }
});

async function loadChats() {
  const chatList = document.getElementById("chatList");
  chatList.innerHTML = "<p>Loading...</p>";

  try {
    const chats = await apiFetch("/api/chats");

    if (chats.length === 0) {
      chatList.innerHTML = "<p>No saved chats yet.</p>";
      return;
    }

    chatList.innerHTML = chats.map(chat => `
      <article class="chat-item">
        <h4>${escapeHtml(chat.title)}</h4>
        <small>${new Date(chat.created_at).toLocaleString()}</small>
        <p><strong>Question:</strong> ${escapeHtml(chat.prompt)}</p>
        <p><strong>Answer:</strong> ${escapeHtml(chat.response)}</p>
        <div class="chat-actions">
          <button onclick="renameChat(${chat.id}, '${escapeQuotes(chat.title)}')">Rename</button>
          <button class="ghost" onclick="deleteChat(${chat.id})">Delete</button>
        </div>
      </article>
    `).join("");
  } catch (err) {
    chatList.innerHTML = `<p>${err.message}</p>`;
  }
}

async function renameChat(id, oldTitle) {
  const title = prompt("Enter a new chat title:", oldTitle);
  if (!title) return;

  try {
    await apiFetch(`/api/chats/${id}`, {
      method: "PUT",
      body: JSON.stringify({ title })
    });

    showMessage("Chat renamed.");
    loadChats();
  } catch (err) {
    showMessage(err.message);
  }
}

async function deleteChat(id) {
  if (!confirm("Delete this saved chat?")) return;

  try {
    await apiFetch(`/api/chats/${id}`, { method: "DELETE" });
    showMessage("Chat deleted.");
    loadChats();
  } catch (err) {
    showMessage(err.message);
  }
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeQuotes(text) {
  return String(text).replaceAll("\\", "\\\\").replaceAll("'", "\\'");
}

logoutBtn.addEventListener("click", () => {
  clearToken();
  showPublic();
});

showLoginBtn.addEventListener("click", () => {
  document.getElementById("loginForm").scrollIntoView({ behavior: "smooth" });
});

showSignupBtn.addEventListener("click", () => {
  document.getElementById("signupForm").scrollIntoView({ behavior: "smooth" });
});

heroSignupBtn.addEventListener("click", () => {
  document.getElementById("signupForm").scrollIntoView({ behavior: "smooth" });
});

checkLogin();
