/**
 * GroupSpace Dashboard Controller
 * Full client-side application state and view manager.
 */

let currentUser = null;
let currentGroupId = null;
let currentGroupDetails = null;
let currentTab = 'overview';
let personalSubTab = 'NOTE';
let activeTopicId = null;
let reviewTaskId = null;
let searchDebounceTimer = null;

// ================= INITIALIZATION ================= //
document.addEventListener('DOMContentLoaded', async () => {
  currentUser = await checkAuth();
  if (!currentUser) return;

  // Start presence heartbeat polling (2-minute window)
  startPresenceHeartbeat();

  // Setup user UI if present
  const uFullNameEl = document.getElementById('userFullName');
  if (uFullNameEl) uFullNameEl.textContent = currentUser.fullName;
  const uAvatarEl = document.getElementById('userAvatar');
  if (uAvatarEl) uAvatarEl.textContent = currentUser.avatarInitials || 'GS';
  updateSidebarProfileCard();

  // Load workspaces list
  await loadWorkspacesDropdown();
});

function startPresenceHeartbeat() {
  const sendHeartbeat = () => {
    apiFetch('/api/auth/heartbeat', { method: 'POST' }).catch(() => {});
  };
  sendHeartbeat();
  setInterval(sendHeartbeat, 60000);
  window.addEventListener('focus', sendHeartbeat);
}

// ================= WORKSPACE SWITCHER ================= //
async function loadWorkspacesDropdown() {
  try {
    // Check explicit URL workspace selection before auto-entering any dashboard
    const urlParams = new URLSearchParams(window.location.search);
    const urlGroupId = urlParams.get('groupId') || urlParams.get('workspaceId') || urlParams.get('workspace_id');
    const storedGroupId = localStorage.getItem('groupspace_active_group_id');
    const isPersonalReturn = urlParams.get('tab') === 'personal' && Boolean(storedGroupId);

    if (!urlGroupId && !isPersonalReturn) {
      window.location.replace('workspaces.html');
      return;
    }

    const res = await apiFetch('/api/groups');
    const switcher = document.getElementById('groupSwitcher');
    switcher.innerHTML = '';

    if (!res.data || res.data.length === 0) {
      // Show empty state inside dashboard instead of redirecting
      showDashboardEmptyState();
      return;
    }

    let selectedId = urlGroupId || storedGroupId;
    const exists = res.data.find(g => String(g.id) === String(selectedId));
    if (!exists) {
      window.location.replace('workspaces.html');
      return;
    }

    res.data.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = `${g.name} (${g.role})`;
      if (String(g.id) === String(selectedId)) {
        opt.selected = true;
      }
      switcher.appendChild(opt);
    });

    window.currentGroupId = Number(selectedId);
    switchWorkspace(selectedId);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function showDashboardEmptyState() {
  // Update sidebar switcher to show placeholder
  const switcher = document.getElementById('groupSwitcher');
  if (switcher) {
    switcher.innerHTML = '<option value="">No workspaces yet</option>';
    switcher.disabled = true;
  }

  // Hide action button & join code badge
  const actionBtn = document.getElementById('primaryActionBtn');
  const joinBadge = document.getElementById('joinCodeBadge');
  if (actionBtn) actionBtn.style.display = 'none';
  if (joinBadge) joinBadge.style.display = 'none';

  // Replace main content with an accessible, tokenized empty state
  const main = document.querySelector('.dashboard-main');
  if (!main) return;

  main.innerHTML = `
    <div style="
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; min-height: 100vh; padding: 40px 24px;
      text-align: center; background: var(--background);
    ">
      <div style="
        background: var(--card); border-radius: 20px; padding: 52px 44px;
        max-width: 520px; width: 100%;
        box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
        border: 1px solid var(--border);
      ">
        <h2 style="font-size: 1.75rem; font-weight: 800; color: var(--foreground); margin-bottom: 12px; letter-spacing: -0.02em;">
          Welcome to GroupSpace
        </h2>
        <p style="color: var(--muted-foreground); font-size: 0.95rem; line-height: 1.6; margin-bottom: 32px; max-width: 380px; margin-left: auto; margin-right: auto;">
          You're all set! Create your first workspace to start collaborating with your team on tasks, notes, expenses, and discussions.
        </p>
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <a href="workspaces.html" class="btn-primary" style="
            display: flex; align-items: center; justify-content: center; gap: 8px;
            padding: 13px 28px; background: var(--primary); color: #ffffff;
            border-radius: 10px; font-weight: 700; font-size: 0.95rem;
            text-decoration: none; box-shadow: 0 4px 14px rgba(37,99,235,0.25);
          ">+ Create Your First Workspace</a>
          <a href="workspaces.html" class="btn-outline" style="
            display: flex; align-items: center; justify-content: center; gap: 8px;
            padding: 12px 28px; background: transparent; color: var(--foreground);
            border: 1px solid var(--border); border-radius: 10px;
            font-weight: 600; font-size: 0.95rem; text-decoration: none;
          ">Join with Invite Code</a>
        </div>
        <div style="
          margin-top: 32px; padding-top: 24px; border-top: 1px solid var(--border);
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px;
        ">
          <div style="padding: 10px 8px; background: var(--muted); border-radius: 8px; border: 1px solid var(--border);">
            <div style="font-size: 0.82rem; font-weight: 600; color: var(--foreground);">Kanban Tasks</div>
          </div>
          <div style="padding: 10px 8px; background: var(--muted); border-radius: 8px; border: 1px solid var(--border);">
            <div style="font-size: 0.82rem; font-weight: 600; color: var(--foreground);">Discussions</div>
          </div>
          <div style="padding: 10px 8px; background: var(--muted); border-radius: 8px; border: 1px solid var(--border);">
            <div style="font-size: 0.82rem; font-weight: 600; color: var(--foreground);">Expenses</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function switchWorkspace(groupId) {
  if (!groupId) return;
  currentGroupId = Number(groupId);
  window.currentGroupId = currentGroupId;
  localStorage.setItem('groupspace_active_group_id', currentGroupId);
  if (window.history && typeof window.history.replaceState === 'function') {
    const url = new URL(window.location.href);
    url.searchParams.set('groupId', currentGroupId);
    window.history.replaceState({}, '', url.toString());
  }

  // Reset discussions state to prevent leaking previous workspace topic/comments
  activeTopicId = null;
  const activeTopicTitle = document.getElementById('activeTopicTitle');
  if (activeTopicTitle) activeTopicTitle.textContent = 'Select a Topic';
  const activeTopicMeta = document.getElementById('activeTopicMeta');
  if (activeTopicMeta) activeTopicMeta.textContent = '';
  const activeTopicAttachments = document.getElementById('activeTopicAttachments');
  if (activeTopicAttachments) activeTopicAttachments.innerHTML = '';
  pendingTopicAttachments = [];
  pendingCommentAttachments = [];
  if (typeof renderTopicAttachmentsPreview === 'function') renderTopicAttachmentsPreview();
  if (typeof renderCommentAttachmentsPreview === 'function') renderCommentAttachmentsPreview();
  const commentsContainer = document.getElementById('commentsContainer');
  if (commentsContainer) {
    commentsContainer.innerHTML = '<p style="color:var(--gray); text-align:center; padding:30px;">Click on a topic to view its replies and thread discussion.</p>';
  }
  const postCommentForm = document.getElementById('postCommentForm');
  if (postCommentForm) postCommentForm.style.display = 'none';
  if (typeof window.resetDiscussionMentions === 'function') {
    window.resetDiscussionMentions();
  }
  if (typeof window.refreshAppFeed === 'function') {
    window.refreshAppFeed();
  }

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}`);
    currentGroupDetails = res.data;
    window.currentGroupDetails = currentGroupDetails;
    window.currentGroupId = currentGroupId;

    // Update Header
    const jcBadge = document.getElementById('joinCodeBadge');
    if (jcBadge) {
      jcBadge.style.display = 'flex';
      const djc = document.getElementById('displayJoinCode');
      if (djc) djc.textContent = currentGroupDetails.join_code;
    }
    const roleBadge = document.getElementById('userRoleBadge');
    if (roleBadge) {
      const r = String(currentGroupDetails.role || '').toLowerCase();
      roleBadge.textContent = r === 'co_leader' ? 'Co-Leader' : (r === 'leader' ? 'Leader' : 'Member');
      roleBadge.className = `status ${r === 'leader' || r === 'co_leader' ? 'online' : 'pending'}`;
    }

    // Populate dropdowns that depend on group members
    populateMemberDropdowns(currentGroupDetails.members || []);

    // Check if URL requested a specific tab (e.g. ?tab=personal)
    const urlParams = new URLSearchParams(window.location.search);
    const requestedTab = urlParams.get('tab');
    if (requestedTab && ['overview', 'tasks', 'calendar', 'notebook', 'expenses', 'discussions', 'personal'].includes(requestedTab)) {
      switchTab(requestedTab);
      return;
    }

    // Refresh active view
    refreshCurrentView();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function copyJoinCode() {
  if (!currentGroupDetails) return;
  navigator.clipboard.writeText(currentGroupDetails.join_code);
  showToast(`Invite code ${currentGroupDetails.join_code} copied to clipboard!`, 'success');
}

function renderTaskAssigneeChecklist(members) {
  const checklist = document.getElementById('taskAssigneeChecklist');
  const allChk = document.getElementById('taskAssignAllChk');
  if (allChk) allChk.checked = false;
  if (!checklist) return;

  checklist.innerHTML = (members || []).map(m => `
    <label style="display:flex; align-items:center; gap:8px; font-size:12.5px; cursor:pointer; margin:0; padding:2px 0;">
      <input type="checkbox" class="task-assignee-chk" value="${m.user_id}" onchange="syncTaskAssigneeSelection()" style="width:15px; height:15px; cursor:pointer;">
      <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(m.full_name)} <span style="color:var(--muted-foreground); font-size:11px;">(${escapeHtml(m.role)})</span></span>
    </label>
  `).join('');
  syncTaskAssigneeSelection();
}

function toggleAllTaskAssignees(checked) {
  document.querySelectorAll('.task-assignee-chk').forEach(chk => {
    chk.checked = Boolean(checked);
  });
  syncTaskAssigneeSelection();
}

function syncTaskAssigneeSelection() {
  const chks = Array.from(document.querySelectorAll('.task-assignee-chk'));
  const selected = chks.filter(c => c.checked);
  const allChk = document.getElementById('taskAssignAllChk');
  const badge = document.getElementById('taskAssigneeCountBadge');
  const separateWrap = document.getElementById('taskSeparatePerMemberWrap');
  const separateChk = document.getElementById('taskSeparatePerMember');
  const taskAssignee = document.getElementById('taskAssignee');

  const allSelected = chks.length > 0 && selected.length === chks.length;
  if (allChk) allChk.checked = allSelected;

  if (badge) {
    if (selected.length === 0) badge.textContent = 'Unassigned';
    else if (allSelected) badge.textContent = `All Members (${selected.length})`;
    else badge.textContent = `${selected.length} selected`;
  }

  if (separateWrap) {
    const showSeparate = selected.length > 1;
    separateWrap.style.display = showSeparate ? 'flex' : 'none';
    if (!showSeparate && separateChk) separateChk.checked = false;
  }

  if (taskAssignee && !taskAssignee.disabled) {
    taskAssignee.value = selected[0] ? selected[0].value : '';
  }
}

window.toggleAllTaskAssignees = toggleAllTaskAssignees;
window.syncTaskAssigneeSelection = syncTaskAssigneeSelection;

function populateMemberDropdowns(members) {
  const taskAssignee = document.getElementById('taskAssignee');
  const taskPicker = document.getElementById('taskAssigneePicker');
  const countBadge = document.getElementById('taskAssigneeCountBadge');
  const expPaidBy = document.getElementById('expPaidBy');
  const taskNote = document.getElementById('taskAssigneeNote');

  if (taskAssignee) {
    const isLeader = currentGroupDetails && (currentGroupDetails.role === 'leader' || currentGroupDetails.role === 'co_leader');
    if (!isLeader && currentUser) {
      taskAssignee.style.display = 'block';
      taskAssignee.innerHTML = `<option value="${currentUser.id}" selected>${escapeHtml(currentUser.full_name || 'Myself')} (You - Self-Assigned)</option>`;
      taskAssignee.disabled = true;
      taskAssignee.title = 'Members can only create tasks for themselves (submits to Leader Pending Approval queue).';
      if (taskPicker) taskPicker.style.display = 'none';
      if (countBadge) countBadge.style.display = 'none';
      if (taskNote) taskNote.style.display = 'block';
    } else {
      taskAssignee.style.display = 'none';
      taskAssignee.disabled = false;
      taskAssignee.title = 'Assign to one or more team members, or leave unassigned';
      if (taskNote) taskNote.style.display = 'none';
      if (taskPicker) taskPicker.style.display = 'block';
      if (countBadge) countBadge.style.display = 'inline';
      taskAssignee.innerHTML = '<option value="">Unassigned</option>' + members.map(m => `
        <option value="${m.user_id}">${escapeHtml(m.full_name)} (${m.role})</option>
      `).join('');
      renderTaskAssigneeChecklist(members);
    }
  }

  renderExpenseSplitBreakdown();
  if (expPaidBy) {
    expPaidBy.innerHTML = members.map(m => `
      <option value="${m.user_id}" ${m.user_id === currentUser.id ? 'selected' : ''}>${escapeHtml(m.full_name)}</option>
    `).join('');
  }
}

function openCreateTaskModal(e = null) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  const taskAssignee = document.getElementById('taskAssignee');
  const taskPicker = document.getElementById('taskAssigneePicker');
  const countBadge = document.getElementById('taskAssigneeCountBadge');
  const taskNote = document.getElementById('taskAssigneeNote');
  const separateChk = document.getElementById('taskSeparatePerMember');
  if (separateChk) separateChk.checked = false;
  const isLeader = currentGroupDetails && (currentGroupDetails.role === 'leader' || currentGroupDetails.role === 'co_leader');

  if (taskAssignee) {
    if (!isLeader && currentUser) {
      taskAssignee.style.display = 'block';
      taskAssignee.innerHTML = `<option value="${currentUser.id}" selected>${escapeHtml(currentUser.full_name || 'Myself')} (You - Self-Assigned)</option>`;
      taskAssignee.disabled = true;
      taskAssignee.title = 'Members can only create tasks for themselves (submits to Leader Pending Approval queue).';
      if (taskPicker) taskPicker.style.display = 'none';
      if (countBadge) countBadge.style.display = 'none';
      if (taskNote) taskNote.style.display = 'block';
    } else {
      taskAssignee.style.display = 'none';
      taskAssignee.disabled = false;
      if (taskPicker) taskPicker.style.display = 'block';
      if (countBadge) countBadge.style.display = 'inline';
      if (taskNote) taskNote.style.display = 'none';
      const members = (currentGroupDetails && Array.isArray(currentGroupDetails.members)) ? currentGroupDetails.members : [];
      renderTaskAssigneeChecklist(members);
    }
  }
  openModal('createTaskModal');
}
window.openCreateTaskModal = openCreateTaskModal;

// ================= MOBILE SIDEBAR DRAWER TOGGLE ================= //
function toggleMobileSidebar(forceState) {
  const sidebar = document.getElementById('dashboardSidebar') || document.querySelector('.dashboard-sidebar');
  const overlay = document.getElementById('sidebarDrawerOverlay');
  if (!sidebar) return;

  const isOpen = typeof forceState === 'boolean' ? forceState : !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', isOpen);
  if (overlay) {
    overlay.classList.toggle('open', isOpen);
  }
}

// ================= TAB NAVIGATION ================= //
function switchTab(tabName, options = {}) {
  currentTab = tabName;
  toggleMobileSidebar(false);

  // Update sidebar menu active state
  const menuItems = document.querySelectorAll('#sidebarMenu li');
  const tabNames = ['overview', 'tasks', 'calendar', 'notebook', 'expenses', 'discussions', 'personal'];
  menuItems.forEach((li, idx) => {
    if (tabNames[idx] === tabName) {
      li.classList.add('active');
    } else {
      li.classList.remove('active');
    }
  });

  // Hide all views, show selected
  document.querySelectorAll('.tab-view').forEach(view => {
    view.style.display = 'none';
  });

  const target = document.getElementById(`tab-${tabName}`);
  if (target) target.style.display = 'block';

  // Update header text and primary action button
  const titleMap = {
    overview: 'Homespace',
    tasks: 'Kanban Task Board',
    calendar: 'Team Calendar',
    notebook: 'Collaborative Notebook',
    expenses: 'Expense Ledger & Net Split',
    discussions: 'Topics & Discussions',
    personal: 'Isolated Personal Space'
  };

  const subtitleMap = {
    overview: `Homespace for ${currentGroupDetails ? currentGroupDetails.name : 'Workspace'}`
  };

  const actionMap = {
    overview: '+ Quick Task',
    tasks: '+ Create Task',
    calendar: '+ Add Event',
    notebook: '+ New Document',
    expenses: '+ Add Expense',
    discussions: '+ New Topic',
    personal: personalSubTab === 'TASK' ? '+ Add To-Do' : (personalSubTab === 'EXPENSE' ? '+ Log Expense' : '+ New Note')
  };

  document.getElementById('viewTitle').textContent = titleMap[tabName] || 'Dashboard';
  document.getElementById('viewSubtitle').textContent = subtitleMap[tabName] || '';
  const primaryBtn = document.getElementById('primaryActionBtn');
  if (primaryBtn) {
    primaryBtn.textContent = actionMap[tabName] || '+ Action';
    primaryBtn.style.display = tabName === 'notebook' ? 'none' : '';
  }
  const headerSettleBtn = document.getElementById('headerSettleUpBtn');
  if (headerSettleBtn) headerSettleBtn.style.display = tabName === 'expenses' ? 'inline-flex' : 'none';

  if (options && options.skipRefresh) {
    return Promise.resolve();
  }
  return Promise.resolve(refreshCurrentView());
}

function handlePrimaryAction(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (currentTab === 'tasks' || currentTab === 'overview') openCreateTaskModal(e);
  else if (currentTab === 'calendar') openAddEventModal();
  else if (currentTab === 'notebook') openCreateNoteModal();
  else if (currentTab === 'expenses') openModal('createExpenseModal');
  else if (currentTab === 'discussions') openModal('createTopicModal');
  else if (currentTab === 'personal') {
    if (personalSubTab === 'NOTE') openCreateNoteModal('personal');
    else openPersonalAddModal();
  }
}

function refreshCurrentView() {
  if (!currentGroupId && currentTab !== 'personal') return Promise.resolve();

  if (currentTab === 'overview') return loadOverview();
  if (currentTab === 'tasks') return loadTasks();
  if (currentTab === 'calendar') {
    if (typeof initCalendar === 'function') return Promise.resolve(initCalendar(currentGroupId));
    return Promise.resolve();
  }
  if (currentTab === 'notebook') return loadNotebook();
  if (currentTab === 'expenses') return loadExpenses();
  if (currentTab === 'discussions') return loadDiscussions();
  if (currentTab === 'personal') return loadPersonalItems();
  return Promise.resolve();
}

// ================= TAB 1: OVERVIEW ================= //
async function loadOverview() {
  const container = document.getElementById('homespaceRoleContainer');
  if (!container || !currentGroupId) return;

  try {
    const [tasksRes, expRes, actRes, feedRes] = await Promise.all([
      apiFetch(`/api/groups/${currentGroupId}/tasks`),
      apiFetch(`/api/groups/${currentGroupId}/expenses/summary`),
      apiFetch(`/api/groups/${currentGroupId}/discussions/activity`),
      apiFetch(`/api/user/personal-feed?groupId=${encodeURIComponent(currentGroupId)}`).catch(() => ({ data: {} }))
    ]);

    const tasks = tasksRes.data || [];
    const activeTasks = tasks.filter(t => (t.status || '').toUpperCase() !== 'DONE').length;
    const pendingTasks = tasks.filter(t => (t.status || '').toLowerCase() === 'pending_approval');
    const feedData = (feedRes && feedRes.data) ? feedRes.data : {};
    const leadershipRequests = Array.isArray(feedData.leadershipRequests) ? feedData.leadershipRequests : [];

    const userRole = (currentGroupDetails && currentGroupDetails.role) ? currentGroupDetails.role.toLowerCase() : 'member';
    const isLeader = userRole === 'leader' || userRole === 'co_leader';
    const pendingApprovalCount = pendingTasks.length;
    const statPendingCount = isLeader ? (pendingApprovalCount + leadershipRequests.length) : pendingApprovalCount;

    const statActive = document.getElementById('statActiveTasks');
    const statPending = document.getElementById('statPendingApproval');
    const statTotal = document.getElementById('statTotalSpent');
    const statMember = document.getElementById('statMemberCount');

    if (statActive) statActive.textContent = activeTasks;
    if (statPending) statPending.textContent = statPendingCount;
    if (statTotal) statTotal.textContent = `₱${(expRes.data?.totalSpent || 0).toFixed(2)}`;
    if (statMember) statMember.textContent = (currentGroupDetails && currentGroupDetails.members) ? currentGroupDetails.members.length : 1;

    const currentUserId = currentUser ? currentUser.id : null;
    const members = (currentGroupDetails && currentGroupDetails.members) ? currentGroupDetails.members : [];
    const activities = dedupeActivityItems(actRes.data || []);

    if (isLeader) {
      renderLeaderHomespace(container, pendingTasks, members, activities, currentUserId, feedData);
    } else {
      const myAssignedDeliverables = tasks.filter(t =>
        Number(t.assigned_to_user_id) === Number(currentUserId) &&
        (t.status || '').toUpperCase() !== 'DONE'
      );
      renderMemberHomespace(container, myAssignedDeliverables, members, activities, currentUserId, feedData);
    }

    // Show Workspace Settings & Controls button in header only for Leaders & Co-Leaders
    const settingsBtn = document.getElementById('homespaceSettingsBtn');
    if (settingsBtn) {
      settingsBtn.style.display = isLeader ? 'inline-flex' : 'none';
    }

    // Render Expandable Workspace Settings & Controls Drawer
    renderHomespaceSettingsDrawer();
    updateSidebarProfileCard();
    if (typeof updateLeaderBacklogBadge === 'function') {
      updateLeaderBacklogBadge(pendingApprovalCount, isLeader);
    }
  } catch (err) {
    showToast(err.message, 'error');
    container.innerHTML = `
      <div class="dashboard-panel" style="padding:28px; text-align:center;">
        <p style="color:var(--muted-foreground); margin:0 0 12px 0;">Unable to load Homespace right now. ${escapeHtml(err.message || '')}</p>
        <button type="button" class="btn-outline" onclick="loadOverview()">Retry</button>
      </div>
    `;
  }
}

/** Strips notebook serialized comment tags and HTML markup for plain preview text. */
function stripNoteSerializationPrefix(raw) {
  return String(raw || '').replace(/^<!--GS_SHAPES_JSON:.*?-->/s, '').replace(/^<!--GS_PAGE_SETUP:.*?-->/s, '').replace(/<[^>]*>/g, '').trim();
}

/** Deduplicates identical adjacent or same-minute workspace activity events. */
function dedupeActivityItems(activities) {
  const list = Array.isArray(activities) ? activities : [];
  const seen = new Set();
  return list.filter(a => {
    const minuteBucket = a.created_at ? String(a.created_at).slice(0, 16) : '';
    const key = `${a.action_type || ''}|${(a.description || '').trim()}|${minuteBucket}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Renders standardized 32px avatar markup for roster lists. */
function renderRosterAvatarHtml(member) {
  const avatarBg = member.avatar_color || '#2e5bff';
  const avatarContent = member.avatar_url
    ? `<img src="${escapeHtml(member.avatar_url)}" alt="${escapeHtml(member.full_name)}" style="width:100%; height:100%; object-fit:cover; border-radius:50%; display:block;">`
    : escapeHtml(member.avatar_initials || 'GS');
  return `<div class="chat-avatar" style="width:32px; height:32px; font-size:12px; flex-shrink:0; background:${avatarBg}; color:#ffffff; font-weight:700; overflow:hidden;">${avatarContent}</div>`;
}

/** Renders member status line satisfying 11px minimum font floor. */
function renderMemberStatusHtml(m) {
  if (m.status_message && m.status_message.trim()) {
    const cleanMsg = escapeHtml(m.status_message.trim());
    return `<div class="user-status-msg" style="font-size:11px; color:var(--primary); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:240px;" title="${cleanMsg}">${cleanMsg}</div>`;
  }
  return `<div class="user-status-msg" style="font-size:11px; color:var(--muted-foreground); margin-top:2px;">No status</div>`;
}

/** Builds role-tailored notification summary tiles linked to the live Personal Feed drawer. */
function buildHomespaceNotificationSummaryHtml(feedData, pendingCount, isLeader) {
  const leadershipReqs = Array.isArray(feedData?.leadershipRequests) ? feedData.leadershipRequests.length : 0;
  const blockedHelp = Array.isArray(feedData?.helpRequests) ? feedData.helpRequests.length : 0;
  const mentions = Array.isArray(feedData?.mentions) ? feedData.mentions.length : 0;
  const tiles = isLeader
    ? [
        { label: 'Task Reviews', count: pendingCount, highlight: pendingCount > 0 },
        { label: 'Role Requests', count: leadershipReqs, highlight: leadershipReqs > 0 },
        { label: 'Blocked / Help', count: blockedHelp, highlight: blockedHelp > 0 },
        { label: 'Mentions', count: mentions, highlight: false }
      ]
    : [
        { label: 'Mentions & Alerts', count: mentions, highlight: mentions > 0 },
        { label: 'Help Needed', count: blockedHelp, highlight: blockedHelp > 0 }
      ];

  return `
    <div class="hs-summary-grid">
      ${tiles.map(t => `
        <button type="button" class="hs-summary-tile" onclick="openPersonalFeedDrawer()">
          <span class="hs-summary-tile-label">${t.label}</span>
          <span class="hs-summary-tile-val" style="${t.highlight ? 'color:var(--warning);' : ''}">${t.count}</span>
        </button>
      `).join('')}
    </div>
  `;
}

// Minimalist Quick Scratchpad / Personal Notes helper (used cleanly in Personal contexts)
function renderHomespaceScratchpadHtml(personalNotes, inputId) {
  const notes = Array.isArray(personalNotes) ? personalNotes.slice(0, 8) : [];
  return `
    <div class="dashboard-panel">
      <div class="panel-header">
        <div style="display:flex; align-items:center; gap:8px;">
          <h3 style="margin:0;">Quick Scratchpad</h3>
        </div>
        <button type="button" onclick="switchTab('personal')" class="btn-outline btn-sm">Open Space</button>
      </div>
      <div>
        <div style="display:flex; gap:8px; margin-bottom:12px;">
          <input type="text" id="${inputId}" class="form-control" placeholder="Quick personal reminder or note..." style="font-size:13px; padding:8px 12px; min-height:38px; flex:1;" onkeydown="if(event.key==='Enter'){event.preventDefault();saveHomespaceScratchpad('${inputId}');}">
          <button type="button" class="btn-green btn-sm" onclick="saveHomespaceScratchpad('${inputId}')">Save</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${notes.length === 0 ? `
            <div style="text-align:center; padding:18px 10px; color:var(--muted-foreground);">
              <p style="margin:0; font-size:12px;">Private reminders and personal notes saved here.</p>
            </div>
          ` : notes.map(n => {
            const titleClean = stripNoteSerializationPrefix(n.title) || 'Personal Note';
            const bodyClean = stripNoteSerializationPrefix(n.content);
            return `
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px; padding:8px 10px; background:var(--muted); border:1px solid var(--border); border-radius:8px;">
              <div style="flex:1; min-width:0;">
                <div style="font-size:13px; font-weight:600; color:var(--foreground); word-break:break-word;">${escapeHtml(titleClean)}</div>
                ${bodyClean && bodyClean !== titleClean ? `<div style="font-size:12px; color:var(--muted-foreground); margin-top:2px; word-break:break-word;">${escapeHtml(bodyClean)}</div>` : ''}
                <div style="font-size:11px; color:var(--muted-foreground); margin-top:2px;">Private · ${formatDate(n.created_at)}</div>
              </div>
              <button type="button" class="btn-outline btn-sm" style="min-height:28px; padding:2px 8px;" onclick="deleteHomespaceScratchpadNote(${n.id}, event)" title="Delete reminder">✕</button>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

async function saveHomespaceScratchpad(inputId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  const input = document.getElementById(inputId);
  if (!input) return;
  const noteText = input.value.trim();
  if (!noteText) {
    showToast('Please enter a note or reminder.', 'error');
    return;
  }
  try {
    await apiFetch('/api/personal', {
      method: 'POST',
      body: JSON.stringify({
        type: 'NOTE',
        title: noteText,
        content: noteText
      })
    });
    input.value = '';
    showToast('Personal reminder saved.', 'success');
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteHomespaceScratchpadNote(noteId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  const confirmed = window.gsConfirm
    ? await window.gsConfirm('Delete this private reminder?', { title: 'Delete Reminder', confirmText: 'Delete', danger: true })
    : true;
  if (!confirmed) return;
  try {
    await apiFetch(`/api/personal/${noteId}`, { method: 'DELETE' });
    showToast('Reminder deleted.', 'success');
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/**
 * Renders a standardized Homespace task action row with title-first hierarchy.
 */
function renderHomespaceTaskRow({ title, priority, metaHtml, actionsHtml, background = 'var(--card)' }) {
  const priorityRaw = String(priority || 'MEDIUM').toUpperCase();
  const priorityBadgeClass = priorityRaw === 'URGENT' ? 'HIGH' : priorityRaw;
  return `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border:1px solid var(--border); background:${background}; border-radius:10px; flex-wrap:wrap;">
      <div style="flex:1; min-width:200px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
          <strong style="font-size:14.5px; font-weight:700; color:var(--foreground); letter-spacing:-0.01em;">${escapeHtml(title)}</strong>
          <span class="priority-badge ${escapeHtml(priorityBadgeClass)}">${escapeHtml(priorityRaw)}</span>
        </div>
        <div style="font-size:12.5px; color:var(--muted-foreground); display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          ${metaHtml}
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:8px;">
        ${actionsHtml}
      </div>
    </div>
  `;
}

function renderLeaderHomespace(container, pendingTasks, members, activities, currentUserId, feedData = {}) {
  const leadershipReqs = Array.isArray(feedData?.leadershipRequests) ? feedData.leadershipRequests : [];
  const totalApprovals = pendingTasks.length + leadershipReqs.length;

  const leadershipReqHtml = leadershipReqs.map(r => `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; border:1px solid var(--border); background:var(--primary-light); border-radius:10px; flex-wrap:wrap;">
      <div style="flex:1; min-width:200px;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
          <span class="note-perm-badge is-edit">Leadership Request</span>
          <strong style="font-size:14px; color:var(--foreground);">${escapeHtml(r.requester_name || 'Member')}</strong>
        </div>
        <div style="font-size:12.5px; color:var(--muted-foreground);">${escapeHtml(r.message || 'Requested workspace leadership permissions.')}</div>
      </div>
      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
        <button type="button" class="btn-green btn-sm" onclick="resolveLeadershipRequestFromFeed(${r.group_id}, ${r.id}, 'leader', event)">Approve Leader</button>
        <button type="button" class="btn-outline btn-sm" onclick="resolveLeadershipRequestFromFeed(${r.group_id}, ${r.id}, 'co_leader', event)">Co-Leader</button>
        <button type="button" class="btn-outline btn-sm" style="color:var(--destructive);" onclick="resolveLeadershipRequestFromFeed(${r.group_id}, ${r.id}, 'reject', event)">Reject</button>
      </div>
    </div>
  `).join('');

  const taskApprovalsHtml = pendingTasks.map(t => renderHomespaceTaskRow({
    title: t.title,
    priority: t.priority,
    background: 'var(--background)',
    metaHtml: `
      <span>Submitted by <strong style="color:var(--foreground);">${escapeHtml(t.assignee_name || 'Unassigned')}</strong></span>
      <span aria-hidden="true">&middot;</span>
      <span>${t.due_date ? 'Due ' + formatDate(t.due_date) : 'No due date'}</span>
    `,
    actionsHtml: `
      <button type="button" class="btn-green btn-sm" onclick="approveTaskInline(${t.id}, event)">Approve</button>
      <button type="button" class="btn-outline btn-sm" style="color:var(--destructive);" onclick="rejectTaskInline(${t.id}, '${escapeHtml(t.title).replace(/'/g, "\\'")}', event)">Reject</button>
    `
  })).join('');

  const approvalsBodyHtml = totalApprovals === 0
    ? `
      <div style="text-align:center; padding:20px 16px; color:var(--muted-foreground);">
        <h4 style="margin:0 0 4px 0; font-size:14px; font-weight:700; color:var(--foreground);">All Approvals Clear</h4>
        <p style="margin:0; font-size:12.5px;">No task submissions or role requests are awaiting leader review.</p>
      </div>
    `
    : `<div style="display:flex; flex-direction:column; gap:10px;">${leadershipReqHtml}${taskApprovalsHtml}</div>`;

  const isPrimaryLeader = (currentGroupDetails && currentGroupDetails.role === 'leader');
  const rosterHtml = members.map(m => {
    const isSelf = Number(m.user_id) === Number(currentUserId);
    const roleLabel = m.role === 'co_leader' ? 'Co-Leader' : (m.role === 'leader' ? 'Leader' : 'Member');

    return `
      <li class="hs-roster-item">
        <div class="hs-roster-info">
          ${renderRosterAvatarHtml(m)}
          <div style="min-width:0; flex:1;">
            <div style="font-weight:600; font-size:13px; color:var(--foreground); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${escapeHtml(m.full_name)} ${isSelf ? '<span style="font-size:11px; color:var(--muted-foreground); font-weight:normal;">(You)</span>' : ''}
            </div>
            <div style="color:var(--muted-foreground); font-size:11.5px; word-break:break-word;">${escapeHtml(m.email)}</div>
            ${renderMemberStatusHtml(m)}
          </div>
        </div>
        <div class="hs-roster-actions">
          ${isSelf ? `
            <span class="status online" style="font-size:11px; font-weight:700;">${roleLabel}</span>
          ` : isPrimaryLeader ? `
            <select aria-label="Role for ${escapeHtml(m.full_name)}" onchange="changeMemberRole(${m.user_id}, this.value)" style="font-size:12px; padding:4px 8px; border-radius:6px; border:1px solid var(--border); background:var(--card); color:var(--foreground); cursor:pointer;">
              <option value="leader" ${m.role === 'leader' ? 'selected' : ''}>Leader</option>
              <option value="co_leader" ${m.role === 'co_leader' ? 'selected' : ''}>Co-Leader</option>
              <option value="member" ${m.role === 'member' ? 'selected' : ''}>Member</option>
            </select>
            <button type="button" class="btn-outline btn-sm" style="color:var(--destructive);" onclick="removeMemberFromWorkspace(${m.user_id}, '${escapeHtml(m.full_name).replace(/'/g, "\\'")}')" title="Remove member">Remove</button>
          ` : `
            <span class="status ${m.role === 'leader' || m.role === 'co_leader' ? 'online' : 'pending'}" style="font-size:11px; font-weight:600;">${roleLabel}</span>
          `}
        </div>
      </li>
    `;
  }).join('');

  const activityFeedHtml = activities.length === 0
    ? '<div style="text-align:center; padding:20px 12px; color:var(--muted-foreground);"><p style="margin:0; font-size:12px;">No recent workspace updates yet.</p></div>'
    : activities.slice(0, 6).map(a => `
      <div class="activity-item">
        <div class="activity-icon">${getActivityIcon(a.action_type)}</div>
        <div style="flex:1; min-width:0;">
          <div class="activity-desc">${escapeHtml(a.description)}</div>
          <div class="activity-date">${formatDate(a.created_at)}</div>
        </div>
      </div>
    `).join('');

  container.innerHTML = `
    <div class="hs-action-grid">
      <div class="hs-stack">
        <div class="dashboard-panel">
          <div class="panel-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <h3 style="margin:0;">Approvals Queue</h3>
              <span class="col-badge" style="font-weight:700;">${totalApprovals}</span>
            </div>
            <button type="button" class="btn-outline btn-sm" onclick="switchTab('tasks')">Review Board</button>
          </div>
          ${approvalsBodyHtml}
        </div>

        <div class="dashboard-panel">
          <div class="panel-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <h3 style="margin:0;">Workspace Roster & Roles</h3>
              <span class="status online" style="font-size:11px; font-weight:700;">LEADER</span>
            </div>
            <span style="font-size:12px; color:var(--muted-foreground);">${members.length} members</span>
          </div>
          <ul class="task-list" style="margin:0; padding:0; list-style:none;">
            ${rosterHtml}
          </ul>
        </div>
      </div>

      <div class="hs-stack">
        <div class="dashboard-panel">
          <div class="panel-header">
            <h3 style="margin:0;">Notification Summary</h3>
            <button type="button" class="btn-outline btn-sm" onclick="openPersonalFeedDrawer()">Open Inbox</button>
          </div>
          ${buildHomespaceNotificationSummaryHtml(feedData, pendingTasks.length, true)}
          <div class="activity-feed" style="max-height:260px; overflow-y:auto;">
            ${activityFeedHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderMemberHomespace(container, myAssignedDeliverables, members, activities, currentUserId, feedData = {}) {
  const leaders = members.filter(m => m.role === 'leader' || m.role === 'co_leader');
  const fellowMembers = members.filter(m => m.role !== 'leader' && m.role !== 'co_leader');
  const activeDeliverables = myAssignedDeliverables.filter(t => (t.status || '').toLowerCase() !== 'pending_approval');
  const reviewDeliverables = myAssignedDeliverables.filter(t => (t.status || '').toLowerCase() === 'pending_approval');

  const renderTaskRow = (t, isPending) => {
    const statusLower = (t.status || 'TODO').toLowerCase();
    const statusLabel = isPending
      ? 'Awaiting Leader Review'
      : statusLower === 'in_progress'
        ? 'In Progress'
        : statusLower === 'done'
          ? 'Done'
          : 'To Do';
    const actionBtn = isPending
      ? `<button type="button" class="btn-outline btn-sm" onclick="switchTab('tasks')">View</button>`
      : statusLower === 'in_progress'
        ? `<button type="button" class="btn-green btn-sm" onclick="updateTaskStatus(${t.id}, 'PENDING_APPROVAL')">Submit for Review</button>`
        : `<button type="button" class="btn-green btn-sm" onclick="updateTaskStatus(${t.id}, 'IN_PROGRESS')">Start Task</button>`;

    return renderHomespaceTaskRow({
      title: t.title,
      priority: t.priority,
      background: isPending ? 'var(--muted)' : 'var(--card)',
      metaHtml: `
        <span style="font-weight:600; color:${isPending ? 'var(--warning)' : 'var(--foreground)'};">${escapeHtml(statusLabel)}</span>
        <span aria-hidden="true">&middot;</span>
        <span>${t.due_date ? 'Due ' + formatDate(t.due_date) : 'No due date'}</span>
      `,
      actionsHtml: actionBtn
    });
  };

  const deliverablesHtml = myAssignedDeliverables.length === 0
    ? `
      <div style="text-align:center; padding:20px 16px; color:var(--muted-foreground);">
        <h4 style="margin:0 0 4px 0; font-size:14px; font-weight:700; color:var(--foreground);">All Caught Up</h4>
        <p style="margin:0; font-size:12.5px;">You have no active deliverables assigned right now.</p>
      </div>
    `
    : `
      <div style="display:flex; flex-direction:column; gap:10px;">
        ${activeDeliverables.map(t => renderTaskRow(t, false)).join('')}
        ${reviewDeliverables.map(t => renderTaskRow(t, true)).join('')}
      </div>
    `;

  const leadersHtml = leaders.length === 0
    ? '<p style="color:var(--muted-foreground); font-size:12px; margin:0;">No group leader assigned.</p>'
    : leaders.map(l => {
      const isCoLeader = l.role === 'co_leader';
      return `
      <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 12px; background:var(--muted); border:1px solid var(--border); border-radius:10px; margin-bottom:8px;">
        <div style="display:flex; align-items:center; gap:10px; min-width:0;">
          ${renderRosterAvatarHtml(l)}
          <div style="min-width:0;">
            <div style="font-weight:700; font-size:13px; color:var(--foreground); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(l.full_name)}</div>
            <div style="color:var(--muted-foreground); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(l.email)}</div>
            ${renderMemberStatusHtml(l)}
          </div>
        </div>
        <span class="note-perm-badge is-edit">${isCoLeader ? 'Co-Leader' : 'Leader'}</span>
      </div>
    `;
    }).join('');

  const fellowsHtml = fellowMembers.map(m => {
    const isSelf = Number(m.user_id) === Number(currentUserId);
    return `
      <li style="display:flex; justify-content:space-between; align-items:center; padding:10px 4px; border-bottom:1px solid var(--border); gap:8px;">
        <div style="display:flex; align-items:center; gap:10px; min-width:0;">
          ${renderRosterAvatarHtml(m)}
          <div style="min-width:0;">
            <div style="font-weight:600; font-size:13px; color:var(--foreground); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${escapeHtml(m.full_name)} ${isSelf ? '<span style="font-size:11px; color:var(--muted-foreground); font-weight:normal;">(You)</span>' : ''}
            </div>
            <div style="color:var(--muted-foreground); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(m.email)}</div>
            ${renderMemberStatusHtml(m)}
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          ${isSelf ? `
            <select aria-label="Workspace role selector" onchange="handleMemberSelfRoleDropdown(this)" style="font-size:12px; padding:4px 8px; border-radius:6px; border:1px solid var(--border); background:var(--card); color:var(--foreground); cursor:pointer;" title="Role: Member (Click to request leadership)">
              <option value="member" selected>Member</option>
              <option value="leader">Leader</option>
              <option value="co_leader">Co-Leader</option>
            </select>
          ` : `
            <span class="status pending" style="font-size:11px;">Member</span>
          `}
        </div>
      </li>
    `;
  }).join('');

  const activityFeedHtml = activities.length === 0
    ? '<div style="text-align:center; padding:20px 12px; color:var(--muted-foreground);"><p style="margin:0; font-size:12px;">No recent workspace updates yet.</p></div>'
    : activities.slice(0, 6).map(a => `
      <div class="activity-item">
        <div class="activity-icon">${getActivityIcon(a.action_type)}</div>
        <div style="flex:1; min-width:0;">
          <div class="activity-desc">${escapeHtml(a.description)}</div>
          <div class="activity-date">${formatDate(a.created_at)}</div>
        </div>
      </div>
    `).join('');

  container.innerHTML = `
    <div class="hs-action-grid">
      <div class="hs-stack">
        <div class="dashboard-panel">
          <div class="panel-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <h3 style="margin:0;">My Assigned Tasks</h3>
              <span class="col-badge" style="font-weight:700;">${myAssignedDeliverables.length}</span>
            </div>
            <button type="button" class="btn-outline btn-sm" onclick="switchTab('tasks')">Full Board</button>
          </div>
          ${deliverablesHtml}
        </div>

        <div class="dashboard-panel">
          <div class="panel-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <h3 style="margin:0;">Workspace Team & Leaders</h3>
              <span class="status pending" style="font-size:11px;">MEMBER</span>
            </div>
            <span style="font-size:12px; color:var(--muted-foreground);">${members.length} members</span>
          </div>
          ${leadersHtml}
          <ul class="task-list" style="margin:6px 0 0 0; padding:0; list-style:none;">
            ${fellowsHtml}
          </ul>
        </div>
      </div>

      <div class="hs-stack">
        <div class="dashboard-panel">
          <div class="panel-header">
            <h3 style="margin:0;">Notification Summary</h3>
            <button type="button" class="btn-outline btn-sm" onclick="openPersonalFeedDrawer()">Open Inbox</button>
          </div>
          ${buildHomespaceNotificationSummaryHtml(feedData, reviewDeliverables.length, false)}
          <div class="activity-feed" style="max-height:260px; overflow-y:auto;">
            ${activityFeedHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ================= HOMESPACE EXPANDABLE SETTINGS & CONTROLS DRAWER ================= //
let isInviteCodeRevealed = false;
let isHomespaceDrawerOpen = false;

function toggleInviteCodeVisibility() {
  isInviteCodeRevealed = !isInviteCodeRevealed;
  const display = document.getElementById('hsInviteCodeDisplay');
  const btnText = document.getElementById('hsToggleCodeText');
  const eyeIcon = document.getElementById('hsEyeIcon');
  if (!display || !currentGroupDetails) return;

  if (isInviteCodeRevealed) {
    display.textContent = currentGroupDetails.join_code;
    display.classList.add('revealed');
    if (btnText) btnText.textContent = 'Hide Code';
    if (eyeIcon) {
      eyeIcon.innerHTML = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>';
    }
  } else {
    display.textContent = 'GS-••••••';
    display.classList.remove('revealed');
    if (btnText) btnText.textContent = 'Show Code';
    if (eyeIcon) {
      eyeIcon.innerHTML = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
    }
  }
}

function copyHomespaceInviteCode() {
  if (!currentGroupDetails || !currentGroupDetails.join_code) {
    showToast('No invite code available for this workspace.', 'error');
    return;
  }
  navigator.clipboard.writeText(currentGroupDetails.join_code);
  showToast(`Invite code ${currentGroupDetails.join_code} copied to clipboard!`, 'success');
}

function toggleHomespaceSettingsDrawer(forceOpen = null) {
  const container = document.getElementById('homespaceSettingsDrawerContainer');
  const overlay = document.getElementById('hsSettingsDrawerOverlay');
  const accordion = document.getElementById('homespaceSettingsAccordion');
  const chevron = document.getElementById('hsAccordionChevron');
  const statusPill = document.getElementById('hsDrawerStatusPill');
  const header = document.getElementById('hsSettingsHeader');

  if (typeof forceOpen === 'boolean') {
    isHomespaceDrawerOpen = forceOpen;
  } else {
    isHomespaceDrawerOpen = !isHomespaceDrawerOpen;
  }

  if (container) {
    container.classList.toggle('open', isHomespaceDrawerOpen);
    container.setAttribute('aria-hidden', isHomespaceDrawerOpen ? 'false' : 'true');
  }
  if (overlay) {
    overlay.classList.toggle('open', isHomespaceDrawerOpen);
  }
  if (accordion) accordion.classList.toggle('open', isHomespaceDrawerOpen);
  if (header) header.setAttribute('aria-expanded', isHomespaceDrawerOpen ? 'true' : 'false');
  if (chevron) chevron.classList.toggle('rotated', isHomespaceDrawerOpen);
  if (statusPill) statusPill.textContent = isHomespaceDrawerOpen ? 'Click to collapse' : 'Click to expand';
}

function focusHomespaceSettingsDrawer() {
  const userRole = (currentGroupDetails && currentGroupDetails.role) ? currentGroupDetails.role.toLowerCase() : 'member';
  const isLeader = userRole === 'leader' || userRole === 'co_leader';
  if (!isLeader) {
    showToast('Workspace settings are accessible to Leaders and Co-Leaders.', 'info');
    return;
  }
  toggleHomespaceSettingsDrawer(true);
}

function updateSidebarProfileCard() {
  const avatarEl = document.getElementById('sidebarUserAvatar');
  const nameEl = document.getElementById('sidebarUserFullName');
  const roleEl = document.getElementById('sidebarUserRole');
  const statusEl = document.getElementById('sidebarUserStatus');

  if (avatarEl && currentUser) {
    avatarEl.style.backgroundColor = currentUser.avatarColor;
    avatarEl.style.color = '#ffffff';
    if (currentUser.avatarUrl) {
      avatarEl.innerHTML = `<img src="${currentUser.avatarUrl}" alt="${currentUser.fullName || 'User'}" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;">`;
    } else {
      avatarEl.textContent = currentUser.avatarInitials || 'GS';
    }
  }
  if (nameEl && currentUser) {
    nameEl.textContent = currentUser.fullName || 'User';
  }
  if (roleEl && currentGroupDetails) {
    const r = (currentGroupDetails.role || 'member').toLowerCase();
    roleEl.textContent = r === 'leader' ? 'Leader' : (r === 'co_leader' ? 'Co-Leader' : 'Member');
  }
  if (statusEl && currentUser) {
    const statusMsg = (currentUser.statusMessage && currentUser.statusMessage.trim())
      ? currentUser.statusMessage.trim()
      : '🟢 Active';
    statusEl.textContent = statusMsg;
    statusEl.title = statusMsg;
  }
}

let currentHsSettingsTab = 'workspace';

function switchHsSettingsTab(tabName) {
  currentHsSettingsTab = tabName === 'permissions' ? 'permissions' : 'workspace';
  const tabWs = document.getElementById('hsTabBtnWorkspace');
  const tabPerm = document.getElementById('hsTabBtnPermissions');
  const paneWs = document.getElementById('hsTabPaneWorkspace');
  const panePerm = document.getElementById('hsTabPanePermissions');

  if (tabWs) {
    tabWs.style.borderBottomColor = currentHsSettingsTab === 'workspace' ? 'var(--primary)' : 'transparent';
    tabWs.style.color = currentHsSettingsTab === 'workspace' ? 'var(--primary)' : 'var(--muted-foreground)';
  }
  if (tabPerm) {
    tabPerm.style.borderBottomColor = currentHsSettingsTab === 'permissions' ? 'var(--primary)' : 'transparent';
    tabPerm.style.color = currentHsSettingsTab === 'permissions' ? 'var(--primary)' : 'var(--muted-foreground)';
  }
  if (paneWs) paneWs.style.display = currentHsSettingsTab === 'workspace' ? 'flex' : 'none';
  if (panePerm) panePerm.style.display = currentHsSettingsTab === 'permissions' ? 'flex' : 'none';
}

function openRegenerateJoinCodeModal() {
  const modal = document.getElementById('regenerateJoinCodeModal');
  if (modal) modal.style.display = 'flex';
}

function closeRegenerateJoinCodeModal() {
  const modal = document.getElementById('regenerateJoinCodeModal');
  if (modal) modal.style.display = 'none';
}

async function executeRegenerateJoinCode() {
  closeRegenerateJoinCodeModal();
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/reset-join-code`, {
      method: 'POST'
    });
    const newCode = res.data?.joinCode || (res.data?.workspace?.join_code);
    if (newCode) {
      currentGroupDetails.join_code = newCode;
      if (res.data?.workspace?.settings) {
        currentGroupDetails.settings = res.data.workspace.settings;
      }
      const display = document.getElementById('displayJoinCode');
      if (display) display.textContent = newCode;
      const leaderDisplay = document.getElementById('leaderJoinCodeDisplay');
      if (leaderDisplay) leaderDisplay.textContent = newCode;
      const modalDisplay = document.getElementById('modalJoinCodeDisplay');
      if (modalDisplay) modalDisplay.textContent = newCode;
      const hsDisplay = document.getElementById('hsInviteCodeDisplay');
      if (hsDisplay) {
        hsDisplay.textContent = isInviteCodeRevealed ? newCode : 'GS-••••••';
      }
      showToast('Invite code regenerated! Previous code remains valid for 24 hours.', 'success');
      renderHomespaceSettingsDrawer();
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderHomespaceSettingsDrawer() {
  const container = document.getElementById('homespaceSettingsDrawerContainer');
  if (!container || !currentGroupDetails) return;

  const userRole = (currentGroupDetails.role || 'member').toLowerCase();
  const isPrimaryLeader = userRole === 'leader';
  const isCoLeader = userRole === 'co_leader';
  const settings = currentGroupDetails.settings || {};
  const requireApproval = settings.requireApproval !== false;
  const allowDiscussions = settings.allowMemberDiscussions !== false;
  const restrictExpenses = settings.restrictExpensesToLeaders === true;

  const roleLabel = isPrimaryLeader ? 'Leader' : (isCoLeader ? 'Co-Leader' : 'Member');
  const roleBadgeClass = (isPrimaryLeader || isCoLeader) ? 'online' : 'pending';

  container.innerHTML = `
    <!-- Floating Centered Modal Header -->
    <div style="display:flex; align-items:center; justify-content:space-between; padding:20px 24px; border-bottom:1px solid var(--border); background:var(--card); flex-shrink:0; border-top-left-radius:16px; border-top-right-radius:16px;">
      <div style="display:flex; align-items:center; gap:12px;">
        <div style="width:36px; height:36px; border-radius:10px; background:var(--secondary); border:1px solid var(--border); display:flex; align-items:center; justify-content:center; color:var(--primary); flex-shrink:0;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
        </div>
        <div>
          <div style="display:flex; align-items:center; gap:8px;">
            <h3 id="hsSettingsModalTitle" style="margin:0; font-size:16px; font-weight:700; color:var(--foreground);">Workspace Settings &amp; Controls</h3>
            <span class="status ${roleBadgeClass}" style="font-size:11px; font-weight:700;">${roleLabel}</span>
          </div>
          <p style="margin:2px 0 0; font-size:12px; color:var(--muted-foreground);">Configure team rules, join codes, and workspace governance</p>
        </div>
      </div>
      <button type="button" class="modal-close" onclick="toggleHomespaceSettingsDrawer(false)" aria-label="Close workspace settings" style="font-size:18px; width:36px; height:36px; display:inline-flex; align-items:center; justify-content:center; border-radius:8px; border:none; background:transparent; cursor:pointer; color:var(--muted-foreground); transition:all 0.2s;">&#10005;</button>
    </div>

    <!-- Segmented Tab Navigation -->
    <div class="hs-settings-tabs" style="display:flex; gap:8px; padding:12px 24px 0; border-bottom:1px solid var(--border); background:var(--card); flex-shrink:0;">
      <button type="button" class="hs-settings-tab ${currentHsSettingsTab === 'workspace' ? 'active' : ''}" id="hsTabBtnWorkspace" onclick="switchHsSettingsTab('workspace')" style="padding:10px 16px; font-size:13px; font-weight:600; border:none; background:transparent; border-bottom:2px solid ${currentHsSettingsTab === 'workspace' ? 'var(--primary)' : 'transparent'}; color:${currentHsSettingsTab === 'workspace' ? 'var(--primary)' : 'var(--muted-foreground)'}; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
        Workspace &amp; Join Code
      </button>
      <button type="button" class="hs-settings-tab ${currentHsSettingsTab === 'permissions' ? 'active' : ''}" id="hsTabBtnPermissions" onclick="switchHsSettingsTab('permissions')" style="padding:10px 16px; font-size:13px; font-weight:600; border:none; background:transparent; border-bottom:2px solid ${currentHsSettingsTab === 'permissions' ? 'var(--primary)' : 'transparent'}; color:${currentHsSettingsTab === 'permissions' ? 'var(--primary)' : 'var(--muted-foreground)'}; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
        Permissions &amp; Roles
      </button>
    </div>

    <!-- Modal Content Body -->
    <div class="homespace-settings-accordion open" id="homespaceSettingsAccordion" style="padding:22px 24px; display:flex; flex-direction:column; gap:18px; overflow-y:auto; flex:1; min-height:0; -webkit-overflow-scrolling:touch;">
      
      <!-- TAB 1: Workspace & Join Code -->
      <div id="hsTabPaneWorkspace" style="display:${currentHsSettingsTab === 'workspace' ? 'flex' : 'none'}; flex-direction:column; gap:18px;">
        <!-- Card 1: Workspace Name & Masked Discrete Invite -->
        <div class="hs-drawer-card">
          <div class="hs-card-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
              <h4>Workspace &amp; Discrete Invite</h4>
            </div>
            <span style="font-size:11px; font-weight:600; color:var(--primary); background:var(--accent); padding:2px 8px; border-radius:6px;">Access Control</span>
          </div>

          <!-- Workspace Name -->
          <div style="margin-bottom:14px;">
            <label style="display:block; font-size:12px; font-weight:600; color:var(--foreground); margin-bottom:4px;">Workspace Name</label>
            ${isPrimaryLeader ? `
              <div style="display:flex; gap:8px;">
                <input type="text" id="hsDrawerWsNameInput" class="form-control" value="${escapeHtml(currentGroupDetails.name)}" style="font-size:13px; padding:8px 12px; flex:1; border-radius:8px;">
                <button type="button" class="btn-green" style="padding:8px 16px; font-size:12px; font-weight:600; border-radius:8px;" onclick="saveWorkspaceName(document.getElementById('hsDrawerWsNameInput').value)">Save</button>
              </div>
            ` : `
              <div style="padding:8px 12px; background:var(--card); border:1px solid var(--border); border-radius:8px; font-size:13px; font-weight:600; color:var(--foreground);">
                ${escapeHtml(currentGroupDetails.name)}
              </div>
            `}
          </div>

          <!-- Discrete Masked Invite Code Display -->
          <div>
            <label style="display:block; font-size:12px; font-weight:600; color:var(--foreground); margin-bottom:4px;">Workspace Invite Code</label>
            <p style="font-size:11px; color:var(--muted-foreground); margin:0 0 8px 0;">Masked for privacy during screen sharing. Use button to reveal or copy.</p>
            
            <div class="hs-invite-code-container">
              <div class="hs-invite-code-box">
                <span class="hs-invite-code-label">CODE:</span>
                <strong id="hsInviteCodeDisplay" class="hs-invite-code-value ${isInviteCodeRevealed ? 'revealed' : ''}">${isInviteCodeRevealed ? escapeHtml(currentGroupDetails.join_code) : 'GS-••••••'}</strong>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <button type="button" id="hsToggleCodeBtn" class="btn-outline hs-code-action-btn" onclick="toggleInviteCodeVisibility()" aria-label="Toggle invite code mask">
                  <svg id="hsEyeIcon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    ${isInviteCodeRevealed ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>' : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'}
                  </svg>
                  <span id="hsToggleCodeText">${isInviteCodeRevealed ? 'Hide Code' : 'Show Code'}</span>
                </button>
                <button type="button" class="btn-outline hs-code-action-btn" onclick="copyHomespaceInviteCode()" aria-label="Copy invite code to clipboard">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  Copy
                </button>
                ${isPrimaryLeader ? `
                  <button type="button" class="btn-outline hs-code-action-btn" onclick="openRegenerateJoinCodeModal()" aria-label="Regenerate workspace invite code">
                    Reset
                  </button>
                ` : ''}
              </div>
            </div>

            <!-- 24-Hour Grace Period Notice if active -->
            ${settings && settings.graceJoinCode && settings.graceJoinCode.code && new Date(settings.graceJoinCode.expiresAt) > new Date() ? `
              <div style="margin-top:10px; padding:8px 12px; background:rgba(59,130,246,0.08); border:1px solid rgba(59,130,246,0.25); border-radius:8px; font-size:11.5px; color:var(--foreground); display:flex; align-items:center; gap:6px;">
                <span>🛡️ Previous code <strong>${escapeHtml(settings.graceJoinCode.code)}</strong> is active until ${new Date(settings.graceJoinCode.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (24h grace period).</span>
              </div>
            ` : ''}
          </div>
        </div>

        ${isPrimaryLeader ? `
          <!-- Danger Zone: Delete Workspace -->
          <div class="hs-danger-zone-footer">
            <div>
              <div style="display:flex; align-items:center; gap:6px;">
                <span class="status pending" style="background:rgba(239,68,68,0.12); color:#ef4444; font-size:11px; font-weight:700;">DANGER ZONE</span>
                <strong style="font-size:12px; color:var(--foreground);">Workspace Dissolution</strong>
              </div>
              <p style="margin:4px 0 0; font-size:12px; color:var(--muted-foreground);">
                Permanently delete this workspace, including all tasks, notebooks, and shared expenses.
              </p>
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
              <button type="button" class="btn-outline open-delete-workspace-btn" style="padding:6px 14px; font-size:12px; font-weight:600; color:#ef4444; border-color:rgba(239,68,68,0.35); border-radius:8px; cursor:pointer;" onclick="confirmDeleteWorkspace()">
                Delete Workspace
              </button>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- TAB 2: Permissions & Roles -->
      <div id="hsTabPanePermissions" style="display:${currentHsSettingsTab === 'permissions' ? 'flex' : 'none'}; flex-direction:column; gap:18px;">
        <div class="hs-drawer-card">
          <div class="hs-card-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
              <h4>Member Permission Constraints</h4>
            </div>
            <span style="font-size:11px; font-weight:600; color:var(--muted-foreground);">Leader Governance</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            <label style="display:flex; align-items:flex-start; gap:10px; font-size:13px; color:var(--foreground); cursor:pointer; padding:6px 8px; border-radius:8px; transition:background 0.15s;" onmouseover="this.style.background='var(--card)'" onmouseout="this.style.background='transparent'">
              <input type="checkbox" id="hsConstraintApproval" ${requireApproval ? 'checked' : ''} style="width:16px; height:16px; margin-top:2px; cursor:pointer;" ${!isPrimaryLeader ? 'disabled' : ''}>
              <div>
                <span style="font-weight:600; display:block;">Require leader approval before member tasks are marked Done</span>
                <span style="font-size:11px; color:var(--muted-foreground);">Workers mark completion, but tasks require final Leader sign-off.</span>
              </div>
            </label>
            <label style="display:flex; align-items:flex-start; gap:10px; font-size:13px; color:var(--foreground); cursor:pointer; padding:6px 8px; border-radius:8px; transition:background 0.15s;" onmouseover="this.style.background='var(--card)'" onmouseout="this.style.background='transparent'">
              <input type="checkbox" id="hsConstraintDiscussions" ${allowDiscussions ? 'checked' : ''} style="width:16px; height:16px; margin-top:2px; cursor:pointer;" ${!isPrimaryLeader ? 'disabled' : ''}>
              <div>
                <span style="font-weight:600; display:block;">Allow members to create new discussion topics</span>
                <span style="font-size:11px; color:var(--muted-foreground);">Permit non-leaders to initiate new conversation threads.</span>
              </div>
            </label>
            <label style="display:flex; align-items:flex-start; gap:10px; font-size:13px; color:var(--foreground); cursor:pointer; padding:6px 8px; border-radius:8px; transition:background 0.15s;" onmouseover="this.style.background='var(--card)'" onmouseout="this.style.background='transparent'">
              <input type="checkbox" id="hsConstraintExpenses" ${restrictExpenses ? 'checked' : ''} style="width:16px; height:16px; margin-top:2px; cursor:pointer;" ${!isPrimaryLeader ? 'disabled' : ''}>
              <div>
                <span style="font-weight:600; display:block;">Restrict expense ledger entries to workspace leaders only</span>
                <span style="font-size:11px; color:var(--muted-foreground);">Keep group financial budgeting strictly under leader supervision.</span>
              </div>
            </label>
          </div>
          ${isPrimaryLeader ? `
            <div style="margin-top:12px; display:flex; justify-content:flex-end;">
              <button type="button" class="btn-green" style="font-size:12px; padding:7px 16px; font-weight:600; border-radius:8px;" onclick="saveMemberConstraints('hsConstraintApproval', 'hsConstraintDiscussions', 'hsConstraintExpenses')">
                Save Permission Constraints
              </button>
            </div>
          ` : `
            <p style="margin:10px 0 0; font-size:11.5px; color:var(--muted-foreground);"><em>Only primary workspace leaders can adjust governance policies.</em></p>
          `}
        </div>
      </div>
    </div>
  `;

  // Attach Escape key listener for keyboard accessibility
  if (!window._hsSettingsEscBound) {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isHomespaceDrawerOpen) {
        toggleHomespaceSettingsDrawer(false);
      }
    });
    window._hsSettingsEscBound = true;
  }
}

// ================= WORKSPACE SETTINGS MODAL ================= //
function setPreferenceTheme(targetDark) {
  const isCurrentlyDark = document.documentElement.classList.contains('dark');
  if (Boolean(targetDark) !== isCurrentlyDark && typeof window.gsToggleTheme === 'function') {
    window.gsToggleTheme();
  }
  const lightBtn = document.getElementById('prefThemeLightBtn');
  const darkBtn = document.getElementById('prefThemeDarkBtn');
  if (lightBtn) lightBtn.className = targetDark ? 'btn-outline btn-sm' : 'btn-green btn-sm';
  if (darkBtn) darkBtn.className = targetDark ? 'btn-green btn-sm' : 'btn-outline btn-sm';
}

async function leaveCurrentWorkspace() {
  if (!currentGroupId || !currentGroupDetails) return;
  const wsName = currentGroupDetails.name || 'this workspace';
  const confirmed = window.gsConfirm
    ? await window.gsConfirm(
        `Leave "${wsName}"? You will need a new invite code to rejoin later.`,
        { title: 'Leave Workspace', confirmText: 'Leave Workspace', danger: true }
      )
    : confirm(`Leave "${wsName}"? You will need a new invite code to rejoin later.`);
  if (!confirmed) return;

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/leave`, { method: 'POST' });
    closeModal('workspaceSettingsModal');
    showToast((res && res.message) || `You left "${wsName}".`, 'success');
    localStorage.removeItem('groupspace_active_group_id');
    window.location.href = 'workspaces.html';
  } catch (err) {
    showToast(err.message || 'Could not leave workspace.', 'error');
  }
}

function openWorkspaceSettingsModal() {
  const modalBody = document.getElementById('workspaceSettingsModalBody');
  const modalTitle = document.getElementById('workspaceSettingsModalTitle');
  if (!modalBody) return;

  const groupCtx = currentGroupDetails || { name: 'Workspace', role: 'member', settings: {} };
  const userRole = (groupCtx.role || 'member').toLowerCase();
  const isPrimaryLeader = userRole === 'leader';
  const isCoLeader = userRole === 'co_leader';
  const isLeaderOrCoLeader = isPrimaryLeader || isCoLeader;
  const roleLabel = isPrimaryLeader ? 'Leader' : (isCoLeader ? 'Co-Leader' : 'Member');
  const roleBadgeClass = isLeaderOrCoLeader ? 'online' : 'pending';
  const currentUserId = currentUser ? currentUser.id : 'default';

  const prefApprovals = localStorage.getItem(`groupspace_pref_${currentUserId}_notif_approvals`) !== 'false';
  const prefMentions = localStorage.getItem(`groupspace_pref_${currentUserId}_notif_mentions`) !== 'false';
  const prefHelp = localStorage.getItem(`groupspace_pref_${currentUserId}_notif_help`) !== 'false';
  const isDarkActive = document.documentElement.classList.contains('dark');

  const avatarBg = (currentUser && currentUser.avatarColor) || '#4f46e5';
  const avatarInner = (currentUser && currentUser.avatarUrl)
    ? `<img src="${escapeHtml(currentUser.avatarUrl)}" alt="${escapeHtml(currentUser.fullName || 'User')}">`
    : escapeHtml((currentUser && currentUser.avatarInitials) || 'GS');

  if (modalTitle) modalTitle.innerHTML = 'Preferences &amp; Account';

  modalBody.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:18px;">
      <!-- Membership & Account -->
      <div>
        <div style="font-size:11.5px; font-weight:700; color:var(--muted-foreground); text-transform:uppercase; letter-spacing:0.06em; margin-bottom:8px;">
          My Membership &amp; Account
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; background:var(--muted); border:1px solid var(--border); border-radius:10px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
            <div class="chat-avatar" style="width:40px; height:40px; font-size:14px; background:${escapeHtml(avatarBg)};">${avatarInner}</div>
            <div style="min-width:0;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-weight:700; font-size:14px; color:var(--foreground);">${currentUser ? escapeHtml(currentUser.fullName) : 'User'}</span>
                <span class="status ${roleBadgeClass}" style="font-size:11px;">${roleLabel}</span>
              </div>
              <div style="color:var(--muted-foreground); font-size:12px; overflow:hidden; text-overflow:ellipsis;">${currentUser ? escapeHtml(currentUser.email) : ''}</div>
            </div>
          </div>
          <button type="button" class="btn-outline btn-sm" onclick="closeModal('workspaceSettingsModal'); openUserProfileModal();">
            Edit Profile
          </button>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:10px; flex-wrap:wrap;">
          ${isLeaderOrCoLeader ? `
            <button type="button" class="btn-outline btn-sm" onclick="closeModal('workspaceSettingsModal'); focusHomespaceSettingsDrawer();">
              Team Settings &amp; Rules
            </button>
          ` : `
            <button type="button" class="btn-outline btn-sm" style="color:var(--primary); border-color:var(--primary);" onclick="closeModal('workspaceSettingsModal'); openRequestLeadershipModal();">
              Request Leadership Role
            </button>
          `}
          <button type="button" class="btn-outline btn-sm" style="color:var(--destructive); border-color:rgba(220,38,38,0.35);" onclick="leaveCurrentWorkspace()">
            Leave Workspace
          </button>
        </div>
      </div>

      <!-- Appearance -->
      <div style="border-top:1px solid var(--border); padding-top:14px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
          <div>
            <div style="font-size:12px; font-weight:700; color:var(--foreground);">Appearance</div>
            <div style="font-size:11.5px; color:var(--muted-foreground);">Choose your preferred theme across GroupSpace.</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" id="prefThemeLightBtn" class="${isDarkActive ? 'btn-outline' : 'btn-green'} btn-sm" onclick="setPreferenceTheme(false)">Light</button>
            <button type="button" id="prefThemeDarkBtn" class="${isDarkActive ? 'btn-green' : 'btn-outline'} btn-sm" onclick="setPreferenceTheme(true)">Dark</button>
          </div>
        </div>
      </div>

      <!-- Notification Drawer Alerts -->
      <div style="border-top:1px solid var(--border); padding-top:14px;">
        <div style="font-size:11.5px; font-weight:700; color:var(--muted-foreground); text-transform:uppercase; letter-spacing:0.06em; margin-bottom:10px;">
          Notification Drawer Alerts
        </div>
        <div style="display:flex; flex-direction:column; gap:10px;">
          <label style="display:flex; align-items:center; gap:10px; font-size:13px; color:var(--foreground); cursor:pointer;">
            <input type="checkbox" ${prefApprovals ? 'checked' : ''} onchange="saveMemberPref('notif_approvals', this.checked)">
            <span>Task review &amp; approval updates</span>
          </label>
          <label style="display:flex; align-items:center; gap:10px; font-size:13px; color:var(--foreground); cursor:pointer;">
            <input type="checkbox" ${prefMentions ? 'checked' : ''} onchange="saveMemberPref('notif_mentions', this.checked)">
            <span>@Mention notifications &amp; topic replies</span>
          </label>
          <label style="display:flex; align-items:center; gap:10px; font-size:13px; color:var(--foreground); cursor:pointer;">
            <input type="checkbox" ${prefHelp ? 'checked' : ''} onchange="saveMemberPref('notif_help', this.checked)">
            <span>Peer-assist &amp; help request alerts</span>
          </label>
        </div>
      </div>

      <!-- Account Danger Zone -->
      <div style="border-top:1px solid var(--border); padding-top:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div>
          <span style="font-size:12px; font-weight:700; color:var(--foreground);">Account Deletion</span>
          <p style="margin:2px 0 0; font-size:11.5px; color:var(--muted-foreground);">Permanently delete your GroupSpace account.</p>
        </div>
        <button type="button" class="btn-outline open-delete-account-modal" style="padding:6px 12px; font-size:12px; font-weight:600; color:var(--destructive); border-color:rgba(220,38,38,0.35); border-radius:8px; background:transparent; cursor:pointer;" onclick="closeModal('workspaceSettingsModal'); openDeleteAccountModal();">
          Delete Account
        </button>
      </div>
    </div>
  `;

  openModal('workspaceSettingsModal');
}

// ================= WORKSPACE SETTINGS HANDLERS ================= //
async function saveWorkspaceName(newName, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  const cleanName = (newName || '').trim();
  if (!cleanName || cleanName.length < 2) {
    showToast('Workspace name must be at least 2 characters.', 'error');
    return;
  }
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/settings`, {
      method: 'PATCH',
      body: JSON.stringify({ name: cleanName })
    });
    showToast(res.message || 'Workspace name updated.', 'success');
    currentGroupDetails.name = cleanName;
    const subtitle = document.getElementById('viewSubtitle');
    if (subtitle && currentTab === 'overview') {
      subtitle.textContent = `Homespace for ${cleanName}`;
    }
    const switcher = document.getElementById('groupSwitcher');
    if (switcher) {
      const opt = switcher.querySelector(`option[value="${currentGroupId}"]`);
      if (opt) opt.textContent = `${cleanName} (${currentGroupDetails.role})`;
    }
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function resetWorkspaceInviteCode(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  openRegenerateJoinCodeModal();
}

async function saveMemberConstraints(apprId, discId, expId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  const requireApproval = document.getElementById(apprId) ? document.getElementById(apprId).checked : true;
  const allowDiscussions = document.getElementById(discId) ? document.getElementById(discId).checked : true;
  const restrictExpenses = document.getElementById(expId) ? document.getElementById(expId).checked : false;

  const newSettings = {
    ...(currentGroupDetails.settings || {}),
    requireApproval,
    allowMemberDiscussions: allowDiscussions,
    restrictExpensesToLeaders: restrictExpenses
  };

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/settings`, {
      method: 'PATCH',
      body: JSON.stringify({ settings: newSettings })
    });
    currentGroupDetails.settings = newSettings;
    showToast(res.message || 'Permission constraints saved.', 'success');
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function confirmDeleteWorkspace(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (!currentGroupId || !currentGroupDetails) return;
  const wsName = currentGroupDetails.name || 'this workspace';
  const confirmation = await gsConfirm(`Are you sure you want to permanently delete "${wsName}"?\n\nThis will permanently remove all tasks, discussions, documents, expenses, and member records for this workspace. This action cannot be undone.`, { title: 'Delete workspace?', confirmText: 'Delete', danger: true });
  if (!confirmation) return;

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}`, {
      method: 'DELETE'
    });
    showToast(res.message || `Workspace "${wsName}" deleted successfully.`, 'success');
    closeModal('workspaceSettingsModal');
    localStorage.removeItem('groupspace_active_group_id');
    currentGroupId = null;
    window.currentGroupId = null;
    currentGroupDetails = null;
    await loadWorkspacesDropdown();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function saveMemberPref(key, value) {
  const currentUserId = currentUser ? currentUser.id : 'default';
  localStorage.setItem(`groupspace_pref_${currentUserId}_${key}`, String(value));
  if (typeof window.refreshAppFeed === 'function') {
    window.refreshAppFeed();
  }
  showToast('Preference saved.', 'success');
}

async function approveTaskInline(taskId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/tasks/${taskId}/approve`, {
      method: 'PUT',
      body: JSON.stringify({ approved: true, approvalNotes: 'Approved by workspace leader.' })
    });
    showToast(res.message || 'Task approved and marked Done.', 'success');
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function rejectTaskInline(taskId, taskTitle, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  const notes = window.gsPrompt ? await window.gsPrompt(`Enter rejection reason / revision notes for "${taskTitle}":`, 'Revisions required before approval.', { title: 'Reject Task' }) : prompt(`Enter rejection reason / revision notes for "${taskTitle}":`, 'Revisions required before approval.');
  if (notes === null) return; // User cancelled
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/tasks/${taskId}/approve`, {
      method: 'PUT',
      body: JSON.stringify({ approved: false, approvalNotes: notes.trim() || 'Revisions required.' })
    });
    showToast(res.message || 'Task returned to In Progress for revisions.', 'success');
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function handleMemberSelfRoleDropdown(selectElem) {
  if (!selectElem) return;
  const chosen = selectElem.value;
  selectElem.value = 'member';
  if (chosen === 'leader' || chosen === 'co_leader') {
    openRequestLeadershipModal();
  }
}

function openRequestLeadershipModal() {
  const textarea = document.getElementById('leadershipRequestReason');
  if (textarea) textarea.value = '';
  openModal('requestLeadershipModal');
  if (textarea) setTimeout(() => textarea.focus(), 60);
}

async function submitLeadershipRequest(event) {
  if (event) {
    event.preventDefault();
  }
  const reasonInput = document.getElementById('leadershipRequestReason');
  const message = reasonInput ? reasonInput.value.trim() : '';
  if (!message) {
    showToast('Please provide a reason for requesting leadership.', 'error');
    return;
  }
  const submitBtn = document.getElementById('submitLeadershipRequestBtn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
  }
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/leadership-requests`, {
      method: 'POST',
      body: JSON.stringify({ message })
    });
    showToast(res.message || 'Leadership request sent to the workspace Leader.', 'success');
    closeModal('requestLeadershipModal');
    if (reasonInput) reasonInput.value = '';
  } catch (err) {
    showToast(err.message || 'Failed to submit leadership request.', 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Request';
    }
  }
}

window.handleMemberSelfRoleDropdown = handleMemberSelfRoleDropdown;
window.openRequestLeadershipModal = openRequestLeadershipModal;
window.submitLeadershipRequest = submitLeadershipRequest;

async function changeMemberRole(userId, newRole) {
  const currentUserId = currentUser ? Number(currentUser.id) : null;
  const userRole = (currentGroupDetails && currentGroupDetails.role) ? currentGroupDetails.role.toLowerCase() : 'member';
  if (userRole === 'member' || (Number(userId) === currentUserId && newRole !== 'member')) {
    openRequestLeadershipModal();
    return;
  }

  const members = (currentGroupDetails && Array.isArray(currentGroupDetails.members)) ? currentGroupDetails.members : [];
  const target = members.find(m => Number(m.user_id) === Number(userId));
  const targetName = target ? target.full_name : 'this member';

  if (newRole === 'leader') {
    const ok = await gsConfirm(
      `Transfer leadership to ${targetName}? You will become a Member and lose leader actions in this workspace.`,
      { title: 'Transfer leadership?', confirmText: 'Transfer Leadership', danger: true }
    );
    if (!ok) { loadOverview(); return; }
  } else if (newRole === 'co_leader') {
    const currentCo = members.find(m => m.role === 'co_leader' && Number(m.user_id) !== Number(userId));
    if (currentCo) {
      const ok = await gsConfirm(
        `${currentCo.full_name} is currently Co-Leader and will become a Member. Make ${targetName} the new Co-Leader?`,
        { title: 'Replace Co-Leader?', confirmText: 'Replace Co-Leader' }
      );
      if (!ok) { loadOverview(); return; }
    }
  }

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/members/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: newRole })
    });
    const demoted = res && res.data && res.data.actorDemoted;
    showToast(demoted ? `Leadership transferred to ${targetName}. You are now a Member.` : (res.message || 'Member role updated successfully.'), 'success');
    const gRes = await apiFetch(`/api/groups/${currentGroupId}`);
    currentGroupDetails = gRes.data;
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
    loadOverview();
  }
}

async function removeMemberFromWorkspace(userId, memberName) {
  if (!(await gsConfirm(`Are you sure you want to remove ${memberName} from this workspace?`, { title: 'Remove member?', confirmText: 'Remove', danger: true }))) return;
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/members/${userId}`, {
      method: 'DELETE'
    });
    showToast(res.message || `${memberName} removed from workspace.`, 'success');
    const gRes = await apiFetch(`/api/groups/${currentGroupId}`);
    currentGroupDetails = gRes.data;
    loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function getActivityIcon(type) {
  const t = String(type || '').toUpperCase();
  if (t.includes('FLAGGED') || t.includes('BLOCKED')) {
    return `<span class="badge-act" style="font-size:11px; font-weight:600; color:#ef4444; background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.2); padding:2px 7px; border-radius:6px; display:inline-block; line-height:1.2;">Alert</span>`;
  }
  if (t.includes('TASK')) {
    return `<span class="badge-act" style="font-size:11px; font-weight:600; color:var(--primary); background:rgba(79,70,229,0.08); border:1px solid rgba(79,70,229,0.18); padding:2px 7px; border-radius:6px; display:inline-block; line-height:1.2;">Task</span>`;
  }
  if (t.includes('EXPENSE')) {
    return `<span class="badge-act" style="font-size:11px; font-weight:600; color:#059669; background:rgba(5,150,105,0.08); border:1px solid rgba(5,150,105,0.18); padding:2px 7px; border-radius:6px; display:inline-block; line-height:1.2;">Finance</span>`;
  }
  if (t.includes('NOTE') || t.includes('NOTEBOOK')) {
    return `<span class="badge-act" style="font-size:11px; font-weight:600; color:#0284c7; background:rgba(2,132,199,0.08); border:1px solid rgba(2,132,199,0.18); padding:2px 7px; border-radius:6px; display:inline-block; line-height:1.2;">Note</span>`;
  }
  if (t.includes('TOPIC') || t.includes('COMMENT') || t.includes('MENTION')) {
    return `<span class="badge-act" style="font-size:11px; font-weight:600; color:#7c3aed; background:rgba(124,58,237,0.08); border:1px solid rgba(124,58,237,0.18); padding:2px 7px; border-radius:6px; display:inline-block; line-height:1.2;">Topic</span>`;
  }
  if (t.includes('WORKSPACE') || t.includes('MEMBER')) {
    return `<span class="badge-act" style="font-size:11px; font-weight:600; color:var(--text); background:rgba(148,163,184,0.12); border:1px solid var(--border); padding:2px 7px; border-radius:6px; display:inline-block; line-height:1.2;">Team</span>`;
  }
  return `<span class="badge-act" style="font-size:11px; font-weight:600; color:var(--muted-foreground, #64748b); background:rgba(148,163,184,0.12); border:1px solid var(--border); padding:2px 7px; border-radius:6px; display:inline-block; line-height:1.2;">Event</span>`;
}

// ================= TAB 2: KANBAN TASKS & DUAL-APPROVAL ================= //
async function loadTasks() {
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/tasks`);
    const tasks = res.data || [];
    window.currentTasks = tasks;

    const cols = {
      TODO: document.getElementById('col-todo'),
      IN_PROGRESS: document.getElementById('col-in_progress'),
      PENDING_APPROVAL: document.getElementById('col-pending_approval'),
      DONE: document.getElementById('col-done')
    };

    const counts = { TODO: 0, IN_PROGRESS: 0, PENDING_APPROVAL: 0, DONE: 0 };
    Object.values(cols).forEach(c => c.innerHTML = '');

    const isLeader = currentGroupDetails && (currentGroupDetails.role === 'leader' || currentGroupDetails.role === 'co_leader');

    tasks.forEach(t => {
      counts[t.status] = (counts[t.status] || 0) + 1;
      const targetCol = cols[t.status] || cols.TODO;

      const card = typeof renderKanbanCard === 'function'
        ? renderKanbanCard(t)
        : createDefaultKanbanCard(t);

      targetCol.appendChild(card);
    });

    document.getElementById('count-todo').textContent = counts.TODO;
    document.getElementById('count-in_progress').textContent = counts.IN_PROGRESS;
    document.getElementById('count-pending_approval').textContent = counts.PENDING_APPROVAL;
    document.getElementById('count-done').textContent = counts.DONE;

    if (typeof updateLeaderBacklogBadge === 'function') {
      updateLeaderBacklogBadge(counts.PENDING_APPROVAL, isLeader);
    }

  } catch (err) {
    showToast(err.message, 'error');
  }
}

function createDefaultKanbanCard(task) {
  if (typeof renderKanbanCard === 'function') {
    return renderKanbanCard(task);
  }
  const card = document.createElement('div');
  const statusClass = task.status === 'PENDING_APPROVAL' ? 'pending-approval' : task.status === 'DONE' ? 'done' : '';
  card.className = `kanban-card ${statusClass}`.trim();
  card.setAttribute('data-task-id', task.id);
  card.onclick = () => {
    if (typeof openTaskDetailsModal === 'function') openTaskDetailsModal(task.id);
  };
  card.style.cssText = 'cursor:pointer; padding:12px 14px; border:1px solid var(--border); border-radius:8px; background:var(--card, #ffffff);';

  const titleEl = document.createElement('div');
  titleEl.className = 'kanban-card-title';
  titleEl.style.cssText = 'font-weight:700; font-size:0.92rem; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.35; margin-bottom:4px;';
  titleEl.textContent = task.title || 'Untitled Task';

  const assigneeEl = document.createElement('div');
  assigneeEl.className = 'kanban-card-assignee';
  assigneeEl.style.cssText = 'font-size:0.8rem; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2;';
  const assigneesList = Array.isArray(task.assignees) ? task.assignees : [];
  if (assigneesList.length > 1) {
    assigneeEl.textContent = assigneesList.map(a => a.full_name).join(', ');
  } else {
    assigneeEl.textContent = task.assignee_name ? task.assignee_name : 'Unassigned';
  }

  card.appendChild(titleEl);
  card.appendChild(assigneeEl);
  return card;
}

let isSubmittingTask = false;
window.isSubmittingTask = isSubmittingTask;

async function handleCreateTask(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();

  if (isSubmittingTask || window.isSubmittingTask) {
    console.warn('[Tasks] Task creation submission already in-flight; ignoring duplicate click.');
    return;
  }

  const title = document.getElementById('taskTitle').value.trim();
  const description = document.getElementById('taskDesc').value.trim();
  const priority = document.getElementById('taskPriority').value;
  const isLeader = currentGroupDetails && (currentGroupDetails.role === 'leader' || currentGroupDetails.role === 'co_leader');
  
  // Force member task assignment to themselves; Leaders can select 0, 1, multiple, or all members
  const selectedIds = isLeader
    ? Array.from(document.querySelectorAll('.task-assignee-chk:checked')).map(c => Number(c.value)).filter(Boolean)
    : (currentUser ? [Number(currentUser.id)] : []);
  const assignAll = isLeader && Boolean(document.getElementById('taskAssignAllChk')?.checked);
  const separatePerMember = isLeader && selectedIds.length > 1 && Boolean(document.getElementById('taskSeparatePerMember')?.checked);
  const assignedToUserId = selectedIds[0] || (isLeader ? document.getElementById('taskAssignee')?.value : (currentUser ? currentUser.id : ''));

  const estimatedDueDate = document.getElementById('taskDueDate') ? document.getElementById('taskDueDate').value : '';

  if (!title) {
    showToast('Please enter a task title.', 'error');
    return;
  }

  if (!estimatedDueDate) {
    showToast('Please select an estimated deadline date.', 'error');
    return;
  }

  const submitBtn = document.getElementById('createTaskSubmitBtn');
  const originalBtnHtml = submitBtn ? submitBtn.innerHTML : 'Create Task';

  // Immediately lock state and disable submit button & pointer events
  isSubmittingTask = true;
  window.isSubmittingTask = true;

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.style.pointerEvents = 'none';
    submitBtn.innerHTML = '<span class="task-btn-spinner" style="display:inline-block; width:12px; height:12px; border:2px solid #ffffff; border-top-color:transparent; border-radius:50%; animation:gs-spin 0.6s linear infinite; margin-right:6px; vertical-align:middle;"></span>Creating...';
  }

  try {
    await apiFetch(`/api/groups/${currentGroupId}/tasks`, {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        priority,
        assignedToUserId,
        assignedToUserIds: selectedIds,
        assignAll,
        separatePerMember,
        estimated_due_date: estimatedDueDate,
        dueDate: estimatedDueDate
      })
    });
    closeModal('createTaskModal');
    document.getElementById('createTaskForm').reset();
    const successMsg = !isLeader
      ? 'Task created and submitted for Leader Approval!'
      : (separatePerMember ? `Created ${selectedIds.length} individual tasks!` : 'Task added to board!');
    showToast(successMsg, 'success');
    loadTasks();
    if (typeof calendarInstance !== 'undefined' && calendarInstance) {
      calendarInstance.refetchEvents();
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    isSubmittingTask = false;
    window.isSubmittingTask = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.style.pointerEvents = 'auto';
      submitBtn.innerHTML = originalBtnHtml;
    }
  }
}

async function updateTaskStatus(taskId, status) {
  try {
    await apiFetch(`/api/groups/${currentGroupId}/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    showToast(`Task status updated.`, 'success');
    loadTasks();
    if (currentTab === 'overview') loadOverview();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openReviewModal(taskId, title) {
  reviewTaskId = taskId;
  document.getElementById('reviewTaskTitle').textContent = title;
  document.getElementById('reviewNotes').value = '';
  openModal('reviewTaskModal');
}

async function submitReview(approved, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (!reviewTaskId) return;
  const approvalNotes = document.getElementById('reviewNotes').value.trim();

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/tasks/${reviewTaskId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ approved, approvalNotes })
    });
    closeModal('reviewTaskModal');
    showToast(res.message, 'success');
    loadTasks();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteTask(taskId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (!(await gsConfirm('Are you sure you want to delete this task?', { title: 'Delete task?', confirmText: 'Delete', danger: true }))) return;
  try {
    await apiFetch(`/api/groups/${currentGroupId}/tasks/${taskId}`, { method: 'DELETE' });
    showToast('Task deleted.', 'success');
    loadTasks();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ================= TAB 3: NOTEBOOK ================= //
let dashboardNotebookFolders = [];
let activeDashboardFolderFilter = 'ALL';
let dashboardNotebookNotesCache = [];
let activeShareNoteId = null;

function extractDashboardAutoTitle(rawContent = '') {
  const cleaned = String(rawContent || '')
    .replace(/^<!--GS_SHAPES_JSON:.*?-->/s, '')
    .replace(/^<!--GS_PAGE_SETUP:.*?-->/s, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  if (!cleaned) return 'Untitled Note';
  const firstLine = cleaned.split(/\r?\n/).map(l => l.trim()).find(Boolean) || cleaned;
  const sentenceMatch = firstLine.match(/^(.+?[.!?])(?:\s|$)/);
  const candidate = (sentenceMatch ? sentenceMatch[1] : firstLine).trim();
  return (candidate.length > 65 ? candidate.slice(0, 65).trim() : candidate) || 'Untitled Note';
}

async function loadDashboardFolders() {
  if (!currentGroupId) return [];
  try {
    const res = await apiFetch(`/api/notebooks/folders/${currentGroupId}`);
    dashboardNotebookFolders = Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    dashboardNotebookFolders = [];
  }
  window.dashboardNotebookFolders = dashboardNotebookFolders;
  renderDashboardFoldersBar();
  populateNoteFolderSelect();
  return dashboardNotebookFolders;
}

function populateNoteFolderSelect() {
  const select = document.getElementById('noteFolderSelect');
  if (!select) return;
  select.innerHTML = `<option value="">Uncategorized (Root)</option>` +
    dashboardNotebookFolders.map(f => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('');
}

/**
 * Renders every folder as a labelled section (Uncategorized first, then each
 * folder in order, including empty ones) so "All Folders" shows the full tree.
 */
function buildFolderSectionsHtml(notes, folders, renderCard, filterFnName) {
  const headingStyle = 'grid-column:1/-1; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 2px; margin-top:8px; border-bottom:1px solid var(--border); font-size:13px; font-weight:700; color:var(--foreground); cursor:pointer;';
  const countStyle = 'font-size:11px; font-weight:600; color:var(--muted-foreground);';
  const emptyStyle = 'grid-column:1/-1; font-size:12px; color:var(--muted-foreground); padding:4px 2px 8px;';
  const section = (label, filterArg, items) => `
    <div style="${headingStyle}" onclick="${filterFnName}(${filterArg})" title="Open ${escapeHtml(label)}">
      <span>${escapeHtml(label)}</span><span style="${countStyle}">${items.length} ${items.length === 1 ? 'page' : 'pages'}</span>
    </div>
    ${items.length ? items.map(renderCard).join('') : `<div style="${emptyStyle}">No pages in this folder yet.</div>`}
  `;

  const root = notes.filter(n => !n.folder_id);
  let html = section('Uncategorized', "'ROOT'", root);
  folders.forEach(f => {
    html += section(f.name, f.id, notes.filter(n => Number(n.folder_id) === Number(f.id)));
  });
  return html;
}

function renderDashboardFoldersBar() {
  const bar = document.getElementById('notebookFoldersBar');
  if (!bar) return;

  const allActive = activeDashboardFolderFilter === 'ALL';
  let html = `
    <button type="button" onclick="openCreateNoteModal()" style="padding:5px 12px; border-radius:20px; font-size:12px; font-weight:600; cursor:pointer; border:1px solid var(--primary); background:var(--primary); color:#ffffff; transition:opacity 0.15s ease;">
      + New Document
    </button>
    <span aria-hidden="true" style="width:1px; height:18px; background:var(--border); margin:0 2px; display:inline-block;"></span>
    <button type="button" onclick="filterDashboardNotesByFolder('ALL')" style="padding:5px 12px; border-radius:20px; font-size:12px; font-weight:600; cursor:pointer; border:1px solid ${allActive ? '#10b981' : 'var(--border)'}; background:${allActive ? 'rgba(16,185,129,0.15)' : 'var(--card)'}; color:${allActive ? '#10b981' : 'var(--text)'};">
      All Folders
    </button>
    <button type="button" onclick="filterDashboardNotesByFolder('ROOT')" style="padding:5px 12px; border-radius:20px; font-size:12px; font-weight:600; cursor:pointer; border:1px solid ${activeDashboardFolderFilter === 'ROOT' ? '#38bdf8' : 'var(--border)'}; background:${activeDashboardFolderFilter === 'ROOT' ? 'rgba(56,189,248,0.15)' : 'var(--card)'}; color:${activeDashboardFolderFilter === 'ROOT' ? '#38bdf8' : 'var(--text)'};">
      Uncategorized
    </button>
  `;

  dashboardNotebookFolders.forEach(f => {
    const isActive = String(activeDashboardFolderFilter) === String(f.id);
    html += `
      <div style="display:inline-flex; align-items:center; gap:4px; padding:4px 10px; border-radius:20px; font-size:12px; font-weight:600; border:1px solid ${isActive ? '#38bdf8' : 'var(--border)'}; background:${isActive ? 'rgba(56,189,248,0.15)' : 'var(--card)'}; color:${isActive ? '#38bdf8' : 'var(--text)'};">
        <span style="cursor:pointer;" onclick="filterDashboardNotesByFolder(${f.id})">${escapeHtml(f.name)}</span>
        <button type="button" title="Delete Folder" onclick="deleteDashboardFolder(${f.id}, event)" style="background:transparent; border:none; color:#ef4444; font-size:11px; cursor:pointer; padding:0 2px; line-height:1;">✕</button>
      </div>
    `;
  });

  bar.innerHTML = html;
}

function filterDashboardNotesByFolder(folderId) {
  activeDashboardFolderFilter = folderId;
  renderDashboardFoldersBar();
  renderDashboardNotesGrid(dashboardNotebookNotesCache);
}
window.filterDashboardNotesByFolder = filterDashboardNotesByFolder;

async function promptCreateDashboardFolder() {
  const name = window.gsPrompt ? await window.gsPrompt('Enter new folder name:', '', { title: 'New Folder', placeholder: 'Folder name...' }) : window.prompt('Enter new folder name:');
  if (!name || !name.trim()) return;
  try {
    await apiFetch('/api/notebooks/folders', {
      method: 'POST',
      body: JSON.stringify({ groupId: currentGroupId, name: name.trim() })
    });
    showToast('Folder created!', 'success');
    await loadDashboardFolders();
  } catch (err) {
    showToast(err.message || 'Failed to create folder.', 'error');
  }
}

async function deleteDashboardFolder(folderId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  const confirmed = await gsConfirm('Are you sure you want to delete this folder and all notes inside it? This action cannot be undone.', { title: 'Delete folder?', confirmText: 'Delete', danger: true });
  if (!confirmed) return;

  try {
    await apiFetch(`/api/notebooks/folders/${folderId}?groupId=${currentGroupId}`, {
      method: 'DELETE'
    });
    if (String(activeDashboardFolderFilter) === String(folderId)) {
      activeDashboardFolderFilter = 'ALL';
    }
    showToast('Folder and its notes deleted.', 'success');
    await loadNotebook();
  } catch (err) {
    showToast(err.message || 'Failed to delete folder.', 'error');
  }
}

let createNoteModalMode = 'group';

function openCreateNoteModal(mode = 'group') {
  createNoteModalMode = mode === 'personal' ? 'personal' : 'group';
  // Ensure the creation modal is clean without any injected toolbars
  const rogueToolbars = document.querySelectorAll('#createNoteModal .notebook-rich-toolbar, #createNoteModal #notebookToolbarContainer');
  rogueToolbars.forEach(el => el.remove());

  const modalTitle = document.getElementById('createNoteModalTitle');
  const titleLabel = document.getElementById('createNoteTitleLabel');
  const titleInput = document.getElementById('noteTitle');
  if (titleInput) titleInput.value = '';

  if (createNoteModalMode === 'personal') {
    if (modalTitle) modalTitle.textContent = 'New Private Note';
    if (titleLabel) titleLabel.textContent = 'Note Title *';
    if (titleInput) titleInput.placeholder = 'Enter private note title...';
  } else {
    if (modalTitle) modalTitle.textContent = 'New Document';
    if (titleLabel) titleLabel.textContent = 'Document Title *';
    if (titleInput) titleInput.placeholder = 'Enter document title (e.g. Project Architecture)...';
    populateNoteFolderSelect();
    const select = document.getElementById('noteFolderSelect');
    if (select && activeDashboardFolderFilter !== 'ALL' && activeDashboardFolderFilter !== 'ROOT') {
      select.value = String(activeDashboardFolderFilter);
    }
  }
  openModal('createNoteModal');
  if (titleInput) setTimeout(() => titleInput.focus(), 60);
}

async function parseUploadedDocument(file) {
  if (!file) throw new Error('No file selected.');
  const nameParts = file.name.split('.');
  const ext = (nameParts.length > 1 ? nameParts.pop() : '').toLowerCase();

  // Helper to dynamically load script if missing
  async function ensureScript(globalVar, cdnUrl) {
    if (typeof window[globalVar] !== 'undefined') return true;
    try {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = cdnUrl;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
      return typeof window[globalVar] !== 'undefined';
    } catch (e) {
      console.warn('[DashboardDocImport] Could not load ' + globalVar + ' from CDN:', e);
      return false;
    }
  }

  // 1. Microsoft Word Document (.docx / .doc)
  if (ext === 'docx' || ext === 'doc') {
    await ensureScript('mammoth', 'https://unpkg.com/mammoth/mammoth.browser.min.js') ||
      await ensureScript('mammoth', 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js');
    if (typeof mammoth !== 'undefined' && mammoth.convertToHtml) {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.convertToHtml({ arrayBuffer });
        if (result && result.value && result.value.trim()) {
          return {
            html: result.value,
            messages: result.messages || []
          };
        }
      } catch (mammothErr) {
        console.warn('[DashboardDocImport] Mammoth error, using binary/text fallback:', mammothErr);
      }
    }

    // Fallback: Extract clean printable text if Mammoth fails or file is legacy .doc
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let text = '';
      let chunk = '';
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        if ((b >= 32 && b <= 126) || b === 10 || b === 13) {
          chunk += String.fromCharCode(b);
          if (chunk.length > 400) {
            text += chunk;
            chunk = '';
          }
        } else if (chunk.length > 3) {
          text += chunk + '\n';
          chunk = '';
        } else {
          chunk = '';
        }
      }
      text += chunk;
      const lines = text.split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l.length > 8 && !/[^\x20-\x7E\t]/.test(l));
      if (lines.length > 0) {
        return {
          html: lines.map(l => '<p>' + escapeHtml(l) + '</p>').join(''),
          rawText: lines.join('\n')
        };
      }
    } catch (fallbackErr) {
      console.warn('[DashboardDocImport] Word fallback error:', fallbackErr);
    }
    throw new Error('Could not parse Word document. Please ensure it is a valid .docx file.');
  }

  // 2. Adobe PDF Document (.pdf) — Emit pdf.js <canvas> page stack for main document sheet
  if (ext === 'pdf') {
    await ensureScript('pdfjsLib', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
    if (typeof pdfjsLib === 'undefined' || !pdfjsLib.getDocument) {
      throw new Error('Could not load pdf.js to render PDF pages.');
    }
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    const arrayBuffer = await file.arrayBuffer();
    const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0), isEvalSupported: false }).promise;

    let pdfDataUrl = '';
    if (file.size <= 25 * 1024 * 1024) {
      try {
        pdfDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      } catch (readErr) {
        console.warn('[DashboardDocImport] Could not encode PDF DataURL for persistence:', readErr);
      }
    }

    const canvasesHtml = Array.from({ length: pdfDoc.numPages }, (_, idx) =>
      `<canvas class="nb-pdf-page-canvas" data-pdf-page="${idx + 1}"></canvas>`
    ).join('');

    return {
      html: `
        <div class="pdf-preview-wrapper" contenteditable="false" data-pdf-name="${escapeHtml(file.name)}"${pdfDataUrl ? ` data-pdf-src="${pdfDataUrl}"` : ''}>
          <p style="font-size: 13px; color: #64748b; margin-bottom: 8px;">
            PDF Preview (${pdfDoc.numPages} page${pdfDoc.numPages === 1 ? '' : 's'}): <strong>${escapeHtml(file.name)}</strong>
          </p>
          <div class="pdf-canvas-stack">
            ${canvasesHtml}
          </div>
        </div><p><br></p>
      `
    };
  }

  // 3. Plain Text (.txt) — Preserve line-by-line paragraph spacing
  if (ext === 'txt') {
    const text = typeof file.text === 'function'
      ? await file.text()
      : await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(String(e.target.result || ''));
          reader.onerror = reject;
          reader.readAsText(file);
        });
    const html = text
      .split(/\r?\n/)
      .map(line => `<p>${line ? escapeHtml(line) : '&nbsp;'}</p>`)
      .join('');
    return { html, rawText: text };
  }

  // 4. Markdown (.md, .markdown)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const raw = String(e.target.result || '');
      const paragraphs = raw.split(/\r?\n\r?\n/).map(para => {
        const trimmed = para.trim();
        if (!trimmed) return '';
        if (trimmed.startsWith('### ')) return '<h3>' + escapeHtml(trimmed.slice(4)) + '</h3>';
        if (trimmed.startsWith('## ')) return '<h2>' + escapeHtml(trimmed.slice(3)) + '</h2>';
        if (trimmed.startsWith('# ')) return '<h1>' + escapeHtml(trimmed.slice(2)) + '</h1>';
        return '<p>' + escapeHtml(trimmed).replace(/\r?\n/g, '<br>') + '</p>';
      }).filter(Boolean).join('');
      resolve({
        html: paragraphs || '<p>' + escapeHtml(raw) + '</p>',
        rawText: raw
      });
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

async function handleDashboardImportDocument(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    if (!currentGroupId) {
      currentGroupId = window.currentGroupId || localStorage.getItem('groupspace_active_group_id');
    }
    if (!currentGroupId) {
      showToast('Please select or open a workspace before importing a document.', 'error');
      return;
    }

    showToast('Parsing "' + file.name + '"...', 'info');
    const parsed = await parseUploadedDocument(file);
    const content = parsed.html || '<p>(Empty Document)</p>';
    const baseTitle = file.name.replace(/\.[^/.]+$/, '').trim() || 'Imported Document';
    const autoTitle = (baseTitle !== 'Imported Document' && baseTitle.length > 1) ? baseTitle : (extractDashboardAutoTitle(content) || baseTitle);
    const folderId = (activeDashboardFolderFilter !== 'ALL' && activeDashboardFolderFilter !== 'ROOT') ? Number(activeDashboardFolderFilter) : null;

    const res = await apiFetch('/api/groups/' + currentGroupId + '/notes', {
      method: 'POST',
      body: JSON.stringify({
        title: autoTitle,
        content: content,
        folderId,
        tags: 'imported'
      })
    });
    showToast('Imported "' + autoTitle + '"!', 'success');
    event.target.value = '';
    await loadNotebook();
    if (res && res.data && res.data.id) {
      window.location.href = '/notebook.html?groupId=' + currentGroupId + '&noteId=' + res.data.id;
    }
  } catch (err) {
    console.error('[DashboardImport] Error:', err);
    showToast(err.message || 'Failed to import document.', 'error');
  } finally {
    event.target.value = '';
  }
}

async function moveDashboardNoteToFolder(noteId, folderIdValue) {
  const note = dashboardNotebookNotesCache.find(n => Number(n.id) === Number(noteId));
  if (!note) return;
  const folderId = folderIdValue ? Number(folderIdValue) : null;
  try {
    await apiFetch(`/api/groups/${currentGroupId}/notes/${noteId}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: note.title,
        content: note.content,
        tags: note.tags || '',
        isPinned: Boolean(note.is_pinned),
        folderId
      })
    });
    showToast('Moved page to folder.', 'success');
    await loadNotebook();
  } catch (err) {
    showToast(err.message || 'Failed to move page.', 'error');
  }
}

function openDashboardShareModal(noteId) {
  const note = dashboardNotebookNotesCache.find(n => Number(n.id) === Number(noteId));
  if (!note) return;
  activeShareNoteId = note.id;

  const titleLabel = document.getElementById('shareNoteTitleLabel');
  if (titleLabel) titleLabel.textContent = note.title || extractDashboardAutoTitle(note.content);

  let permitted = [];
  if (Array.isArray(note.permitted_editors)) {
    permitted = note.permitted_editors.map(Number);
  } else if (typeof note.permitted_editors === 'string') {
    try { permitted = JSON.parse(note.permitted_editors).map(Number); } catch (e) {}
  }

  const creatorId = Number(note.created_by || note.author_user_id || 0);
  const members = (currentGroupDetails && Array.isArray(currentGroupDetails.members)) ? currentGroupDetails.members : [];
  const listEl = document.getElementById('shareNoteMembersList');
  if (listEl) {
    if (members.length === 0) {
      listEl.innerHTML = '<p style="color:var(--gray); font-size:12px;">No workspace members found.</p>';
    } else {
      listEl.innerHTML = members.map(m => {
        const uid = Number(m.user_id || m.id);
        const isCreator = uid === creatorId;
        const roleLower = String(m.role || '').toLowerCase();
        const isLeader = roleLower === 'leader' || roleLower === 'co_leader';
        const isAlwaysAllowed = isCreator || isLeader;
        const checked = isAlwaysAllowed || permitted.includes(uid);
        return `
          <label style="display:flex; align-items:center; justify-content:space-between; padding:8px 10px; border:1px solid var(--border); border-radius:8px; cursor:${isAlwaysAllowed ? 'default' : 'pointer'}; background:var(--card);">
            <div>
              <div style="font-size:13px; font-weight:600; color:var(--text);">${escapeHtml(m.full_name || m.email || 'Member')}</div>
              <div style="font-size:11px; color:var(--gray);">${isCreator ? 'Page Creator (Owner)' : (isLeader ? (roleLower === 'co_leader' ? 'Workspace Co-Leader' : 'Workspace Leader') : 'Member')}</div>
            </div>
            <input type="checkbox" class="share-note-member-cb" value="${uid}" ${checked ? 'checked' : ''} ${isAlwaysAllowed ? 'disabled' : ''}>
          </label>
        `;
      }).join('');
    }
  }
  openModal('shareNotePermissionsModal');
}

async function saveDashboardNotePermissions() {
  if (!activeShareNoteId) return;
  const checkboxes = document.querySelectorAll('.share-note-member-cb:not(:disabled)');
  const permittedEditors = [];
  checkboxes.forEach(cb => {
    if (cb.checked) permittedEditors.push(Number(cb.value));
  });

  try {
    await apiFetch(`/api/groups/${currentGroupId}/notes/${activeShareNoteId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permittedEditors })
    });
    closeModal('shareNotePermissionsModal');
    showToast('Page edit permissions updated!', 'success');
    await loadNotebook();
  } catch (err) {
    showToast(err.message || 'Failed to update permissions.', 'error');
  }
}

function renderDashboardNotesGrid(notes) {
  const container = document.getElementById('notebookGrid');
  if (!container) return;

  const showAllFolders = activeDashboardFolderFilter === 'ALL';
  const filtered = showAllFolders
    ? notes
    : (activeDashboardFolderFilter === 'ROOT'
        ? notes.filter(n => !n.folder_id)
        : notes.filter(n => String(n.folder_id || '') === String(activeDashboardFolderFilter)));

  if ((!filtered || filtered.length === 0) && !(showAllFolders && dashboardNotebookFolders.length > 0)) {
    container.innerHTML = '<p style="color:var(--gray); padding:30px;">No notebook pages in this view. Click <strong>+ New Page</strong> or <strong>Import Document</strong> to add one!</p>';
    return;
  }

  const currUid = currentUser ? Number(currentUser.id) : 0;
  const isLeaderRole = currentGroupDetails && ['leader', 'co_leader'].includes(String(currentGroupDetails.role || '').toLowerCase());

  const renderNoteCard = n => {
    const displayTitle = n.title || extractDashboardAutoTitle(n.content || '');
    const creatorId = Number(n.created_by || n.author_user_id || 0);
    let permitted = [];
    if (Array.isArray(n.permitted_editors)) permitted = n.permitted_editors.map(Number);
    const canEdit = isLeaderRole || creatorId === currUid || permitted.includes(currUid);
    const canManagePerms = isLeaderRole || creatorId === currUid;

    const folderObj = dashboardNotebookFolders.find(f => Number(f.id) === Number(n.folder_id));
    const folderName = folderObj ? folderObj.name : '';

    return `
      <div id="note-card-${n.id}" data-note-id="${n.id}" data-note-title="${escapeHtml(displayTitle)}" class="note-card ${n.is_pinned ? 'pinned' : ''}" style="cursor:pointer;" onclick="window.location.href='/notebook.html?groupId=' + currentGroupId + '&noteId=' + ${n.id}" title="Click to open in Full Editor">
        <div>
          <h4 style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <span>${escapeHtml(displayTitle)}</span>
            <span class="note-perm-badge ${canEdit ? 'is-edit' : 'is-readonly'}">
              ${canEdit ? 'Edit' : 'Read-Only'}
            </span>
          </h4>
          ${folderName ? `<div style="font-size:11.5px; color:var(--primary); margin-bottom:6px; font-weight:600;">${escapeHtml(folderName)}</div>` : ''}
        </div>
        <div onclick="event.stopPropagation();" class="note-card-actions-bar">
          ${n.tags ? `
            <div style="margin-bottom:8px; display:flex; gap:6px; flex-wrap:wrap; width:100%;">
              ${n.tags.split(',').filter(t => t.trim()).map(t => `<span style="font-size:11px; padding:2px 8px; background:var(--muted, #f1f5f9); border:1px solid var(--border); border-radius:6px; color:var(--primary); font-weight:600;">#${escapeHtml(t.trim())}</span>`).join('')}
            </div>
          ` : ''}
          <div class="note-meta" style="display:flex; justify-content:space-between; align-items:center; gap:8px; width:100%; margin-top:8px;">
            <span>By ${escapeHtml(n.author_name || 'Member')}</span>
            <div class="actions-dropdown-container">
              <button type="button" class="btn-card-more" aria-label="Note actions" aria-haspopup="true" aria-expanded="false" onclick="toggleActionsDropdown('noteCardMenu-${n.id}', event)" title="More actions">⋯</button>
              <div id="noteCardMenu-${n.id}" class="actions-dropdown-menu menu-up">
                <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); window.location.href='/notebook.html?groupId=' + currentGroupId + '&noteId=' + ${n.id};">
                  <span>Open in Full Editor</span>
                </button>
                <div class="actions-dropdown-select-wrap" onclick="event.stopPropagation();">
                  <label for="moveDashNote-${n.id}">Folder</label>
                  <select id="moveDashNote-${n.id}" onchange="moveDashboardNoteToFolder(${n.id}, this.value); closeAllActionDropdowns();" title="Move to folder">
                    <option value="">Uncategorized</option>
                    ${dashboardNotebookFolders.map(f => `<option value="${f.id}" ${Number(n.folder_id) === Number(f.id) ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
                  </select>
                </div>
                ${canManagePerms ? `<button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); openDashboardShareModal(${n.id});"><span>Share / Permissions</span></button>` : ''}
                <div class="actions-dropdown-divider"></div>
                <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); exportNotebook('pdf', ${n.id});"><span>Export PDF (.pdf)</span></button>
                <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); exportNotebook('docx', ${n.id});"><span>Export Word (.docx)</span></button>
                <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); exportNotebook('txt', ${n.id});"><span>Export Text (.txt)</span></button>
                ${canManagePerms ? `<div class="actions-dropdown-divider"></div><button type="button" class="actions-dropdown-item actions-dropdown-item-danger" onclick="closeAllActionDropdowns(); deleteNote(${n.id}, event);"><span>Delete</span></button>` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  container.innerHTML = showAllFolders
    ? buildFolderSectionsHtml(filtered, dashboardNotebookFolders, renderNoteCard, 'filterDashboardNotesByFolder')
    : filtered.map(renderNoteCard).join('');
}

async function loadNotebook(query = '') {
  const container = document.getElementById('notebookGrid');
  if (!container || !currentGroupId) return;

  container.innerHTML = '<p style="color:var(--gray); padding:30px;">Loading notebook pages...</p>';

  try {
    await loadDashboardFolders();

    // Primary: legacy flat notes endpoint
    const url = query
      ? `/api/groups/${currentGroupId}/notes?search=${encodeURIComponent(query)}`
      : `/api/groups/${currentGroupId}/notes`;

    let notes = [];
    try {
      const res = await apiFetch(url);
      notes = Array.isArray(res.data) ? res.data : [];
    } catch (primaryErr) {
      console.warn('[Notebook] Primary notes endpoint failed:', primaryErr.message);
    }

    // Fallback: collaborative notebooks endpoint
    if (notes.length === 0) {
      try {
        const nbRes = await apiFetch(`/api/notebooks/${currentGroupId}`);
        if (Array.isArray(nbRes.notes) && nbRes.notes.length > 0) {
          notes = nbRes.notes;
        } else if (Array.isArray(nbRes.data) && nbRes.data.length > 0) {
          const primaryNotebook = nbRes.data[0];
          try {
            const pagesRes = await apiFetch(`/api/notebooks/${primaryNotebook.id}/pages`);
            const pagesData = pagesRes.data;
            if (pagesData && Array.isArray(pagesData.pages)) {
              notes = pagesData.pages.map(p => ({
                id: p.id,
                title: p.title,
                content: p.content || '',
                tags: '',
                is_pinned: false,
                folder_id: p.folder_id || null,
                folder_name: p.folder_name || null,
                created_by: p.created_by || p.author_user_id,
                permitted_editors: p.permitted_editors || [],
                author_name: p.author_name || 'Member'
              }));
            }
          } catch (pagesErr) {
            console.warn('[Notebook] Pages fetch failed:', pagesErr.message);
          }
        }
      } catch (nbErr) {
        console.warn('[Notebook] Collaborative notebooks endpoint failed:', nbErr.message);
      }
    }

    dashboardNotebookNotesCache = notes;
    renderDashboardNotesGrid(notes);
  } catch (err) {
    console.error('[Notebook] loadNotebook error:', err);
    container.innerHTML = '<p style="color:var(--danger,#ff6b6b); padding:30px;">Error loading notebook. Please try again.</p>';
  }
}

function debounceNotesSearch() {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    const q = document.getElementById('noteSearchInput').value.trim();
    loadNotebook(q);
  }, 300);
}

async function handleCreateNoteChoice(choice, e) {
  if (e && typeof e.preventDefault === 'function') {
    e.preventDefault();
  }

  const titleEl   = document.getElementById('noteTitle');
  const contentEl = document.getElementById('noteContent');
  const tagsEl    = document.getElementById('noteTags');
  const pinnedEl  = document.getElementById('notePinned');
  const folderEl  = document.getElementById('noteFolderSelect');

  const manualTitle = titleEl ? titleEl.value.trim() : '';
  const title    = manualTitle || 'Untitled Document';
  const content  = contentEl ? contentEl.value : '';
  const tags     = tagsEl ? tagsEl.value.trim() : '';
  const isPinned = pinnedEl ? pinnedEl.checked : false;
  const folderId = (folderEl && folderEl.value) ? Number(folderEl.value) : null;

  if (!title) {
    showToast('Please enter a document title.', 'warning');
    if (titleEl) titleEl.focus();
    return;
  }

  // Find target button to toggle loading state and prevent duplicate submissions
  const saveBtn = document.getElementById('savePageBtn');
  const openBtn = document.getElementById('openInFullEditorBtn');
  const targetBtn = choice === 'open' ? openBtn : saveBtn;
  const originalText = targetBtn ? targetBtn.textContent : '';

  if (saveBtn) saveBtn.disabled = true;
  if (openBtn) openBtn.disabled = true;
  if (targetBtn) {
    targetBtn.textContent = choice === 'open' ? 'Opening...' : 'Saving...';
  }

  try {
    if (createNoteModalMode === 'personal') {
      const personalFolderId = (typeof activePersonalFolderFilter !== 'undefined' && activePersonalFolderFilter !== 'ALL' && activePersonalFolderFilter !== 'ROOT')
        ? Number(activePersonalFolderFilter)
        : null;
      const res = await apiFetch('/api/personal', {
        method: 'POST',
        body: JSON.stringify({
          type: 'NOTE',
          title,
          content: '',
          folder_id: personalFolderId,
          is_private: true
        })
      });

      closeModal('createNoteModal');
      const form = document.getElementById('createNoteForm');
      if (form) form.reset();

      const newNoteId = res && res.data ? res.data.id : null;
      if (choice === 'save' || !newNoteId) {
        showToast(`Private note "${title}" saved to library!`, 'success');
        await loadPersonalItems();
      } else {
        showToast(`Private note "${title}" created! Opening editor...`, 'success');
        window.location.href = `/notebook.html?personal=1${currentGroupId ? '&groupId=' + currentGroupId : ''}&noteId=${newNoteId}`;
      }
      return;
    }

    const res = await apiFetch(`/api/groups/${currentGroupId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ title, content, tags, isPinned, folderId })
    });

    closeModal('createNoteModal');

    const form = document.getElementById('createNoteForm');
    if (form) form.reset();

    const newNoteId = res && res.data ? res.data.id : null;

    if (choice === 'save' || !newNoteId) {
      showToast(`Document "${title}" saved to library!`, 'success');
      await loadNotebook();
    } else {
      showToast(`Document "${title}" created! Opening editor...`, 'success');
      window.location.href = `/notebook.html?groupId=${currentGroupId}&noteId=${newNoteId}`;
    }
  } catch (err) {
    console.error('Error saving notebook document:', err);
    showToast(err.message || 'Failed to save document.', 'error');
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = '💾 Save';
    }
    if (openBtn) {
      openBtn.disabled = false;
      openBtn.textContent = '✏️ Open in Full Editor';
    }
  }
}

async function handleCreateNote(e) {
  return handleCreateNoteChoice('open', e);
}

async function deleteNote(noteId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  if (!(await gsConfirm('Are you sure you want to delete this notebook page?', { title: 'Delete page?', confirmText: 'Delete', danger: true }))) return;
  try {
    await apiFetch(`/api/groups/${currentGroupId}/notes/${noteId}`, { method: 'DELETE' });
    showToast('Note deleted.', 'success');
    loadNotebook();
  } catch (err) {
    // Fallback: try notebook pages delete endpoint
    try {
      await apiFetch(`/api/notebooks/${noteId}/pages/${noteId}`, { method: 'DELETE' });
      showToast('Note deleted.', 'success');
      loadNotebook();
    } catch (e2) {
      showToast(err.message || 'Failed to delete note.', 'error');
    }
  }
}

// ================= PERSONAL FEED DRAWER ================= //
async function openPersonalFeedDrawer() {
  if (typeof window.togglePersonalFeed === 'function') {
    return window.togglePersonalFeed();
  }
  const drawer = document.getElementById('feedDrawer');
  const overlay = document.getElementById('feedDrawerOverlay');
  if (drawer && overlay) {
    const willOpen = !drawer.classList.contains('open');
    drawer.classList.toggle('open', willOpen);
    overlay.classList.toggle('open', willOpen);
    drawer.setAttribute('aria-hidden', willOpen ? 'false' : 'true');
    if (willOpen && typeof window.refreshAppFeed === 'function') {
      window.refreshAppFeed();
    }
  }
}

// Clean up any lingering floating bell button if present in DOM
document.addEventListener('DOMContentLoaded', () => {
  const legacyBell = document.getElementById('feedBellBtn');
  if (legacyBell) legacyBell.remove();
});

// ================= TAB 4: EXPENSES & SETTLEMENTS ================= //
async function loadExpenses() {
  try {
    const [expensesRes, summaryRes] = await Promise.all([
      apiFetch(`/api/groups/${currentGroupId}/expenses`),
      apiFetch(`/api/groups/${currentGroupId}/expenses/summary`)
    ]);

    const expenses = expensesRes.data || [];
    const summary = summaryRes.data || { totalSpent: 0, memberBalances: [], settlements: [] };
    window.currentExpenses = expenses;
    window.currentExpenseSummary = summary;

    const roundCurrency = (val) => Math.round((Number(val) || 0) * 100) / 100;
    document.getElementById('expTotalSpent').textContent = `₱${roundCurrency(summary.totalSpent).toFixed(2)}`;
    
    // Find current user balance
    const myBalance = summary.memberBalances.find(b => Number(b.userId) === Number(currentUser.id));
    const netEl = document.getElementById('expYourNet');
    if (myBalance) {
      const myNet = roundCurrency(myBalance.net);
      if (myNet > 0) {
        netEl.innerHTML = `+₱${myNet.toFixed(2)} <span class="stat-sub-pill positive">Owed to you</span>`;
        netEl.style.color = '#047857';
      } else if (myNet < 0) {
        netEl.innerHTML = `-₱${Math.abs(myNet).toFixed(2)} <span class="stat-sub-pill negative">You owe</span>`;
        netEl.style.color = '#dc2626';
      } else {
        netEl.innerHTML = `₱0.00 <span class="stat-sub-pill neutral">Settled</span>`;
        netEl.style.color = 'var(--foreground)';
      }
    } else {
      netEl.textContent = '₱0.00';
      netEl.style.color = 'var(--foreground)';
    }

    // Settlements plan
    const settlementsEl = document.getElementById('settlementList');
    const settlements = summary.settlements || [];
    document.getElementById('expSettlementCount').textContent = settlements.length;

    if (settlements.length === 0) {
      settlementsEl.innerHTML = '<p style="color:var(--gray); padding:10px 0;">All balances settled! Nobody owes anything right now.</p>';
    } else {
      settlementsEl.innerHTML = settlements.map(s => {
        const isFromMe = currentUser && Number(s.fromUserId) === Number(currentUser.id);
        const isToMe = currentUser && Number(s.toUserId) === Number(currentUser.id);
        const fromInitial = (s.fromName || 'U').charAt(0).toUpperCase();
        const toInitial = (s.toName || 'U').charAt(0).toUpperCase();

        const fromLabel = isFromMe ? 'You' : escapeHtml(s.fromName);
        const toLabel = isToMe ? 'You' : escapeHtml(s.toName);

        let badgeHtml = '';
        if (isToMe) {
          badgeHtml = '<span class="settlement-badge badge-incoming">You receive</span>';
        } else if (isFromMe) {
          badgeHtml = '<span class="settlement-badge badge-outgoing">You owe</span>';
        }

        const settledAmt = roundCurrency(s.amount);
        const actionButtonHtml = `<button type="button" class="btn-settle-action" onclick="openSettleUpModal(${s.fromUserId}, '${escapeHtml(s.fromName).replace(/'/g, "\\'")}', ${s.toUserId}, '${escapeHtml(s.toName).replace(/'/g, "\\'")}', ${settledAmt}, event)" title="Pre-fill settlement modal">
               Settle
             </button>`;

        return `
          <div class="settlement-card">
            <div class="settlement-main">
              <span class="settlement-avatar" title="${escapeHtml(s.fromName)}">${fromInitial}</span>
              <span class="settlement-user-chip ${isFromMe ? 'is-you' : ''}">${fromLabel}</span>
              <span class="settlement-owes-label">owes</span>
              <span class="settlement-arrow-icon" aria-label="pays">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
              </span>
              <span class="settlement-avatar" title="${escapeHtml(s.toName)}">${toInitial}</span>
              <span class="settlement-user-chip ${isToMe ? 'is-you' : ''}">${toLabel}</span>
              ${badgeHtml}
            </div>
            <div class="settlement-details-col">
              <span class="settlement-amount">₱${settledAmt.toFixed(2)}</span>
              ${actionButtonHtml}
            </div>
          </div>
        `;
      }).join('');
    }

    // Ledger table
    const tableBody = document.getElementById('expenseTableBody');
    if (expenses.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="7" style="color:var(--gray); text-align:center; padding:20px;">No expenses logged yet.</td></tr>';
      return;
    }

    tableBody.innerHTML = expenses.map(e => {
      const isSettlement = String(e.category || '').trim().toLowerCase() === 'settlement'
        || /^settlement:/i.test(String(e.title || '').trim());
      const formattedAmt = roundCurrency(e.amount).toFixed(2);
      const categoryBadgeHtml = isSettlement
        ? '<span class="expense-cat-badge ledger-badge-settlement">Settlement</span>'
        : `<span class="expense-cat-badge ledger-badge-expense">${escapeHtml(e.category || 'Expense')}</span>`;
      let parsedReceipt = null;
      if (e.receipt_attachment) {
        try {
          parsedReceipt = typeof e.receipt_attachment === 'string'
            ? JSON.parse(e.receipt_attachment)
            : e.receipt_attachment;
        } catch (_) {}
      }
      const receiptPillHtml = (parsedReceipt && parsedReceipt.dataUrl)
        ? `<button type="button" class="ledger-receipt-btn" onclick="openReceiptPreview(${e.id}, event)" title="View attached receipt / e-invoice">
             <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
             <span>Receipt</span>
           </button>`
        : '';
      return `
      <tr class="${isSettlement ? 'ledger-row-settlement' : 'ledger-row-expense'}">
        <td style="white-space:nowrap;">${escapeHtml(e.date || '')}</td>
        <td><strong>${escapeHtml(e.title)}</strong></td>
        <td>${categoryBadgeHtml}</td>
        <td>${escapeHtml(e.payer_name)}</td>
        <td>
          ${isSettlement
            ? '<span style="color:var(--muted-foreground); font-size:12px;">&mdash;</span>'
            : (e.split_type === 'SUBSET'
                ? `<span style="font-size:11px; color:var(--muted-foreground); font-weight:600;">Selected (${e.splits ? e.splits.length : 0})</span>`
                : (e.split_type === 'EXACT'
                    ? '<span style="font-size:11px; color:var(--muted-foreground); font-weight:600;">Exact Split</span>'
                    : (e.split_type === 'PERCENT'
                        ? '<span style="font-size:11px; color:var(--muted-foreground); font-weight:600;">Percentage</span>'
                        : (e.split_type === 'SHARES'
                            ? '<span style="font-size:11px; color:var(--muted-foreground); font-weight:600;">Shares</span>'
                            : `<span style="font-size:11px; color:var(--muted-foreground); font-weight:600;">All (${e.splits ? e.splits.length : 'Equal'})</span>`))))}
        </td>
        <td class="ledger-amount-cell ${isSettlement ? 'amount-settlement' : 'amount-expense'}" style="text-align:right; color:${isSettlement ? '#047857' : 'var(--foreground)'}; font-weight:700; font-variant-numeric:tabular-nums; white-space:nowrap;">₱${formattedAmt}</td>
        <td style="white-space:nowrap;">
          <div style="display:inline-flex; align-items:center; gap:6px;">
            ${receiptPillHtml}
            <button type="button" class="btn-table-action-delete" onclick="deleteExpense(${e.id}, event)" aria-label="Delete expense" title="Delete">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
    }).join('');

  } catch (err) {
    showToast(err.message, 'error');
  }
}


/* =========================================================
   DYNAMIC EXPENSE SPLIT BREAKDOWN CONTROLLER
   ========================================================= */

function renderExpenseSplitBreakdown() {
  const container = document.getElementById('expSplitBreakdownContainer');
  const badge = document.getElementById('expSplitSummaryBadge');
  if (!container) return;

  const members = (currentGroupDetails && Array.isArray(currentGroupDetails.members)) ? currentGroupDetails.members : [];
  if (members.length === 0) {
    container.innerHTML = '<p style="color:var(--muted-foreground); font-size:12px; margin:0; text-align:center;">No workspace members found to split with.</p>';
    if (badge) badge.textContent = '';
    return;
  }

  const total = parseFloat(document.getElementById('expAmount')?.value) || 0;
  const splitType = document.getElementById('expSplitType')?.value || 'EQUAL';

  if (splitType === 'EQUAL') {
    const perPerson = members.length > 0 ? (total / members.length).toFixed(2) : '0.00';
    if (badge) {
      badge.style.color = 'var(--muted-foreground)';
      badge.textContent = `₱${perPerson} / member (${members.length} members)`;
    }

    container.innerHTML = members.map(m => `
      <div class="split-member-row">
        <div class="split-member-info">
          <span class="split-member-avatar">${escapeHtml(m.full_name.charAt(0).toUpperCase())}</span>
          <span class="split-member-name">${escapeHtml(m.full_name)}</span>
        </div>
        <span style="font-weight:700; color:var(--foreground); font-size:13px;">₱${perPerson}</span>
      </div>
    `).join('');
  } else if (splitType === 'SUBSET') {
    container.innerHTML = members.map(m => `
      <div class="split-member-row">
        <label class="split-member-info" style="cursor:pointer; margin:0;">
          <input type="checkbox" class="exp-subset-chk" value="${m.user_id}" checked onchange="updateSubsetSplitTotal()" style="cursor:pointer; width:16px; height:16px;">
          <span class="split-member-avatar">${escapeHtml(m.full_name.charAt(0).toUpperCase())}</span>
          <span class="split-member-name">${escapeHtml(m.full_name)}</span>
        </label>
        <span id="subset-amt-${m.user_id}" style="font-weight:700; color:var(--foreground); font-size:13px;">₱0.00</span>
      </div>
    `).join('');
    updateSubsetSplitTotal();
  } else if (splitType === 'EXACT') {
    const baseSplit = members.length > 0 ? Math.round((total / members.length) * 100) / 100 : 0;
    const remainder = members.length > 0 ? Math.round((total - baseSplit * members.length) * 100) / 100 : 0;
    container.innerHTML = members.map((m, idx) => {
      const memberSplit = (idx === members.length - 1 ? Math.round((baseSplit + remainder) * 100) / 100 : baseSplit).toFixed(2);
      return `
      <div class="split-member-row">
        <div class="split-member-info">
          <span class="split-member-avatar">${escapeHtml(m.full_name.charAt(0).toUpperCase())}</span>
          <span class="split-member-name">${escapeHtml(m.full_name)}</span>
        </div>
        <div class="split-member-input-group">
          <span style="font-size:12px; font-weight:700; color:var(--muted-foreground);">₱</span>
          <input type="number" step="0.01" min="0" class="split-member-input exp-exact-input" data-user-id="${m.user_id}" value="${memberSplit}" oninput="updateExactSplitTotal()">
        </div>
      </div>
    `;
    }).join('');
    updateExactSplitTotal();
  } else if (splitType === 'PERCENT') {
    const defaultPct = members.length > 0 ? (100 / members.length).toFixed(1) : '0';
    container.innerHTML = members.map(m => `
      <div class="split-member-row">
        <div class="split-member-info">
          <span class="split-member-avatar">${escapeHtml(m.full_name.charAt(0).toUpperCase())}</span>
          <span class="split-member-name">${escapeHtml(m.full_name)}</span>
        </div>
        <div class="split-member-input-group">
          <input type="number" step="0.5" min="0" max="100" class="split-member-input exp-percent-input" data-user-id="${m.user_id}" value="${defaultPct}" oninput="updatePercentSplitTotal()">
          <span style="font-size:12px; font-weight:700; color:var(--muted-foreground);">%</span>
          <span id="pct-val-${m.user_id}" style="font-weight:700; font-size:12px; min-width:65px; text-align:right; color:var(--foreground);">₱0.00</span>
        </div>
      </div>
    `).join('');
    updatePercentSplitTotal();
  } else if (splitType === 'SHARES') {
    container.innerHTML = members.map(m => `
      <div class="split-member-row">
        <div class="split-member-info">
          <span class="split-member-avatar">${escapeHtml(m.full_name.charAt(0).toUpperCase())}</span>
          <span class="split-member-name">${escapeHtml(m.full_name)}</span>
        </div>
        <div class="split-member-input-group">
          <input type="number" step="1" min="0" max="100" class="split-member-input exp-shares-input" data-user-id="${m.user_id}" value="1" oninput="updateSharesSplitTotal()">
          <span style="font-size:11px; color:var(--muted-foreground); margin-right:4px;">share(s)</span>
          <span id="share-val-${m.user_id}" style="font-weight:700; font-size:12px; min-width:65px; text-align:right; color:var(--foreground);">₱0.00</span>
        </div>
      </div>
    `).join('');
    updateSharesSplitTotal();
  }
}

function updateSubsetSplitTotal() {
  const badge = document.getElementById('expSplitSummaryBadge');
  const total = parseFloat(document.getElementById('expAmount')?.value) || 0;
  const checked = Array.from(document.querySelectorAll('.exp-subset-chk:checked'));
  const allChks = Array.from(document.querySelectorAll('.exp-subset-chk'));

  const count = checked.length;
  const perPerson = count > 0 ? (total / count).toFixed(2) : '0.00';

  if (badge) {
    if (count === 0) {
      badge.style.color = '#dc2626';
      badge.textContent = 'Select at least 1 member';
    } else {
      badge.style.color = 'var(--muted-foreground)';
      badge.textContent = `₱${perPerson} / member (${count} of ${allChks.length} selected)`;
    }
  }

  allChks.forEach(chk => {
    const amtEl = document.getElementById(`subset-amt-${chk.value}`);
    if (amtEl) {
      if (chk.checked) {
        amtEl.textContent = `₱${perPerson}`;
        amtEl.style.opacity = '1';
      } else {
        amtEl.textContent = '₱0.00';
        amtEl.style.opacity = '0.4';
      }
    }
  });
}

function updateExactSplitTotal() {
  const badge = document.getElementById('expSplitSummaryBadge');
  const total = parseFloat(document.getElementById('expAmount')?.value) || 0;
  const inputs = Array.from(document.querySelectorAll('.exp-exact-input'));

  let sum = 0;
  inputs.forEach(inp => {
    sum += parseFloat(inp.value) || 0;
  });

  const diff = Math.round((total - sum) * 100) / 100;
  if (badge) {
    if (Math.abs(diff) < 0.01) {
      badge.style.color = '#059669';
      badge.textContent = `✓ Balanced (₱${total.toFixed(2)})`;
    } else if (diff > 0) {
      badge.style.color = '#b45309';
      badge.textContent = `Remaining: ₱${diff.toFixed(2)}`;
    } else {
      badge.style.color = '#dc2626';
      badge.textContent = `Over by: ₱${Math.abs(diff).toFixed(2)}`;
    }
  }
}

function updatePercentSplitTotal() {
  const badge = document.getElementById('expSplitSummaryBadge');
  const total = parseFloat(document.getElementById('expAmount')?.value) || 0;
  const inputs = Array.from(document.querySelectorAll('.exp-percent-input'));

  let sumPct = 0;
  inputs.forEach(inp => {
    const pct = parseFloat(inp.value) || 0;
    sumPct += pct;
    const amt = (total * (pct / 100)).toFixed(2);
    const valEl = document.getElementById(`pct-val-${inp.dataset.userId}`);
    if (valEl) valEl.textContent = `₱${amt}`;
  });

  sumPct = Math.round(sumPct * 10) / 10;
  if (badge) {
    if (Math.abs(sumPct - 100) < 0.1) {
      badge.style.color = '#059669';
      badge.textContent = '✓ 100% Allocated';
    } else {
      badge.style.color = '#dc2626';
      badge.textContent = `Total: ${sumPct}% (must equal 100%)`;
    }
  }
}

function updateSharesSplitTotal() {
  const badge = document.getElementById('expSplitSummaryBadge');
  const total = parseFloat(document.getElementById('expAmount')?.value) || 0;
  const inputs = Array.from(document.querySelectorAll('.exp-shares-input'));

  let sumShares = 0;
  inputs.forEach(inp => {
    sumShares += parseFloat(inp.value) || 0;
  });

  const shareVal = sumShares > 0 ? (total / sumShares) : 0;
  inputs.forEach(inp => {
    const s = parseFloat(inp.value) || 0;
    const amt = (s * shareVal).toFixed(2);
    const valEl = document.getElementById(`share-val-${inp.dataset.userId}`);
    if (valEl) valEl.textContent = `₱${amt}`;
  });

  if (badge) {
    if (sumShares <= 0) {
      badge.style.color = '#dc2626';
      badge.textContent = 'Assign at least 1 share';
    } else {
      badge.style.color = 'var(--muted-foreground)';
      badge.textContent = `₱${shareVal.toFixed(2)}/share (${sumShares} shares)`;
    }
  }
}

window.renderExpenseSplitBreakdown = renderExpenseSplitBreakdown;
window.updateSubsetSplitTotal = updateSubsetSplitTotal;
window.updateExactSplitTotal = updateExactSplitTotal;
window.updatePercentSplitTotal = updatePercentSplitTotal;
window.updateSharesSplitTotal = updateSharesSplitTotal;

async function handleCreateExpense(e) {
  e.preventDefault();
  const title = document.getElementById('expTitle').value.trim();
  const amount = Math.round((parseFloat(document.getElementById('expAmount').value) || 0) * 100) / 100;
  const category = document.getElementById('expCategory').value;
  const paidByUserId = document.getElementById('expPaidBy').value;
  const splitType = document.getElementById('expSplitType').value;
  if (!Number.isFinite(amount) || amount <= 0) {
    showToast('Please enter a valid expense amount greater than 0.', 'error');
    return;
  }

  let participantUserIds = [];
  let customSplits = [];

  if (splitType === 'SUBSET') {
    participantUserIds = Array.from(document.querySelectorAll('.exp-subset-chk:checked')).map(chk => Number(chk.value));
    if (participantUserIds.length === 0) {
      showToast('Please select at least one participating member.', 'error');
      return;
    }
  } else if (splitType === 'EXACT') {
    const inputs = Array.from(document.querySelectorAll('.exp-exact-input'));
    let sum = 0;
    customSplits = inputs.map(inp => {
      const val = Math.round((parseFloat(inp.value) || 0) * 100) / 100;
      sum += val;
      return { userId: Number(inp.dataset.userId), amount: val };
    });
    if (Math.abs(sum - amount) > 0.05) {
      showToast(`Exact splits total (₱${sum.toFixed(2)}) must equal total expense (₱${amount.toFixed(2)}).`, 'error');
      return;
    }
  } else if (splitType === 'PERCENT') {
    const inputs = Array.from(document.querySelectorAll('.exp-percent-input'));
    let sumPct = 0;
    let runningSum = 0;
    customSplits = inputs.map((inp, idx) => {
      const pct = parseFloat(inp.value) || 0;
      sumPct += pct;
      let calculatedAmt = Math.round((amount * (pct / 100)) * 100) / 100;
      runningSum += calculatedAmt;
      return { userId: Number(inp.dataset.userId), amount: calculatedAmt };
    });
    if (Math.abs(sumPct - 100) > 0.1) {
      showToast(`Percentages must sum to 100% (currently ${sumPct.toFixed(1)}%).`, 'error');
      return;
    }
    // Adjust last split for 1-cent rounding difference
    const diff = Math.round((amount - runningSum) * 100) / 100;
    if (Math.abs(diff) <= 0.05 && customSplits.length > 0) {
      customSplits[customSplits.length - 1].amount = Math.round((customSplits[customSplits.length - 1].amount + diff) * 100) / 100;
    }
  } else if (splitType === 'SHARES') {
    const inputs = Array.from(document.querySelectorAll('.exp-shares-input'));
    let sumShares = 0;
    inputs.forEach(inp => { sumShares += parseFloat(inp.value) || 0; });
    if (sumShares <= 0) {
      showToast('Total shares must be greater than zero.', 'error');
      return;
    }
    let runningSum = 0;
    customSplits = inputs.map(inp => {
      const s = parseFloat(inp.value) || 0;
      const calculatedAmt = Math.round(((amount * s) / sumShares) * 100) / 100;
      runningSum += calculatedAmt;
      return { userId: Number(inp.dataset.userId), amount: calculatedAmt };
    });
    // Adjust last split for 1-cent rounding difference
    const diff = Math.round((amount - runningSum) * 100) / 100;
    if (Math.abs(diff) <= 0.05 && customSplits.length > 0) {
      customSplits[customSplits.length - 1].amount = Math.round((customSplits[customSplits.length - 1].amount + diff) * 100) / 100;
    }
  }

  try {
    await apiFetch(`/api/groups/${currentGroupId}/expenses`, {
      method: 'POST',
      body: JSON.stringify({
        title,
        amount,
        category,
        paidByUserId,
        splitType,
        participantUserIds,
        customSplits,
        receiptAttachment: pendingReceiptAttachments.expense || null
      })
    });
    closeModal('createExpenseModal');
    document.getElementById('createExpenseForm').reset();
    clearReceiptAttachment('expense');
    showToast('Expense added to ledger!', 'success');
    loadExpenses();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteExpense(expenseId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (!(await gsConfirm('Are you sure you want to delete this expense?', { title: 'Delete expense?', confirmText: 'Delete', danger: true }))) return;
  try {
    await apiFetch(`/api/groups/${currentGroupId}/expenses/${expenseId}`, { method: 'DELETE' });
    showToast('Expense removed.', 'success');
    loadExpenses();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* =========================================================
   PARTIAL DEBT SETTLEMENT & SETTLE UP MODAL
   ========================================================= */

let activeSettlementTarget = {
  fromUserId: null,
  fromName: '',
  toUserId: null,
  toName: '',
  fullAmount: 0,
  selectedAmount: 0
};

function openTopSettleUpModal(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  const settlements = (window.currentExpenseSummary && Array.isArray(window.currentExpenseSummary.settlements))
    ? window.currentExpenseSummary.settlements
    : [];
  if (settlements.length === 0) {
    showToast('All balances are already settled!', 'info');
    return;
  }
  const myDebt = currentUser
    ? settlements.find(s => Number(s.fromUserId) === Number(currentUser.id))
      || settlements.find(s => Number(s.toUserId) === Number(currentUser.id))
    : null;
  const target = myDebt || settlements[0];
  openSettleUpModal(target.fromUserId, target.fromName, target.toUserId, target.toName, target.amount, event);
}
window.openTopSettleUpModal = openTopSettleUpModal;

function openSettleUpModal(fromUserId, fromName, toUserId, toName, fullAmount, event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  if (event && typeof event.stopPropagation === 'function') event.stopPropagation();

  if (Number(fromUserId) === Number(toUserId)) {
    showToast('Cannot record a settlement payment to yourself.', 'error');
    return;
  }
  const cleanFull = Math.round((Number(fullAmount) || 0) * 100) / 100;
  activeSettlementTarget = {
    fromUserId: Number(fromUserId),
    fromName: fromName || 'Member',
    toUserId: Number(toUserId),
    toName: toName || 'Member',
    fullAmount: cleanFull,
    selectedAmount: cleanFull
  };

  const payerToRecip = document.getElementById('settlePayerToRecipient');
  const debtDisplay = document.getElementById('settleTotalDebtDisplay');
  const amtInput = document.getElementById('settleAmountInput');
  const notesInput = document.getElementById('settleNotesInput');

  if (payerToRecip) payerToRecip.textContent = `${activeSettlementTarget.fromName} ➔ ${activeSettlementTarget.toName}`;
  if (debtDisplay) debtDisplay.textContent = `₱${activeSettlementTarget.fullAmount.toFixed(2)}`;
  if (amtInput) amtInput.value = activeSettlementTarget.fullAmount.toFixed(2);
  if (notesInput) notesInput.value = '';
  clearReceiptAttachment('settle');

  // Reset active chip to Full Balance
  document.querySelectorAll('.settle-fraction-chips .settle-chip').forEach(btn => {
    btn.classList.remove('active');
    if (btn.textContent.includes('Full')) btn.classList.add('active');
  });

  handleSettleAmountInput();
  openModal('settleUpModal');
}

function applySettleFraction(fraction, btn) {
  document.querySelectorAll('.settle-fraction-chips .settle-chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const targetAmt = Math.round(activeSettlementTarget.fullAmount * fraction * 100) / 100;
  const amtInput = document.getElementById('settleAmountInput');
  if (amtInput) {
    amtInput.value = targetAmt.toFixed(2);
    handleSettleAmountInput();
  }
}

function handleSettleAmountInput() {
  const amtInput = document.getElementById('settleAmountInput');
  const remainDisplay = document.getElementById('settleRemainingBalanceDisplay');
  const progressBar = document.getElementById('settleProgressBar');
  const submitBtn = document.getElementById('settleConfirmSubmitBtn');

  const val = Math.round((parseFloat(amtInput?.value) || 0) * 100) / 100;
  activeSettlementTarget.selectedAmount = val;

  const full = activeSettlementTarget.fullAmount;
  const remaining = Math.max(0, Math.round((full - val) * 100) / 100);
  const pct = full > 0 ? Math.min(100, Math.max(0, (val / full) * 100)) : 100;

  if (remainDisplay) {
    if (remaining === 0) {
      remainDisplay.innerHTML = '<span style="color:#059669; font-weight:700;">₱0.00 (Fully Settled ✓)</span>';
    } else {
      remainDisplay.textContent = `₱${remaining.toFixed(2)} (${Math.round(100 - pct)}% remaining)`;
    }
  }

  if (progressBar) {
    progressBar.style.width = `${pct}%`;
    progressBar.style.background = (remaining === 0) ? '#047857' : 'var(--primary)';
  }

  if (submitBtn) {
    submitBtn.textContent = `Confirm Payment (₱${val.toFixed(2)})`;
  }
}

async function handleConfirmSettlePayment(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();

  if (Number(activeSettlementTarget.fromUserId) === Number(activeSettlementTarget.toUserId)) {
    showToast('Cannot record a settlement payment to yourself.', 'error');
    return;
  }
  const amt = Math.round((Number(activeSettlementTarget.selectedAmount) || 0) * 100) / 100;
  if (!Number.isFinite(amt) || amt <= 0) {
    showToast('Please enter a valid positive payment amount.', 'error');
    return;
  }

  if (amt > activeSettlementTarget.fullAmount + 0.05) {
    showToast(`Payment amount cannot exceed total outstanding debt of ₱${activeSettlementTarget.fullAmount.toFixed(2)}.`, 'error');
    return;
  }

  const notes = document.getElementById('settleNotesInput')?.value.trim() || '';
  const receiptAttachment = pendingReceiptAttachments.settle || null;
  closeModal('settleUpModal');

  await recordDirectSettlement(
    activeSettlementTarget.fromUserId,
    activeSettlementTarget.fromName,
    activeSettlementTarget.toUserId,
    activeSettlementTarget.toName,
    amt,
    null,
    notes,
    receiptAttachment
  );
}

const pendingReceiptAttachments = { expense: null, settle: null };

async function handleReceiptFileChange(inputEl, targetKey) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) {
    clearReceiptAttachment(targetKey);
    return;
  }
  if (!file.type.startsWith('image/')) {
    showToast('Please select an image file (PNG, JPG, WebP) for the receipt.', 'error');
    inputEl.value = '';
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    showToast('Receipt image must be smaller than 8 MB.', 'error');
    inputEl.value = '';
    return;
  }

  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1200;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    pendingReceiptAttachments[targetKey] = {
      fileName: file.name,
      fileType: 'image/jpeg',
      dataUrl
    };

    const chipId = targetKey === 'settle' ? 'settleReceiptChip' : 'expReceiptChip';
    const chipEl = document.getElementById(chipId);
    if (chipEl) {
      chipEl.style.display = 'inline-flex';
      chipEl.innerHTML = `<span>📎 ${escapeHtml(file.name)}</span><button type="button" onclick="clearReceiptAttachment('${targetKey}')" aria-label="Remove receipt">&times;</button>`;
    }
  } catch (_) {
    showToast('Could not read the selected image.', 'error');
  }
}

function clearReceiptAttachment(targetKey) {
  pendingReceiptAttachments[targetKey] = null;
  const inputId = targetKey === 'settle' ? 'settleReceiptInput' : 'expReceiptInput';
  const chipId = targetKey === 'settle' ? 'settleReceiptChip' : 'expReceiptChip';
  const inputEl = document.getElementById(inputId);
  const chipEl = document.getElementById(chipId);
  if (inputEl) inputEl.value = '';
  if (chipEl) {
    chipEl.style.display = 'none';
    chipEl.innerHTML = '';
  }
}

function openReceiptPreview(expenseId, event) {
  if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
  const exp = (window.currentExpenses || []).find(item => Number(item.id) === Number(expenseId));
  if (!exp || !exp.receipt_attachment) return;
  let parsed = null;
  try {
    parsed = typeof exp.receipt_attachment === 'string'
      ? JSON.parse(exp.receipt_attachment)
      : exp.receipt_attachment;
  } catch (_) {}
  if (!parsed || !parsed.dataUrl) return;

  const titleEl = document.getElementById('receiptPreviewTitle');
  const metaEl = document.getElementById('receiptPreviewMeta');
  const imgEl = document.getElementById('receiptPreviewImg');
  if (titleEl) titleEl.textContent = exp.title || 'Receipt / E-Invoice';
  if (metaEl) metaEl.textContent = `${parsed.fileName || 'Attachment'} · ₱${Number(exp.amount || 0).toFixed(2)}`;
  if (imgEl) imgEl.src = parsed.dataUrl;
  openModal('receiptPreviewModal');
}

window.handleReceiptFileChange = handleReceiptFileChange;
window.clearReceiptAttachment = clearReceiptAttachment;
window.openReceiptPreview = openReceiptPreview;
window.openSettleUpModal = openSettleUpModal;
window.applySettleFraction = applySettleFraction;
window.handleSettleAmountInput = handleSettleAmountInput;
window.handleConfirmSettlePayment = handleConfirmSettlePayment;

async function recordDirectSettlement(fromUserId, fromName, toUserId, toName, amount, event, notes = '', receiptAttachment = null) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  if (Number(fromUserId) === Number(toUserId)) {
    showToast('Cannot record a settlement payment to yourself.', 'error');
    return;
  }
  const cleanAmount = Math.round((Number(amount) || 0) * 100) / 100;
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    showToast('Settlement amount must be greater than zero.', 'error');
    return;
  }
  const btn = event ? event.currentTarget : null;
  const originalText = btn ? btn.innerHTML : '';

  const confirmMsg = `Record settlement payment of ₱${cleanAmount.toFixed(2)} from ${fromName} to ${toName}?`;
  if (!(await gsConfirm(confirmMsg, { title: 'Record settlement?', confirmText: 'Record' }))) return;

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = 'Settling...';
  }

  try {
    await apiFetch(`/api/groups/${currentGroupId}/expenses/settle`, {
      method: 'POST',
      body: JSON.stringify({
        fromUserId,
        toUserId,
        amount: cleanAmount,
        notes: notes || undefined,
        receiptAttachment: receiptAttachment || undefined
      })
    });

    if (btn) {
      btn.innerHTML = 'Settled ✓';
      btn.style.background = '#047857';
      btn.style.color = '#ffffff';
    }

    showToast(`Settlement of ₱${cleanAmount.toFixed(2)} recorded!`, 'success');
    setTimeout(() => {
      loadExpenses();
    }, 600);
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
    showToast(err.message || 'Failed to record settlement', 'error');
  }
}


// ================= TAB 5: DISCUSSIONS ================= //
let pendingTopicAttachments = [];
let pendingCommentAttachments = [];

function isImageAttachment(att) {
  const type = (att.file_type || '').toLowerCase();
  const name = (att.file_name || '').toLowerCase();
  return type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(name);
}

function getDocumentBadgeIcon(name) {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'DOCX';
  if (lower.endsWith('.txt')) return 'TXT';
  return 'FILE';
}

function getDocumentBadgeType(name) {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.pdf')) return 'doc-pdf';
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'doc-word';
  if (lower.endsWith('.txt')) return 'doc-txt';
  return 'doc-generic';
}

// ================= ATTACHMENT LIGHTBOX CONTROLLER ================= //
let currentLightboxImages = [];
let currentLightboxIndex = 0;

function openAttachmentLightbox(url, fileName, index = 0, threadImages = []) {
  if (Array.isArray(threadImages) && threadImages.length > 0) {
    currentLightboxImages = threadImages;
    currentLightboxIndex = (index >= 0 && index < threadImages.length) ? index : 0;
  } else {
    currentLightboxImages = [{ file_url: url, file_name: fileName || 'image' }];
    currentLightboxIndex = 0;
  }

  updateLightboxView();

  const modal = document.getElementById('attachmentLightboxModal');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('active');
  }

  document.removeEventListener('keydown', handleLightboxKeydown);
  document.addEventListener('keydown', handleLightboxKeydown);
}

function updateLightboxView() {
  const current = currentLightboxImages[currentLightboxIndex];
  if (!current) return;

  const imgEl = document.getElementById('lightboxImg');
  const nameEl = document.getElementById('lightboxFileName');
  const counterEl = document.getElementById('lightboxCounter');
  const downloadBtn = document.getElementById('lightboxDownloadBtn');
  const prevBtn = document.getElementById('lightboxPrevBtn');
  const nextBtn = document.getElementById('lightboxNextBtn');

  if (imgEl) {
    imgEl.src = current.file_url;
    imgEl.alt = current.file_name || 'Attachment preview';
  }
  if (nameEl) nameEl.textContent = current.file_name || 'attachment';
  if (downloadBtn) {
    downloadBtn.href = current.file_url;
    downloadBtn.setAttribute('download', current.file_name || 'attachment');
  }

  const total = currentLightboxImages.length;
  if (counterEl) {
    counterEl.textContent = total > 1 ? `${currentLightboxIndex + 1} of ${total}` : '1 image';
  }

  if (prevBtn) prevBtn.style.display = total > 1 ? 'flex' : 'none';
  if (nextBtn) nextBtn.style.display = total > 1 ? 'flex' : 'none';
}

function prevLightboxImage(e) {
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  if (currentLightboxImages.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex - 1 + currentLightboxImages.length) % currentLightboxImages.length;
  updateLightboxView();
}

function nextLightboxImage(e) {
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  if (currentLightboxImages.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex + 1) % currentLightboxImages.length;
  updateLightboxView();
}

function closeAttachmentLightbox() {
  const modal = document.getElementById('attachmentLightboxModal');
  if (modal) {
    modal.style.display = 'none';
    modal.classList.remove('active');
  }
  document.removeEventListener('keydown', handleLightboxKeydown);
}

function handleLightboxBackdropClick(e) {
  if (e.target && (e.target.id === 'attachmentLightboxModal' || e.target.id === 'lightboxStage')) {
    closeAttachmentLightbox();
  }
}

function handleLightboxKeydown(e) {
  const modal = document.getElementById('attachmentLightboxModal');
  if (!modal || modal.style.display === 'none') return;

  if (e.key === 'Escape') {
    e.preventDefault();
    closeAttachmentLightbox();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    prevLightboxImage();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    nextLightboxImage();
  }
}

function renderAttachmentsHtml(attachments, allThreadImages = []) {
  let list = attachments;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch (e) { list = []; }
  }
  if (!Array.isArray(list) || list.length === 0) return '';

  const threadList = Array.isArray(allThreadImages) && allThreadImages.length > 0 
    ? allThreadImages 
    : (window.__activeThreadImages || []);

  const images = list.filter(isImageAttachment);
  const docs = list.filter(att => !isImageAttachment(att));

  let html = '<div class="discussion-attachments-block" style="margin-top:8px; display:flex; flex-direction:column; gap:8px;">';

  if (images.length > 0) {
    html += '<div class="discussion-images-grid" style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">';
    images.forEach(img => {
      const fileName = escapeHtml(img.file_name || 'image');
      const fileUrl = escapeHtml(img.file_url || '');
      
      const globalIdx = threadList.findIndex(x => x.file_url === img.file_url);
      const clickIdx = globalIdx >= 0 ? globalIdx : 0;

      html += `
        <button type="button" class="attachment-image-thumb" onclick="openAttachmentLightbox(this.dataset.url, this.dataset.name, ${clickIdx}, window.__activeThreadImages)" data-url="${fileUrl}" data-name="${fileName}" title="Click to enlarge ${fileName}" aria-label="View ${fileName} in Lightbox">
          <img src="${fileUrl}" alt="${fileName}" class="attachment-thumb-preview" />
          <span class="attachment-thumb-name">${fileName}</span>
          <span class="attachment-thumb-action" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
          </span>
        </button>
      `;
    });
    html += '</div>';
  }

  if (docs.length > 0) {
    html += '<div class="discussion-docs-list" style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">';
    docs.forEach(doc => {
      const fileName = escapeHtml(doc.file_name || 'document');
      const fileUrl = escapeHtml(doc.file_url || '');
      const badgeIcon = getDocumentBadgeIcon(doc.file_name);
      const badgeType = getDocumentBadgeType(doc.file_name);
      html += `
        <a href="${fileUrl}" target="_blank" download="${fileName}" class="attachment-doc-badge" title="Download ${fileName}" aria-label="Download ${fileName}">
          <span class="attachment-badge-pill ${badgeType}">${badgeIcon}</span>
          <span class="attachment-doc-name">${fileName}</span>
          <span class="attachment-doc-action">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </span>
        </a>
      `;
    });
    html += '</div>';
  }

  html += '</div>';
  return html;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
      file_name: file.name,
      file_url: reader.result,
      file_type: file.type || ''
    });
    reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function handleTopicFileSelection(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  for (const f of files) {
    if (f.size > 5 * 1024 * 1024) {
      showToast(`"${f.name}" is too large (max 5MB).`, 'warning');
      continue;
    }
    try {
      const att = await readFileAsDataUrl(f);
      pendingTopicAttachments.push(att);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
  renderTopicAttachmentsPreview();
  event.target.value = '';
}

function renderTopicAttachmentsPreview() {
  const container = document.getElementById('topicAttachmentsPreview');
  const countEl = document.getElementById('topicFilesCount');
  if (countEl) {
    countEl.textContent = pendingTopicAttachments.length 
      ? `${pendingTopicAttachments.length} file(s) attached` 
      : 'No files attached';
  }
  if (!container) return;
  container.innerHTML = pendingTopicAttachments.map((att, idx) => `
    <div style="display:inline-flex; align-items:center; gap:6px; padding:3px 8px; background:var(--muted); color:var(--foreground); border:1px solid var(--border); border-radius:12px; font-size:11px;">
      <span style="max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">📎 ${escapeHtml(att.file_name)}</span>
      <button type="button" onclick="removePendingTopicAttachment(${idx})" style="background:none; border:none; cursor:pointer; color:#ef4444; font-size:11px; padding:0 2px;">✕</button>
    </div>
  `).join('');
}

function removePendingTopicAttachment(idx) {
  pendingTopicAttachments.splice(idx, 1);
  renderTopicAttachmentsPreview();
}

async function handleCommentFileSelection(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  for (const f of files) {
    if (f.size > 5 * 1024 * 1024) {
      showToast(`"${f.name}" is too large (max 5MB).`, 'warning');
      continue;
    }
    try {
      const att = await readFileAsDataUrl(f);
      pendingCommentAttachments.push(att);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
  renderCommentAttachmentsPreview();
  event.target.value = '';
}

function renderCommentAttachmentsPreview() {
  const container = document.getElementById('commentAttachmentsPreview');
  if (!container) return;
  container.innerHTML = pendingCommentAttachments.map((att, idx) => `
    <div style="display:inline-flex; align-items:center; gap:6px; padding:3px 8px; background:var(--muted); color:var(--foreground); border:1px solid var(--border); border-radius:12px; font-size:11px;">
      <span style="max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">📎 ${escapeHtml(att.file_name)}</span>
      <button type="button" onclick="removePendingCommentAttachment(${idx})" style="background:none; border:none; cursor:pointer; color:#ef4444; font-size:11px; padding:0 2px;">✕</button>
    </div>
  `).join('');
}

function removePendingCommentAttachment(idx) {
  pendingCommentAttachments.splice(idx, 1);
  renderCommentAttachmentsPreview();
}

async function loadDiscussions() {
  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/discussions`);
    const topics = res.data || [];
    const container = document.getElementById('topicsList');

    if (topics.length === 0) {
      container.innerHTML = '<p style="color:var(--gray); padding:20px;">No topics started yet. Create one!</p>';
      return;
    }

    container.innerHTML = topics.map(t => `
      <div class="file-item" onclick="selectTopic(${t.id}, '${escapeHtml(t.title)}')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h4 style="margin-bottom:4px;">${escapeHtml(t.title)}</h4>
          <span style="font-size:11px; font-weight:600; color:var(--text-muted, #64748b); background:var(--muted, #f1f5f9); padding:2px 8px; border-radius:12px;">${t.comment_count || 0} replies</span>
        </div>
        <div style="font-size:12px; color:var(--gray);">Started by ${escapeHtml(t.author_name)} • ${formatDate(t.created_at)}</div>
      </div>
    `).join('');

    // If no topic selected, select the first one automatically
    if (!activeTopicId && topics.length > 0) {
      selectTopic(topics[0].id, topics[0].title);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function selectTopic(topicId, title) {
  activeTopicId = topicId;
  window.activeTopicId = topicId;
  const titleEl = document.getElementById('activeTopicTitle');
  if (titleEl) titleEl.textContent = title;
  const formEl = document.getElementById('postCommentForm');
  if (formEl) formEl.style.display = 'block';
  if (typeof window.setupMentionInput === 'function') {
    window.setupMentionInput();
  }

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/discussions/${topicId}`);
    const topic = res.data.topic || res.data || {};
    const comments = res.data.comments || [];
    const container = document.getElementById('commentsContainer');

    // Collect all image attachments in this entire thread for seamless lightbox cycling
    const topicAtts = Array.isArray(topic.attachments) ? topic.attachments : [];
    const threadImages = [];
    topicAtts.filter(isImageAttachment).forEach(img => {
      threadImages.push({
        file_url: img.file_url,
        file_name: img.file_name || 'image'
      });
    });
    comments.forEach(c => {
      const cAtts = Array.isArray(c.attachments) ? c.attachments : [];
      cAtts.filter(isImageAttachment).forEach(img => {
        threadImages.push({
          file_url: img.file_url,
          file_name: img.file_name || 'image'
        });
      });
    });
    window.__activeThreadImages = threadImages;

    const metaEl = document.getElementById('activeTopicMeta');
    if (metaEl) {
      metaEl.textContent = `Started by ${topic.author_name || 'Member'} • ${formatDate(topic.created_at)} • Category: ${topic.category || 'General'}`;
    }
    const topicAttEl = document.getElementById('activeTopicAttachments');
    if (topicAttEl) {
      topicAttEl.innerHTML = renderAttachmentsHtml(topic.attachments, threadImages);
    }

    // Render pinned comments tray in active thread
    const pinnedComments = comments.filter(c => c.is_pinned);
    renderTopicPinnedTray(pinnedComments);

    if (comments.length === 0) {
      container.innerHTML = '<p style="color:var(--gray); text-align:center; padding:20px;">No replies yet. Be the first to reply!</p>';
      return;
    }

    const isLeader = currentGroupDetails && (currentGroupDetails.role === 'leader' || currentGroupDetails.role === 'co_leader');
    const isThreadCreator = currentUser && (Number(topic.author_user_id) === Number(currentUser.id) || Number(topic.created_by) === Number(currentUser.id));
    const canPin = Boolean(isLeader || isThreadCreator);
    window.__canPinCurrentThread = canPin;

    const renderOne = (c, level, replyToName) => {
      const isAuthor = currentUser && Number(c.user_id) === Number(currentUser.id);
      const handleTag = replyToName ? `<span class="reply-handle" style="display:inline-block; font-size:11px; font-weight:700; color:var(--primary, #2563eb); background:rgba(37,99,235,0.1); border-radius:10px; padding:1px 8px; margin-right:6px;">@${escapeHtml(replyToName)}</span>` : '';
      const canDelete = isLeader || isAuthor;
      const isPinned = Boolean(c.is_pinned);

      const pinSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="${isPinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;

      return `
        <div class="chat-message ${isPinned ? 'is-pinned-comment' : ''}" id="comment-item-${c.id}" style="position:relative; display:flex; gap:12px; padding:12px; border-radius:10px; margin-bottom:10px; background:var(--muted, #f8fafc); border:1px solid var(--border); transition:background 0.2s ease;">
          <div class="chat-avatar" style="width:36px; height:36px; border-radius:50%; background:var(--primary, #4f46e5); color:#fff; display:flex; align-items:center; justify-content:center; font-weight:600; font-size:13px; flex-shrink:0; cursor:${isAuthor ? 'default' : 'pointer'};" ${!isAuthor ? `onclick="openDirectMessageDrawer(${c.user_id}, '${escapeHtml(c.user_name).replace(/'/g, "\\'")}', '${escapeHtml(c.user_initials || 'GS')}')"` : ''} title="${isAuthor ? '' : `Direct message ${escapeHtml(c.user_name)}`}">
            ${escapeHtml(c.user_initials || 'GS')}
          </div>
          <div class="chat-content" style="flex:1; min-width:0;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                <h4 style="margin:0; font-size:13px; font-weight:600; color:var(--text); cursor:${isAuthor ? 'default' : 'pointer'};" ${!isAuthor ? `onclick="openDirectMessageDrawer(${c.user_id}, '${escapeHtml(c.user_name).replace(/'/g, "\\'")}', '${escapeHtml(c.user_initials || 'GS')}')"` : ''}>${escapeHtml(c.user_name)}</h4>
                ${isPinned ? `<span style="display:inline-flex; align-items:center; gap:3px; font-size:11px; color:var(--muted-foreground); font-weight:600; background:var(--card); border:1px solid var(--border); padding:1px 7px; border-radius:999px;">Pinned</span>` : ''}
              </div>
              <div style="display:flex; align-items:center; gap:4px;">
                ${canPin ? `
                  <button type="button" class="comment-pin-btn" onclick="togglePinDiscussionComment(${c.id}, event)" title="${isPinned ? 'Unpin comment' : 'Pin comment'}" style="background:none; border:none; color:${isPinned ? 'var(--primary, #2e5bff)' : 'var(--gray)'}; cursor:pointer; padding:4px 6px; border-radius:4px; opacity:${isPinned ? '0.95' : '0.6'}; transition:all 0.15s ease; display:inline-flex; align-items:center; justify-content:center;">
                    ${pinSvg}
                  </button>
                ` : (isPinned ? `
                  <span class="comment-pin-badge" title="Pinned in Thread" style="opacity:0.75; padding:2px 4px; display:inline-flex; align-items:center; color:var(--muted-foreground);">
                    ${pinSvg}
                  </span>
                ` : '')}
                ${canDelete ? `
                  <button type="button" class="comment-delete-discrete" onclick="confirmDeleteComment(${c.id}, event)" title="Delete comment" style="background:none; border:none; color:var(--gray); font-size:13px; cursor:pointer; padding:2px 6px; border-radius:4px; opacity:0.7; transition:all 0.15s ease; display:inline-flex; align-items:center; justify-content:center;" onmouseover="this.style.opacity='1'; this.style.color='#ef4444';" onmouseout="this.style.opacity='0.7'; this.style.color='var(--gray)';">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                  </button>
                ` : ''}
              </div>
            </div>
            ${c.content ? `<p style="margin:0 0 4px 0; font-size:13px; color:var(--text); line-height:1.5; word-break:break-word;">${handleTag}${typeof window.highlightMentions === 'function' ? window.highlightMentions(c.content) : escapeHtml(c.content)}</p>` : ''}
            ${renderAttachmentsHtml(c.attachments, threadImages)}
            <div style="display:flex; align-items:center; gap:10px; margin-top:4px;">
              <span style="font-size:11px; color:var(--gray);">${formatDate(c.created_at)}</span>
              <button type="button" class="comment-reply-btn" onclick="toggleInlineReply(${c.id}, event)" title="Reply to ${escapeHtml(c.user_name)}" style="background:none; border:none; color:var(--primary, #2563eb); font-size:12px; font-weight:600; cursor:pointer; padding:2px 4px; border-radius:4px;">Reply</button>
            </div>
            <div class="inline-reply-slot" id="inline-reply-slot-${c.id}" style="display:none; margin-top:8px;"></div>
          </div>
        </div>
      `;
    };

    // ---- Threaded tree: replies nest under their parent; indentation capped at 3 levels ----
    const byParent = new Map();
    const knownIds = new Set(comments.map(c => Number(c.id)));
    comments.forEach(c => {
      const pid = c.parent_comment_id && knownIds.has(Number(c.parent_comment_id)) ? Number(c.parent_comment_id) : 0;
      if (!byParent.has(pid)) byParent.set(pid, []);
      byParent.get(pid).push(c);
    });
    const countDescendants = (id) => (byParent.get(Number(id)) || []).reduce((n, ch) => n + 1 + countDescendants(ch.id), 0);
    const MAX_INDENT_LEVEL = 3;

    const renderBranch = (c, level, replyToName) => {
      const kids = byParent.get(Number(c.id)) || [];
      let html = '<div class="comment-thread" data-comment-id="' + c.id + '">' + renderOne(c, level, replyToName);
      if (kids.length) {
        const total = countDescendants(c.id);
        const collapsible = kids.length > 1 || total > 1;
        if (collapsible) {
          html += '<button type="button" class="comment-collapse-btn" data-count="' + total + '" onclick="toggleCommentReplies(' + c.id + ', event)" style="background:none; border:none; color:var(--gray); font-size:11px; font-weight:600; cursor:pointer; margin:-4px 0 6px 16px; padding:2px 4px;">Hide ' + total + ' replies</button>';
        }
        if (level < MAX_INDENT_LEVEL) {
          html += '<div class="comment-children" id="comment-children-' + c.id + '" style="border-left:2px solid #cbd5e1; margin-left:16px; padding-left:12px;">' +
            kids.map(k => renderBranch(k, level + 1, null)).join('') + '</div>';
        } else {
          // Max depth reached: keep indentation flat and show an @AuthorName handle instead
          html += '<div class="comment-children" id="comment-children-' + c.id + '">' +
            kids.map(k => renderBranch(k, level, c.user_name || 'Member')).join('') + '</div>';
        }
      }
      return html + '</div>';
    };

    container.innerHTML = (byParent.get(0) || []).map(c => renderBranch(c, 1, null)).join('');

    container.scrollTop = container.scrollHeight;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

let isTopicPinnedTrayOpen = false;

function toggleTopicPinnedTray(forceState) {
  const tray = document.getElementById('topicPinnedTray');
  if (!tray) return;
  if (typeof forceState === 'boolean') {
    isTopicPinnedTrayOpen = forceState;
  } else {
    isTopicPinnedTrayOpen = !isTopicPinnedTrayOpen;
  }
  tray.style.display = isTopicPinnedTrayOpen ? 'block' : 'none';
}

function renderTopicPinnedTray(pinnedComments) {
  const listEl = document.getElementById('topicPinnedList');
  const countEl = document.getElementById('topicPinnedCount');
  const toggleBtn = document.getElementById('topicPinTrayToggleBtn');
  if (!listEl) return;

  const count = pinnedComments ? pinnedComments.length : 0;
  if (countEl) countEl.textContent = `${count} Pinned`;
  if (toggleBtn) toggleBtn.style.display = count > 0 ? 'inline-flex' : 'none';

  if (!pinnedComments || pinnedComments.length === 0) {
    listEl.innerHTML = '<p style="color:var(--gray); font-size:12px; margin:0; padding:8px 0; text-align:center;">No pinned comments in this thread.</p>';
    if (isTopicPinnedTrayOpen && count === 0) {
      toggleTopicPinnedTray(false);
    }
    return;
  }

  const canPin = window.__canPinCurrentThread !== false;

  listEl.innerHTML = pinnedComments.map(c => {
    const textSnippet = c.content ? escapeHtml(c.content).slice(0, 60) : (c.attachments && c.attachments.length ? '📎 Attachment' : 'Comment');
    return `
      <div class="pinned-tray-item" onclick="scrollToDiscussionComment(${c.id})">
        <span class="pinned-tray-item-text">
          <strong>${escapeHtml(c.user_name || 'Member')}:</strong> ${textSnippet}
        </span>
        ${canPin ? `
          <button type="button" class="pinned-tray-item-unpin" onclick="togglePinDiscussionComment(${c.id}, event)" title="Unpin comment" aria-label="Unpin comment">
            ✕
          </button>
        ` : ''}
      </div>
    `;
  }).join('');
}

function scrollToDiscussionComment(commentId) {
  const el = document.getElementById(`comment-item-${commentId}`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.style.outline = '2px solid var(--warning, #f59e0b)';
    setTimeout(() => { if (el) el.style.outline = ''; }, 2000);
  }
}

function toggleCommentReplies(commentId, e) {
  if (e && e.preventDefault) e.preventDefault();
  const box = document.getElementById('comment-children-' + commentId);
  const btn = e && e.currentTarget ? e.currentTarget : null;
  if (!box) return;
  const hidden = box.style.display === 'none';
  box.style.display = hidden ? '' : 'none';
  if (btn) btn.textContent = (hidden ? 'Hide ' : 'Show ') + (btn.getAttribute('data-count') || '') + ' replies';
}

function toggleInlineReply(commentId, e) {
  if (e && e.preventDefault) e.preventDefault();
  const slot = document.getElementById('inline-reply-slot-' + commentId);
  if (!slot) return;
  const opening = slot.style.display === 'none';
  document.querySelectorAll('.inline-reply-slot').forEach(el => { el.style.display = 'none'; el.innerHTML = ''; });
  if (!opening) return;
  slot.style.display = 'flex';
  slot.style.gap = '6px';
  slot.innerHTML =
    '<input type="text" class="inline-reply-input" id="inline-reply-input-' + commentId + '" placeholder="Write a reply... (@ to mention, # to tag)" maxlength="2000" ' +
    'style="flex:1; min-width:0; padding:6px 10px; font-size:12px; border:1px solid var(--border, #cbd5e1); border-radius:8px; background:var(--card, #fff); color:var(--text, #0f172a);">' +
    '<button type="button" class="btn-primary inline-reply-send" style="padding:6px 12px; font-size:12px; border-radius:8px;" onclick="submitInlineReply(' + commentId + ', event)">Reply</button>';
  const input = document.getElementById('inline-reply-input-' + commentId);
  if (input) {
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.defaultPrevented) { ev.preventDefault(); submitInlineReply(commentId, ev); }
    });
    input.focus();
  }
}

let isSubmittingInlineReply = false;
async function submitInlineReply(parentCommentId, e) {
  if (e && e.preventDefault) e.preventDefault();
  if (isSubmittingInlineReply || !activeTopicId || !currentGroupId) return;
  const input = document.getElementById('inline-reply-input-' + parentCommentId);
  const content = input ? input.value.trim() : '';
  if (!content) {
    if (input) input.focus();
    return;
  }
  isSubmittingInlineReply = true;
  const sendBtn = input ? input.parentElement.querySelector('.inline-reply-send') : null;
  if (sendBtn) sendBtn.disabled = true;
  try {
    await apiFetch('/api/groups/' + currentGroupId + '/discussions/' + activeTopicId + '/comments', {
      method: 'POST',
      body: JSON.stringify({ content, parentCommentId, attachments: [] })
    });
    if (typeof window.resetDiscussionMentions === 'function') window.resetDiscussionMentions();
    const titleEl = document.getElementById('activeTopicTitle');
    await selectTopic(activeTopicId, titleEl ? titleEl.textContent : '');
  } catch (err) {
    showToast(err.message || 'Failed to post reply', 'error');
  } finally {
    isSubmittingInlineReply = false;
    if (sendBtn) sendBtn.disabled = false;
  }
}
window.toggleInlineReply = toggleInlineReply;
window.toggleCommentReplies = toggleCommentReplies;
window.submitInlineReply = submitInlineReply;

async function togglePinDiscussionComment(commentId, e) {
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  if (!activeTopicId || !currentGroupId) return;

  if (window.__canPinCurrentThread === false) {
    if (typeof showToast === 'function') {
      showToast('Only the Group Leader or Thread Creator can pin or unpin comments in discussions.', 'error');
    }
    return;
  }

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/discussions/${activeTopicId}/comments/${commentId}/pin`, {
      method: 'PUT'
    });
    if (res && res.success) {
      if (typeof showToast === 'function') {
        showToast(res.message || 'Updated pin status.', 'info');
      }
      const titleEl = document.getElementById('activeTopicTitle');
      await selectTopic(activeTopicId, titleEl ? titleEl.textContent : 'Topic');
    }
  } catch (err) {
    console.error('[Discussion Pin] Error:', err);
    if (typeof showToast === 'function') {
      showToast(err.message || 'Failed to toggle pin.', 'error');
    }
  }
}

async function confirmDeleteComment(commentId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (!(await gsConfirm('Are you sure you want to delete this comment?', { title: 'Delete comment?', confirmText: 'Delete', danger: true }))) {
    return;
  }
  try {
    await apiFetch(`/api/discussions/comments/${commentId}`, {
      method: 'DELETE'
    });
    showToast('Comment deleted.', 'success');
    const el = document.getElementById(`comment-item-${commentId}`);
    if (el) {
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      el.style.opacity = '0';
      el.style.transform = 'scale(0.95)';
      setTimeout(() => {
        const titleEl = document.getElementById('activeTopicTitle');
        selectTopic(activeTopicId, titleEl ? titleEl.textContent : '');
      }, 250);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleCreateTopic(e) {
  if (e && e.preventDefault) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (typeof window.handleCreateTopic === 'function' && window.handleCreateTopic !== handleCreateTopic) {
    return window.handleCreateTopic(e);
  }
  const titleInput = document.getElementById('topicTitle');
  const title = titleInput ? titleInput.value.trim() : '';
  const categoryEl = document.getElementById('topicCategory');
  const category = categoryEl ? categoryEl.value : 'General';

  if (!title) {
    showToast('Topic title cannot be empty.', 'warning');
    if (titleInput) titleInput.focus();
    return;
  }

  const submitBtn = document.getElementById('submitTopicBtn');
  if (submitBtn) submitBtn.disabled = true;

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/discussions`, {
      method: 'POST',
      body: JSON.stringify({ 
        title, 
        category,
        attachments: pendingTopicAttachments
      })
    });
    pendingTopicAttachments = [];
    renderTopicAttachmentsPreview();
    closeModal('createTopicModal');
    const form = document.getElementById('createTopicForm');
    if (form) form.reset();
    showToast('Topic created successfully!', 'success');
    await loadDiscussions();
    selectTopic(res.data.id, res.data.title);
  } catch (err) {
    showToast(err.message || 'Failed to create topic', 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function handlePostComment(e) {
  if (e && e.preventDefault) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (typeof window.handlePostComment === 'function' && window.handlePostComment !== handlePostComment) {
    return window.handlePostComment(e);
  }
  if (!activeTopicId || window.__isSubmittingDiscussionComment) return;

  const input = document.getElementById('newCommentInput');
  const content = input ? input.value.trim() : '';
  if (!content && pendingCommentAttachments.length === 0) {
    showToast('Please enter a message or attach a file.', 'warning');
    if (input) input.focus();
    return;
  }

  window.__isSubmittingDiscussionComment = true;
  const postBtn = document.getElementById('postDiscussionBtn');
  if (postBtn) postBtn.disabled = true;

  try {
    await apiFetch(`/api/groups/${currentGroupId}/discussions/${activeTopicId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ 
        content,
        attachments: pendingCommentAttachments
      })
    });
    if (input) input.value = '';
    pendingCommentAttachments = [];
    renderCommentAttachmentsPreview();
    const titleEl = document.getElementById('activeTopicTitle');
    selectTopic(activeTopicId, titleEl ? titleEl.textContent : '');
  } catch (err) {
    showToast(err.message || 'Failed to post reply', 'error');
  } finally {
    window.__isSubmittingDiscussionComment = false;
    if (postBtn) postBtn.disabled = false;
  }
}

// ================= TAB 6: ISOLATED PERSONAL SPACE ================= //
let personalNotebookFolders = [];
let personalNotebookNotesCache = [];
let activePersonalFolderFilter = 'ALL';
let personalSearchDebounceTimer = null;

function renderSlimQuickCaptureToolbar(containerId, editorId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const fullEditorUrl = `notebook.html?personal=1${currentGroupId ? '&groupId=' + currentGroupId : ''}`;
  const execCmd = (cmd) => `(() => { const el = document.getElementById('${editorId}'); if (el) { el.focus(); document.execCommand('${cmd}', false, null); } })()`;
  container.innerHTML = `
    <div class="quick-capture-slim-toolbar" role="toolbar" aria-label="Quick Note Formatting">
      <button type="button" class="btn-slim-fmt" onclick="${execCmd('bold')}" title="Bold (Ctrl+B)"><strong>B</strong></button>
      <button type="button" class="btn-slim-fmt" onclick="${execCmd('italic')}" title="Italic (Ctrl+I)"><em>I</em></button>
      <button type="button" class="btn-slim-fmt" onclick="${execCmd('insertUnorderedList')}" title="Bullet List">• List</button>
      <a href="${fullEditorUrl}" target="_blank" rel="noopener noreferrer" class="btn-slim-fmt btn-slim-link" style="margin-left:auto;">Open Full Editor ↗</a>
    </div>
  `;
}

function ensurePersonalNotebookToolbars() {
  if (document.getElementById('personalNotebookToolbarContainer')) {
    renderSlimQuickCaptureToolbar('personalNotebookToolbarContainer', 'personalNotebookCanvas');
  }
  if (typeof renderNotebookRichTextToolbar === 'function') {
    const modalToolbar = document.getElementById('personalModalToolbarContainer');
    if (modalToolbar) {
      if (personalSubTab === 'NOTE') {
        renderNotebookRichTextToolbar('personalModalToolbarContainer', 'personalItemContent');
      } else {
        modalToolbar.innerHTML = '';
      }
    }
  }
}

function switchPersonalSubTab(type) {
  personalSubTab = type;
  document.querySelectorAll('.personal-tab-btn, .personal-tab').forEach(btn => {
    const isMatch = (type === 'NOTE' && (btn.textContent.includes('Note') || btn.textContent.includes('Notebook'))) ||
      (type === 'TASK' && btn.textContent.includes('To-Dos')) ||
      (type === 'EXPENSE' && btn.textContent.includes('Budget'));
    btn.classList.toggle('active', isMatch);
  });

  const wsEl = document.getElementById('personalNotebookWorkspace');
  if (wsEl) {
    wsEl.style.display = type === 'NOTE' ? 'block' : 'none';
  }

  const primaryBtn = document.getElementById('primaryActionBtn');
  if (primaryBtn && currentTab === 'personal') {
    primaryBtn.textContent = type === 'TASK' ? '+ Add To-Do' : (type === 'EXPENSE' ? '+ Log Expense' : '+ New Note');
  }

  const headingMap = {
    NOTE: 'Private Notebook Library',
    TASK: 'Personal To-Dos',
    EXPENSE: 'Personal Budget & Expenses'
  };
  const titleEl = document.getElementById('personalSubTabTitle');
  if (titleEl) titleEl.textContent = headingMap[type];

  if (type === 'NOTE') {
    ensurePersonalNotebookToolbars();
  } else {
    togglePersonalQuickCapture(false);
  }
  loadPersonalItems();
}

function openPersonalAddModal() {
  const headingMap = {
    NOTE: 'Create Private Notebook Page (Auto-Titled)',
    TASK: 'Add Personal To-Do',
    EXPENSE: 'Log Personal Expense'
  };
  const headingEl = document.getElementById('personalModalHeading');
  if (headingEl) headingEl.textContent = headingMap[personalSubTab];

  const titleGroup = document.getElementById('personalTitleGroup');
  const titleLabel = document.getElementById('personalItemTitleLabel');
  const titleInput = document.getElementById('personalItemTitle');
  const folderGroup = document.getElementById('personalFolderGroup');
  const amountGroup = document.getElementById('personalAmountGroup');
  const contentGroup = document.getElementById('personalContentGroup');
  // Only full notebook pages get the rich-text canvas; To-Dos and Expenses stay simple.
  if (contentGroup) contentGroup.style.display = personalSubTab === 'NOTE' ? 'block' : 'none';
  const form = document.getElementById('personalItemForm');
  if (form) form.reset();

  if (personalSubTab === 'NOTE') {
    if (titleGroup) titleGroup.style.display = 'block';
    if (titleLabel) titleLabel.textContent = 'Page Title (Optional — leave blank to auto-title)';
    if (titleInput) {
      titleInput.required = false;
      titleInput.placeholder = 'Enter custom title, or leave blank to auto-title from canvas...';
      titleInput.value = '';
    }
    if (folderGroup) folderGroup.style.display = 'block';
    if (amountGroup) amountGroup.style.display = 'none';
    populatePersonalFolderSelects();
    ensurePersonalNotebookToolbars();
  } else {
    if (titleGroup) titleGroup.style.display = 'block';
    if (titleLabel) titleLabel.textContent = 'Title *';
    if (titleInput) {
      titleInput.required = true;
      titleInput.placeholder = personalSubTab === 'EXPENSE' ? 'Item name (e.g. Textbook)' : 'Task title';
    }
    if (folderGroup) folderGroup.style.display = 'none';
    if (amountGroup) amountGroup.style.display = personalSubTab === 'EXPENSE' ? 'block' : 'none';
    const categoryGroup = document.getElementById('personalCategoryGroup');
    if (categoryGroup) categoryGroup.style.display = personalSubTab === 'EXPENSE' ? 'block' : 'none';
    const toolbarBox = document.getElementById('personalModalToolbarContainer');
    if (toolbarBox) toolbarBox.innerHTML = '';
  }

  openModal('personalItemModal');
  if (personalSubTab !== 'NOTE' && titleInput) setTimeout(() => titleInput.focus(), 60);
}

async function loadPersonalFolders() {
  try {
    const res = await apiFetch('/api/personal/folders');
    personalNotebookFolders = (res && Array.isArray(res.data)) ? res.data : [];
  } catch (e) {
    personalNotebookFolders = [];
  }
  renderPersonalFoldersBar();
  populatePersonalFolderSelects();
}

function renderPersonalFoldersBar() {
  const bar = document.getElementById('personalNotebookFoldersBar');
  if (!bar) return;

  let html = `
    <button type="button" onclick="filterPersonalNotesByFolder('ALL')"
      style="padding:5px 12px; border-radius:20px; font-size:12px; font-weight:600; cursor:pointer; border:1px solid ${activePersonalFolderFilter === 'ALL' ? '#38bdf8' : 'var(--border)'}; background:${activePersonalFolderFilter === 'ALL' ? 'rgba(56,189,248,0.15)' : 'var(--card)'}; color:${activePersonalFolderFilter === 'ALL' ? '#0284c7' : 'var(--text)'};">
      All Folders
    </button>
    <button type="button" onclick="filterPersonalNotesByFolder('ROOT')"
      style="padding:5px 12px; border-radius:20px; font-size:12px; font-weight:600; cursor:pointer; border:1px solid ${activePersonalFolderFilter === 'ROOT' ? '#38bdf8' : 'var(--border)'}; background:${activePersonalFolderFilter === 'ROOT' ? 'rgba(56,189,248,0.15)' : 'var(--card)'}; color:${activePersonalFolderFilter === 'ROOT' ? '#0284c7' : 'var(--text)'};">
      Uncategorized
    </button>
  `;

  personalNotebookFolders.forEach(f => {
    const isActive = String(activePersonalFolderFilter) === String(f.id);
    html += `
      <div style="display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:20px; font-size:12px; font-weight:600; border:1px solid ${isActive ? '#38bdf8' : 'var(--border)'}; background:${isActive ? 'rgba(56,189,248,0.15)' : 'var(--card)'}; color:${isActive ? '#0284c7' : 'var(--text)'};">
        <span style="cursor:pointer;" onclick="filterPersonalNotesByFolder(${f.id})">${escapeHtml(f.name)}</span>
        <span style="cursor:pointer; color:#ef4444; font-size:11px; margin-left:4px;" title="Delete Private Folder" onclick="deletePersonalFolder(${f.id}, event)">✕</span>
      </div>
    `;
  });

  bar.innerHTML = html;
}

function populatePersonalFolderSelects() {
  const optionsHtml = '<option value="">Uncategorized (Root)</option>' +
    personalNotebookFolders.map(f => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('');

  const modalSelect = document.getElementById('personalItemFolderSelect');
  if (modalSelect) {
    modalSelect.innerHTML = optionsHtml;
    if (activePersonalFolderFilter !== 'ALL' && activePersonalFolderFilter !== 'ROOT') modalSelect.value = String(activePersonalFolderFilter);
  }

  const inlineSelect = document.getElementById('personalInlineFolderSelect');
  if (inlineSelect) {
    inlineSelect.innerHTML = optionsHtml;
    if (activePersonalFolderFilter !== 'ALL' && activePersonalFolderFilter !== 'ROOT') inlineSelect.value = String(activePersonalFolderFilter);
  }
}

function filterPersonalNotesByFolder(folderId) {
  activePersonalFolderFilter = folderId;
  renderPersonalFoldersBar();
  renderPersonalNotesGrid(personalNotebookNotesCache);
}

async function promptCreatePersonalFolder() {
  const name = window.gsPrompt ? await window.gsPrompt('Enter new private folder name:', '', { title: 'New Private Folder', placeholder: 'Folder name...' }) : window.prompt('Enter new private folder name:');
  if (!name || !name.trim()) return;
  try {
    await apiFetch('/api/personal/folders', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), is_private: true })
    });
    showToast('Private folder created!', 'success');
    await loadPersonalFolders();
  } catch (err) {
    showToast(err.message || 'Failed to create private folder.', 'error');
  }
}

async function deletePersonalFolder(folderId, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  const confirmed = await gsConfirm('Are you sure you want to delete this folder and all notes inside it? This action cannot be undone.', { title: 'Delete folder?', confirmText: 'Delete', danger: true });
  if (!confirmed) return;

  try {
    await apiFetch(`/api/personal/folders/${folderId}`, { method: 'DELETE' });
    if (String(activePersonalFolderFilter) === String(folderId)) {
      activePersonalFolderFilter = 'ALL';
    }
    showToast('Private folder and its notes deleted.', 'success');
    await loadPersonalItems();
  } catch (err) {
    showToast(err.message || 'Failed to delete private folder.', 'error');
  }
}

function debouncePersonalNotesSearch() {
  clearTimeout(personalSearchDebounceTimer);
  personalSearchDebounceTimer = setTimeout(() => {
    const q = document.getElementById('personalNoteSearchInput')?.value.trim() || '';
    loadPersonalItems(q);
  }, 300);
}

async function handlePersonalImportDocument(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    showToast(`Parsing "${file.name}"...`, 'info');
    const parsed = await parseUploadedDocument(file);
    const content = parsed.html || '<p>(Empty Document)</p>';
    const baseTitle = file.name.replace(/\.[^/.]+$/, '').trim() || 'Private Note';
    const autoTitle = (baseTitle !== 'Private Note' && baseTitle !== 'Imported Document' && baseTitle.length > 1) ? baseTitle : (extractDashboardAutoTitle(content) || baseTitle);
    const folderId = (activePersonalFolderFilter !== 'ALL' && activePersonalFolderFilter !== 'ROOT') ? Number(activePersonalFolderFilter) : null;

    const res = await apiFetch('/api/personal', {
      method: 'POST',
      body: JSON.stringify({
        type: 'NOTE',
        title: autoTitle,
        content: content,
        folder_id: folderId,
        tags: 'imported,private',
        is_private: true
      })
    });
    showToast(`Imported private note "${autoTitle}"!`, 'success');
    event.target.value = '';
    await loadPersonalItems();
    if (res && res.data && res.data.id) {
      window.location.href = `/notebook.html?personal=1${currentGroupId ? '&groupId=' + currentGroupId : ''}&noteId=${res.data.id}`;
    }
  } catch (err) {
    console.error('[PersonalImport] Error:', err);
    showToast(err.message || 'Failed to import private document.', 'error');
  } finally {
    event.target.value = '';
  }
}

function togglePersonalQuickCapture(forceState) {
  if (forceState === false) {
    const drawer = document.getElementById('personalQuickCaptureDrawer');
    if (drawer) drawer.style.display = 'none';
    return;
  }
  openCreateNoteModal('personal');
}

async function saveInlinePersonalNotebookPage(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  const canvasEl = document.getElementById('personalNotebookCanvas');
  if (!canvasEl) return;
  const titleInput = document.getElementById('personalNotebookTitleInput');
  const manualTitle = titleInput ? titleInput.value.trim() : '';
  const htmlContent = (canvasEl.innerHTML || '').trim();
  const textContent = (canvasEl.innerText || canvasEl.textContent || '').trim();

  const resolvedTitle = manualTitle || extractDashboardAutoTitle(textContent || htmlContent);
  const folderEl = document.getElementById('personalInlineFolderSelect');
  const folderId = (folderEl && folderEl.value) ? Number(folderEl.value) : null;

  try {
    const res = await apiFetch('/api/personal', {
      method: 'POST',
      body: JSON.stringify({
        type: 'NOTE',
        title: resolvedTitle,
        content: htmlContent,
        folder_id: folderId,
        is_private: true
      })
    });
    if (titleInput) titleInput.value = '';
    canvasEl.innerHTML = '';
    togglePersonalQuickCapture(false);
    showToast(`Private note "${resolvedTitle}" saved to library!`, 'success');
    await loadPersonalItems();
  } catch (err) {
    showToast(err.message || 'Failed to save private page.', 'error');
  }
}

async function movePersonalNoteToFolder(noteId, folderIdValue) {
  const folderId = folderIdValue ? Number(folderIdValue) : null;
  try {
    await apiFetch(`/api/personal/${noteId}`, {
      method: 'PATCH',
      body: JSON.stringify({ folder_id: folderId, is_private: true })
    });
    showToast('Moved private page to folder.', 'success');
    await loadPersonalItems();
  } catch (err) {
    showToast(err.message || 'Failed to move private page.', 'error');
  }
}

function renderPersonalNotesGrid(items) {
  const container = document.getElementById('personalItemsContainer');
  if (!container) return;

  const showAllFolders = activePersonalFolderFilter === 'ALL';
  const filtered = showAllFolders
    ? items
    : (activePersonalFolderFilter === 'ROOT'
        ? items.filter(n => !n.folder_id)
        : items.filter(n => String(n.folder_id || '') === String(activePersonalFolderFilter)));

  if ((!filtered || filtered.length === 0) && !(showAllFolders && personalNotebookFolders.length > 0)) {
    container.innerHTML = '<p style="color:var(--muted-foreground); padding:36px; text-align:center;">Your private library has no notes in this folder. Click <strong>+ New Note</strong> to start drafting!</p>';
    return;
  }

  const renderPersonalCard = n => {
    const displayTitle = n.title || extractDashboardAutoTitle(n.content || '');
    const fullEditorUrl = `/notebook.html?personal=1${currentGroupId ? '&groupId=' + currentGroupId : ''}&noteId=${n.id}`;
    const folderObj = personalNotebookFolders.find(f => Number(f.id) === Number(n.folder_id));
    const folderName = folderObj ? folderObj.name : 'Uncategorized';

    return `
      <div class="note-card ${n.is_pinned ? 'pinned' : ''}" style="cursor:pointer;" onclick="window.location.href='${fullEditorUrl}'" title="Click to open in Isolated Personal Full Editor">
        <div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px;">
            <span class="note-card-folder-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
              ${escapeHtml(folderName)}
            </span>
          </div>
          <h4 style="margin:0 0 8px 0; font-size:1.05rem; font-weight:700; color:var(--foreground);">
            ${escapeHtml(displayTitle)}
          </h4>
        </div>
        <div onclick="event.stopPropagation();" class="note-card-actions-bar">
          <span style="font-size:0.75rem; color:var(--muted-foreground);">Private Note</span>
          <div class="actions-dropdown-container">
            <button type="button" class="btn-card-more" aria-label="Private note actions" aria-haspopup="true" aria-expanded="false" onclick="toggleActionsDropdown('personalNoteCardMenu-${n.id}', event)" title="More actions">⋯</button>
            <div id="personalNoteCardMenu-${n.id}" class="actions-dropdown-menu menu-up">
              <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); window.location.href='${fullEditorUrl}';">
                <span>Open in Full Editor</span>
              </button>
              <div class="actions-dropdown-select-wrap" onclick="event.stopPropagation();">
                <label for="movePersonalNote-${n.id}">Folder</label>
                <select id="movePersonalNote-${n.id}" onchange="movePersonalNoteToFolder(${n.id}, this.value); closeAllActionDropdowns();" title="Move to private folder">
                  <option value="">Uncategorized</option>
                  ${personalNotebookFolders.map(f => `<option value="${f.id}" ${Number(n.folder_id) === Number(f.id) ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
                </select>
              </div>
              <div class="actions-dropdown-divider"></div>
              <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); exportNotebook('pdf', ${n.id});"><span>Export PDF (.pdf)</span></button>
              <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); exportNotebook('docx', ${n.id});"><span>Export Word (.docx)</span></button>
              <button type="button" class="actions-dropdown-item" onclick="closeAllActionDropdowns(); exportNotebook('txt', ${n.id});"><span>Export Text (.txt)</span></button>
              <div class="actions-dropdown-divider"></div>
              <button type="button" class="actions-dropdown-item actions-dropdown-item-danger" onclick="closeAllActionDropdowns(); deletePersonalItem(${n.id}, event);">
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  container.innerHTML = showAllFolders
    ? buildFolderSectionsHtml(filtered, personalNotebookFolders, renderPersonalCard, 'filterPersonalNotesByFolder')
    : filtered.map(renderPersonalCard).join('');
}

async function loadPersonalItems(searchQuery = '') {
  try {
    ensurePersonalNotebookToolbars();
    if (personalSubTab === 'NOTE') {
      await loadPersonalFolders();
    }

    const qParam = searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : '';
    const res = await apiFetch(`/api/personal?type=${personalSubTab}${qParam}`);
    const items = res.data || [];
    const introBanner = document.getElementById('personalSpaceIntroBanner');
    if (introBanner && !searchQuery) {
      const hasFolders = personalSubTab === 'NOTE' && Array.isArray(personalNotebookFolders) && personalNotebookFolders.length > 0;
      introBanner.style.display = (items.length > 0 || hasFolders) ? 'none' : '';
    }
    const container = document.getElementById('personalItemsContainer');
    if (!container) return;

    if (personalSubTab === 'NOTE') {
      container.className = 'notebook-grid';
      personalNotebookNotesCache = items;
      renderPersonalNotesGrid(items);
      return;
    }

    container.className = '';
    if (items.length === 0) {
      container.innerHTML = '<p style="color:var(--gray); padding:30px;">Your private space is empty for this category. Click "+ Add" to store private tasks or budget items!</p>';
      return;
    }

    if (personalSubTab === 'TASK') {
      container.innerHTML = `
        <ul class="task-list">
          ${items.map(t => `
            <li style="display:flex; justify-content:space-between; align-items:center;">
              <label style="display:flex; align-items:center; gap:12px; cursor:pointer; flex:1;">
                <input type="checkbox" ${t.status === 'COMPLETED' ? 'checked' : ''} onchange="togglePersonalTask(${t.id}, this.checked)">
                <span style="${t.status === 'COMPLETED' ? 'text-decoration:line-through; color:var(--gray);' : ''}">${escapeHtml(t.title)}</span>
              </label>
              <span style="cursor:pointer; color:#FF7272; font-size:11px; font-weight:600;" onclick="deletePersonalItem(${t.id})">Delete</span>
            </li>
          `).join('')}
        </ul>
      `;
    } else {
      // Expense with Native SVG Donut Chart & Category Analytics
      cachedPersonalExpenseItems = items;
      renderPersonalExpenseAnalytics(items);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleSavePersonalItem(e) {
  e.preventDefault();
  const rawTitle = document.getElementById('personalItemTitle')?.value.trim() || '';
  const content = personalSubTab === 'NOTE' ? (document.getElementById('personalItemContent')?.value || '') : '';
  const amount = parseFloat(document.getElementById('personalItemAmount')?.value) || 0;

  if (personalSubTab !== 'NOTE' && !rawTitle) {
    showToast(personalSubTab === 'EXPENSE' ? 'Please enter an item name.' : 'Please enter a task title.', 'warning');
    return;
  }
  if (personalSubTab === 'EXPENSE' && !(amount > 0)) {
    showToast('Please enter an amount greater than 0.', 'warning');
    return;
  }
  const folderEl = document.getElementById('personalItemFolderSelect');
  const folderId = (folderEl && folderEl.value) ? Number(folderEl.value) : null;

  const category = personalSubTab === 'EXPENSE'
    ? (document.getElementById('personalItemCategory')?.value || 'Personal / Other')
    : 'Personal';

  // Hybrid Auto-Titling System for Notes: use manual title if provided, else extract from canvas, else "Untitled Note"
  const title = personalSubTab === 'NOTE'
    ? (rawTitle || extractDashboardAutoTitle(content))
    : rawTitle;

  try {
    const res = await apiFetch('/api/personal', {
      method: 'POST',
      body: JSON.stringify({
        type: personalSubTab,
        title,
        content,
        amount,
        category,
        folder_id: folderId,
        is_private: true
      })
    });
    closeModal('personalItemModal');
    document.getElementById('personalItemForm').reset();
    showToast('Saved to your isolated private space!', 'success');
    await loadPersonalItems();

    if (personalSubTab === 'NOTE' && res && res.data && res.data.id) {
      window.location.href = `/notebook.html?personal=1${currentGroupId ? '&groupId=' + currentGroupId : ''}&noteId=${res.data.id}`;
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function togglePersonalTask(id, checked) {
  try {
    await apiFetch(`/api/personal/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: checked ? 'COMPLETED' : 'PENDING' })
    });
    loadPersonalItems();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deletePersonalItem(id, e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  if (!(await gsConfirm('Remove item from your personal space?', { title: 'Remove item?', confirmText: 'Remove', danger: true }))) return;
  try {
    await apiFetch(`/api/personal/${id}`, { method: 'DELETE' });
    showToast('Item deleted.', 'success');
    loadPersonalItems();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ================= MODAL HELPERS ================= //
function openModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('active');
    el.setAttribute('aria-hidden', 'false');
  }
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('active');
    el.setAttribute('aria-hidden', 'true');
  }
}

function formatDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}


/* ==========================================================================
   GLOBAL SLIDE-OUT DIRECT MESSAGING DRAWER (1-on-1 Persistent PMs)
   ========================================================================== */

let isDmDrawerOpen = false;
let activeDmOtherUser = null; // { id, full_name, avatar_initials, status }
let dmConversationsList = [];
let dmPollInterval = null;
let stagedDmAttachments = [];
let isDmPinnedTrayOpen = false;

function toggleDmDrawer(forceState) {
  const overlay = document.getElementById('dmDrawerOverlay');
  const drawer = document.getElementById('dmDrawer');
  if (!overlay || !drawer) return;

  if (typeof forceState === 'boolean') {
    isDmDrawerOpen = forceState;
  } else {
    isDmDrawerOpen = !isDmDrawerOpen;
  }

  if (isDmDrawerOpen) {
    overlay.classList.add('open');
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');

    // Update active workspace label
    const pill = document.getElementById('dmWorkspacePill');
    if (pill && currentGroupDetails && currentGroupDetails.name) {
      pill.textContent = `Workspace: ${currentGroupDetails.name}`;
    }

    if (!activeDmOtherUser) {
      backToDmList();
    } else {
      loadDmThread(activeDmOtherUser.id);
    }

    // Start polling every 5s while open
    clearInterval(dmPollInterval);
    dmPollInterval = setInterval(() => {
      if (!isDmDrawerOpen) return;
      if (activeDmOtherUser) {
        loadDmThread(activeDmOtherUser.id, true);
      } else {
        loadDmConversations(true);
      }
    }, 5000);
  } else {
    overlay.classList.remove('open');
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    clearInterval(dmPollInterval);
  }
}

async function loadDmConversations(silent = false) {
  if (!currentGroupId) return;
  const listEl = document.getElementById('dmTeammatesList');
  if (!listEl) return;

  if (!silent && dmConversationsList.length === 0) {
    listEl.innerHTML = '<p style="color:var(--gray); text-align:center; padding:24px 0; font-size:13px;">Loading teammates...</p>';
  }

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/messages/conversations`);
    if (!res || !Array.isArray(res.data)) return;

    dmConversationsList = res.data;

    // Calculate total unread messages across all teammates
    const totalUnread = dmConversationsList.reduce((acc, c) => acc + (Number(c.unread_count) || 0), 0);
    const badge = document.getElementById('dmUnreadBadge');
    if (badge) {
      if (totalUnread > 0) {
        badge.textContent = totalUnread > 99 ? '99+' : totalUnread;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }

    renderDmTeammatesList(dmConversationsList);
  } catch (err) {
    console.warn('[DM] Failed to load conversations:', err.message);
    if (!silent) {
      listEl.innerHTML = '<p style="color:var(--gray); text-align:center; padding:20px 0; font-size:13px;">Could not load teammates.</p>';
    }
  }
}

function renderDmTeammatesList(items) {
  const listEl = document.getElementById('dmTeammatesList');
  if (!listEl) return;

  if (!items || items.length === 0) {
    listEl.innerHTML = '<p style="color:var(--gray); text-align:center; padding:24px 0; font-size:13px;">No other members in this workspace yet.</p>';
    return;
  }

  listEl.innerHTML = items.map(m => {
    const isOnline = m.status === 'online';
    const lastSnippet = m.last_message ? escapeHtml(m.last_message) : 'No messages yet';
    const unread = Number(m.unread_count) || 0;
    const timeStr = m.last_message_at ? formatTimeAgo(m.last_message_at) : '';

    return `
      <div class="dm-teammate-item" onclick="openDirectMessageDrawer(${m.user_id}, '${escapeHtml(m.full_name).replace(/'/g, "\\'")}', '${escapeHtml(m.avatar_initials || 'GS')}', '${m.status}')">
        <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
          <div class="dm-avatar-wrap" style="position:relative; flex-shrink:0;">
            <div class="chat-avatar" style="width:36px; height:36px; font-size:13px;">${escapeHtml(m.avatar_initials || 'GS')}</div>
            <span class="dm-presence-dot ${isOnline ? 'online' : 'offline'}" title="${isOnline ? 'Online' : 'Offline'}"></span>
          </div>
          <div style="min-width:0; flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:600; font-size:13px; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${escapeHtml(m.full_name)}
              </span>
              ${timeStr ? `<span style="font-size:10px; color:var(--gray); margin-left:6px; flex-shrink:0;">${timeStr}</span>` : ''}
            </div>
            <div style="font-size:11.5px; color:${unread > 0 ? 'var(--text)' : 'var(--gray)'}; font-weight:${unread > 0 ? '700' : 'normal'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:1px;">
              ${lastSnippet}
            </div>
          </div>
        </div>
        ${unread > 0 ? `<span class="dm-unread-badge" style="margin-left:8px;">${unread}</span>` : ''}
      </div>
    `;
  }).join('');
}

function filterDmTeammates(query) {
  const q = (query || '').toLowerCase().trim();
  if (!q) {
    renderDmTeammatesList(dmConversationsList);
    return;
  }
  const filtered = dmConversationsList.filter(m =>
    (m.full_name && m.full_name.toLowerCase().includes(q)) ||
    (m.email && m.email.toLowerCase().includes(q))
  );
  renderDmTeammatesList(filtered);
}

function openDirectMessageDrawer(otherUserId, otherUserName, otherAvatar = 'GS', otherStatus = 'offline') {
  activeDmOtherUser = {
    id: Number(otherUserId),
    full_name: otherUserName || 'Teammate',
    avatar_initials: otherAvatar || 'GS',
    status: otherStatus || 'offline'
  };

  toggleDmDrawer(true);

  // Switch to Thread View
  const listView = document.getElementById('dmListView');
  const threadView = document.getElementById('dmThreadView');
  if (listView) listView.style.display = 'none';
  if (threadView) threadView.style.display = 'flex';

  // Set thread header details
  const nameEl = document.getElementById('dmThreadTargetName');
  if (nameEl) nameEl.textContent = activeDmOtherUser.full_name;

  const avatarEl = document.getElementById('dmThreadTargetAvatar');
  if (avatarEl) avatarEl.textContent = activeDmOtherUser.avatar_initials;

  const statusEl = document.getElementById('dmThreadTargetStatus');
  const presenceEl = document.getElementById('dmThreadTargetPresence');
  const isOnline = activeDmOtherUser.status === 'online';

  if (statusEl) statusEl.textContent = isOnline ? 'online' : 'offline';
  if (presenceEl) {
    presenceEl.className = `dm-presence-dot ${isOnline ? 'online' : 'offline'}`;
  }

  stagedDmAttachments = [];
  renderDmAttachmentStaging();

  loadDmThread(activeDmOtherUser.id);

  setTimeout(() => {
    const input = document.getElementById('dmMessageInput');
    if (input) input.focus();
  }, 100);
}

function backToDmList() {
  activeDmOtherUser = null;
  stagedDmAttachments = [];
  renderDmAttachmentStaging();

  const listView = document.getElementById('dmListView');
  const threadView = document.getElementById('dmThreadView');
  if (listView) listView.style.display = 'flex';
  if (threadView) threadView.style.display = 'none';

  loadDmConversations();
}

function handleDmFileSelection(event) {
  const files = event.target.files;
  if (!files || files.length === 0) return;

  const fileList = Array.from(files);
  let pending = fileList.length;

  fileList.forEach(file => {
    if (file.size > 10 * 1024 * 1024) {
      if (typeof showToast === 'function') showToast(`File ${file.name} exceeds 10MB limit.`, 'warning');
      pending--;
      if (pending === 0) renderDmAttachmentStaging();
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      stagedDmAttachments.push({
        file_name: file.name,
        file_url: e.target.result,
        file_type: file.type || 'application/octet-stream',
        file_size: file.size
      });
      pending--;
      if (pending === 0) renderDmAttachmentStaging();
    };
    reader.onerror = () => {
      pending--;
      if (pending === 0) renderDmAttachmentStaging();
    };
    reader.readAsDataURL(file);
  });

  event.target.value = '';
}

function removeDmStagedAttachment(index) {
  stagedDmAttachments.splice(index, 1);
  renderDmAttachmentStaging();
}

function renderDmAttachmentStaging() {
  const stagingEl = document.getElementById('dmAttachmentStaging');
  if (!stagingEl) return;

  if (stagedDmAttachments.length === 0) {
    stagingEl.style.display = 'none';
    stagingEl.innerHTML = '';
    return;
  }

  stagingEl.style.display = 'flex';
  stagingEl.innerHTML = stagedDmAttachments.map((att, idx) => `
    <div class="dm-stage-chip">
      <span class="dm-stage-chip-name" title="${escapeHtml(att.file_name)}">${escapeHtml(att.file_name)}</span>
      <button type="button" class="dm-stage-chip-remove" onclick="removeDmStagedAttachment(${idx})" aria-label="Remove ${escapeHtml(att.file_name)}">✕</button>
    </div>
  `).join('');
}

function toggleDmPinnedTray(forceState) {
  const tray = document.getElementById('dmPinnedTray');
  if (!tray) return;
  if (typeof forceState === 'boolean') {
    isDmPinnedTrayOpen = forceState;
  } else {
    isDmPinnedTrayOpen = !isDmPinnedTrayOpen;
  }
  tray.style.display = isDmPinnedTrayOpen ? 'block' : 'none';
}

function renderDmPinnedTray(messages) {
  const listEl = document.getElementById('dmPinnedList');
  const countEl = document.getElementById('dmPinnedCount');
  const badgeEl = document.getElementById('dmPinBadge');
  if (!listEl) return;

  const pinned = (messages || []).filter(m => m.is_pinned);
  const count = pinned.length;

  if (countEl) countEl.textContent = `${count} Pinned`;
  if (badgeEl) {
    if (count > 0) {
      badgeEl.textContent = count > 99 ? '99+' : count;
      badgeEl.style.display = 'inline-block';
    } else {
      badgeEl.style.display = 'none';
    }
  }

  if (count === 0) {
    listEl.innerHTML = '<p style="color:var(--gray); font-size:12px; margin:0; padding:8px 0; text-align:center;">No pinned messages in this chat.</p>';
    return;
  }

  listEl.innerHTML = pinned.map(m => {
    let previewText = m.message ? escapeHtml(m.message).slice(0, 50) : '';
    const atts = Array.isArray(m.attachments) ? m.attachments : [];
    if (!previewText && atts.length > 0) {
      previewText = `📎 ${escapeHtml(atts[0].file_name || 'Attachment')}`;
    }
    return `
      <div class="pinned-tray-item" onclick="scrollToDmMessage(${m.id})">
        <span class="pinned-tray-item-text">
          <strong>${escapeHtml(m.sender_name || 'Teammate')}:</strong> ${previewText}
        </span>
        <button type="button" class="pinned-tray-item-unpin" onclick="togglePinDmMessage(${m.id}, event)" title="Unpin message" aria-label="Unpin message">
          ✕
        </button>
      </div>
    `;
  }).join('');
}

function scrollToDmMessage(messageId) {
  const el = document.getElementById(`dm-msg-${messageId}`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.style.outline = '2px solid var(--warning, #f59e0b)';
    setTimeout(() => { if (el) el.style.outline = ''; }, 2000);
  }
}

async function togglePinDmMessage(messageId, e) {
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  if (!currentGroupId || !messageId) return;

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/messages/${messageId}/pin`, {
      method: 'PUT'
    });
    if (res && res.success) {
      if (typeof showToast === 'function') {
        showToast(res.message || 'Updated pin status.', 'info');
      }
      if (activeDmOtherUser) {
        await loadDmThread(activeDmOtherUser.id, true);
      }
    }
  } catch (err) {
    console.error('[DM Pin] Error:', err);
    if (typeof showToast === 'function') {
      showToast(err.message || 'Failed to toggle pin.', 'error');
    }
  }
}

async function loadDmThread(otherUserId, silent = false) {
  if (!currentGroupId || !otherUserId) return;
  const container = document.getElementById('dmMessagesContainer');
  if (!container) return;

  if (!silent && container.children.length <= 1) {
    container.innerHTML = '<p style="color:var(--gray); text-align:center; padding:30px 10px; font-size:13px;">Loading conversation...</p>';
  }

  try {
    const res = await apiFetch(`/api/groups/${currentGroupId}/messages/direct/${otherUserId}`);
    if (!res || !Array.isArray(res.data)) return;

    const messages = res.data;
    if (messages.length === 0) {
      container.innerHTML = '<p style="color:var(--gray); text-align:center; padding:40px 10px; font-size:13px;">No messages yet. Send a direct note or file to start the conversation!</p>';
      renderDmPinnedTray([]);
      return;
    }

    // Collect thread images for lightbox cycling
    const threadImages = [];
    messages.forEach(m => {
      const atts = Array.isArray(m.attachments) ? m.attachments : [];
      atts.filter(isImageAttachment).forEach(img => {
        threadImages.push({
          file_url: img.file_url,
          file_name: img.file_name || 'image'
        });
      });
    });
    window.__activeDmImages = threadImages;

    const currentUid = currentUser ? Number(currentUser.id) : 0;
    container.innerHTML = messages.map(m => {
      const isSent = Number(m.sender_id) === currentUid;
      const isPinned = Boolean(m.is_pinned);
      const timeStr = m.created_at ? formatTimeOfDay(m.created_at) : '';
      const atts = Array.isArray(m.attachments) ? m.attachments : [];

      return `
        <div class="dm-bubble ${isSent ? 'sent' : 'received'} ${isPinned ? 'pinned' : ''}" id="dm-msg-${m.id}">
          ${isPinned ? `<div class="dm-pinned-indicator">📌 Pinned</div>` : ''}
          ${m.message ? `<div>${escapeHtml(m.message)}</div>` : ''}
          ${atts.length > 0 ? renderAttachmentsHtml(atts, window.__activeDmImages) : ''}
          <div class="dm-bubble-meta">
            <span>${timeStr}</span>
            ${isSent ? `<span>${m.is_read ? '✓✓' : '✓'}</span>` : ''}
            <button type="button" class="dm-msg-pin-btn" onclick="togglePinDmMessage(${m.id}, event)" title="${isPinned ? 'Unpin message' : 'Pin message'}" aria-label="${isPinned ? 'Unpin message' : 'Pin message'}">
              ${isPinned ? '📌' : '📍'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    renderDmPinnedTray(messages);

    container.scrollTop = container.scrollHeight;

    // Refresh unread counts in background
    loadDmConversations(true);
  } catch (err) {
    console.warn('[DM] Failed to load messages:', err.message);
    if (!silent) {
      container.innerHTML = '<p style="color:var(--gray); text-align:center; padding:30px 10px; font-size:13px;">Could not load messages.</p>';
    }
  }
}

async function handleSendDirectMessage(event) {
  if (event && event.preventDefault) event.preventDefault();
  if (!activeDmOtherUser || !currentGroupId) return;

  const input = document.getElementById('dmMessageInput');
  if (!input) return;

  const text = input.value.trim();
  const attachmentsToSend = [...stagedDmAttachments];

  if (!text && attachmentsToSend.length === 0) return;

  input.value = '';
  stagedDmAttachments = [];
  renderDmAttachmentStaging();

  const container = document.getElementById('dmMessagesContainer');
  if (container) {
    const optimisticBubble = document.createElement('div');
    optimisticBubble.className = 'dm-bubble sent';
    optimisticBubble.innerHTML = `
      ${text ? `<div>${escapeHtml(text)}</div>` : ''}
      ${attachmentsToSend.length > 0 ? `<div style="font-size:11px; opacity:0.85; margin-top:2px;">📎 Sending ${attachmentsToSend.length} file(s)...</div>` : ''}
      <div class="dm-bubble-meta">
        <span>Just now</span>
        <span>•</span>
      </div>
    `;
    container.appendChild(optimisticBubble);
    container.scrollTop = container.scrollHeight;
  }

  try {
    await apiFetch(`/api/groups/${currentGroupId}/messages/direct`, {
      method: 'POST',
      body: JSON.stringify({
        receiverId: activeDmOtherUser.id,
        message: text,
        attachments: attachmentsToSend
      })
    });

    await loadDmThread(activeDmOtherUser.id, true);
  } catch (err) {
    console.error('[DM] Failed to send message:', err);
    if (typeof showToast === 'function') {
      showToast(err.message || 'Failed to send message.', 'error');
    }
  }
}

function sendDirectMessage(event) {
  return handleSendDirectMessage(event);
}

function formatTimeAgo(dateStr) {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffSec = Math.floor((now - date) / 1000);
    if (diffSec < 60) return 'now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch (e) {
    return '';
  }
}

function formatTimeOfDay(dateStr) {
  try {
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return '';
  }
}


/* =========================================================
   ACTIONS DROPDOWN CONTROLLERS (DISTILLED ACTION BARS)
   ========================================================= */

function toggleActionsDropdown(menuId, event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById(menuId);
  if (!menu) return;
  const wasActive = menu.classList.contains('active');
  closeAllActionDropdowns();
  if (!wasActive) {
    if (menuId === 'sidebarAccountMenu') {
      const themeLabel = document.getElementById('sidebarThemeLabel');
      if (themeLabel) {
        themeLabel.textContent = document.documentElement.classList.contains('dark') ? 'Light Mode' : 'Dark Mode';
      }
    }
    menu.classList.add('active');
    const card = menu.closest('.note-card');
    if (card) card.classList.add('has-open-menu');
    const btn = menu.previousElementSibling;
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }
}

function closeAllActionDropdowns() {
  document.querySelectorAll('.note-card.has-open-menu').forEach(c => c.classList.remove('has-open-menu'));
  document.querySelectorAll('.actions-dropdown-menu.active').forEach(m => {
    m.classList.remove('active');
    const btn = m.previousElementSibling;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  });
}

window.toggleActionsDropdown = toggleActionsDropdown;
window.closeAllActionDropdowns = closeAllActionDropdowns;

document.addEventListener('click', (e) => {
  if (!e.target.closest('.actions-dropdown-container')) {
    closeAllActionDropdowns();
  }
  if (e.target && e.target.classList && e.target.classList.contains('modal-overlay') && e.target.classList.contains('active') && e.target.id) {
    closeModal(e.target.id);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeAllActionDropdowns();
    const activeModals = document.querySelectorAll('.modal-overlay.active');
    if (activeModals.length > 0) {
      const topModal = activeModals[activeModals.length - 1];
      if (topModal && topModal.id) {
        closeModal(topModal.id);
        return;
      }
    }
    if (typeof isDmDrawerOpen !== 'undefined' && isDmDrawerOpen && typeof toggleDmDrawer === 'function') {
      toggleDmDrawer(false);
    }
  }
});


/* ─── Profile Customization Modal ─── */
let selectedProfileAvatarColor = '#4f46e5';
let selectedProfileAvatarUrl = '';

function renderProfileAvatarPreview() {
  const preview = document.getElementById('profileAvatarPreview');
  const removeBtn = document.getElementById('removeProfilePicBtn');
  if (!preview) return;
  preview.style.backgroundColor = selectedProfileAvatarColor;

  if (selectedProfileAvatarUrl) {
    preview.innerHTML = `<img id="profileAvatarImg" src="${selectedProfileAvatarUrl}" alt="Profile Picture" style="width:100%; height:100%; object-fit:cover; border-radius:50%; display:block;">`;
    if (removeBtn) removeBtn.style.display = 'inline-flex';
  } else {
    const name = document.getElementById('profileDisplayNameInput')?.value || (currentUser ? currentUser.fullName : '');
    const initials = (name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w[0].toUpperCase())
      .slice(0, 2)
      .join('') || 'GS';
    preview.textContent = initials;
    if (removeBtn) removeBtn.style.display = 'none';
  }
}

function handleProfilePictureSelected(event) {
  const file = event && event.target && event.target.files && event.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please select a valid image file (PNG, JPG, WebP).', 'warning');
    return;
  }
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxDim = 256;
      let width = img.width;
      let height = img.height;
      if (width > height) {
        if (width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      selectedProfileAvatarUrl = canvas.toDataURL('image/jpeg', 0.85);
      renderProfileAvatarPreview();
      const urlInput = document.getElementById('profilePictureUrlInput');
      if (urlInput) urlInput.value = '';
      showToast('Photo ready! Click Save to apply.', 'info');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function handleProfilePictureUrl(url) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return;
  selectedProfileAvatarUrl = cleanUrl;
  renderProfileAvatarPreview();
  showToast('Photo URL applied! Click Save to apply.', 'info');
}

function removeProfilePicture() {
  selectedProfileAvatarUrl = '';
  const fileInput = document.getElementById('profilePictureInput');
  if (fileInput) fileInput.value = '';
  const urlInput = document.getElementById('profilePictureUrlInput');
  if (urlInput) urlInput.value = '';
  renderProfileAvatarPreview();
  showToast('Profile photo removed. Initials restored.', 'info');
}

let originalProfileUsername = '';
let profileUsernameCheckTimer = null;
let profileUsernameCheckSeq = 0;
let profileUsernameResendTimer = null;
let profileUsernameAvailable = true;
let pendingProfileSavePayload = null;

function setProfileUsernameStatus(type, msg) {
  const el = document.getElementById('profileUsernameStatus');
  if (!el) return;
  if (type === 'hidden') {
    el.style.display = 'none';
    el.textContent = '';
    return;
  }
  el.style.display = 'block';
  if (type === 'checking') {
    el.style.color = 'var(--gray, #64748b)';
    el.textContent = 'Checking username availability...';
  } else if (type === 'available') {
    el.style.color = '#15803d';
    el.style.fontWeight = '600';
    el.textContent = '✓ ' + (msg || 'Username is available');
  } else {
    el.style.color = '#dc2626';
    el.style.fontWeight = '600';
    el.textContent = '✕ ' + (msg || 'Invalid or taken username');
  }
}

function handleProfileUsernameInput(val) {
  const clean = (val || '').trim();
  clearTimeout(profileUsernameCheckTimer);
  const mySeq = ++profileUsernameCheckSeq;

  if (!clean || clean.toLowerCase() === (originalProfileUsername || '').toLowerCase()) {
    profileUsernameAvailable = true;
    setProfileUsernameStatus('hidden');
    return;
  }
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(clean)) {
    profileUsernameAvailable = false;
    setProfileUsernameStatus('error', 'Username must be 3-30 chars (letters, numbers, _, -, . and no spaces).');
    return;
  }

  profileUsernameAvailable = false;
  setProfileUsernameStatus('checking');
  profileUsernameCheckTimer = setTimeout(async () => {
    try {
      const res = await apiFetch('/api/auth/check-username?username=' + encodeURIComponent(clean));
      if (mySeq !== profileUsernameCheckSeq) return;
      if (res && res.available) {
        profileUsernameAvailable = true;
        setProfileUsernameStatus('available', res.message || 'Username is available.');
      } else {
        profileUsernameAvailable = false;
        setProfileUsernameStatus('error', (res && res.message) || 'This username is already taken.');
      }
    } catch (err) {
      if (mySeq !== profileUsernameCheckSeq) return;
      profileUsernameAvailable = false;
      setProfileUsernameStatus('error', err.message || 'Could not check username.');
    }
  }, 320);
}

function stopUsernameCodeResendTimer() {
  if (profileUsernameResendTimer) {
    clearInterval(profileUsernameResendTimer);
    profileUsernameResendTimer = null;
  }
  const resendBtn = document.getElementById('ucmResendBtn');
  if (resendBtn) {
    resendBtn.disabled = false;
    resendBtn.textContent = 'Resend Code';
  }
}

function startUsernameCodeResendTimer() {
  stopUsernameCodeResendTimer();
  const resendBtn = document.getElementById('ucmResendBtn');
  let secs = 30;
  if (resendBtn) {
    resendBtn.disabled = true;
    resendBtn.textContent = `Resend (${secs}s)`;
  }
  profileUsernameResendTimer = setInterval(() => {
    secs--;
    if (secs <= 0) {
      stopUsernameCodeResendTimer();
    } else if (resendBtn) {
      resendBtn.textContent = `Resend (${secs}s)`;
    }
  }, 1000);
}

function closeUsernameChangeModal() {
  const modal = document.getElementById('usernameChangeVerifyModal');
  if (modal) modal.classList.remove('active');
  stopUsernameCodeResendTimer();
  pendingProfileSavePayload = null;
}

function backToUsernameConfirmStep() {
  const s1 = document.getElementById('ucmStepConfirm');
  const s2 = document.getElementById('ucmStepCode');
  const errBox = document.getElementById('ucmErrorBox');
  if (errBox) errBox.style.display = 'none';
  if (s1) s1.style.display = 'block';
  if (s2) s2.style.display = 'none';
}

async function confirmAndSendUsernameCode() {
  if (!pendingProfileSavePayload) return;
  const sendBtn = document.getElementById('ucmSendCodeBtn');
  const confirmErr = document.getElementById('ucmConfirmErrorBox');
  if (confirmErr) { confirmErr.style.display = 'none'; confirmErr.textContent = ''; }
  try {
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending...';
    }
    const res = await apiFetch('/api/auth/username-change-code', {
      method: 'POST',
      body: JSON.stringify({ newUsername: pendingProfileSavePayload.username })
    });
    const s1 = document.getElementById('ucmStepConfirm');
    const s2 = document.getElementById('ucmStepCode');
    const otpInput = document.getElementById('ucmOtpInput');
    const errBox = document.getElementById('ucmErrorBox');
    if (errBox) { errBox.style.display = 'none'; errBox.textContent = ''; }
    if (otpInput) otpInput.value = '';
    if (s1) s1.style.display = 'none';
    if (s2) s2.style.display = 'block';
    startUsernameCodeResendTimer();
    if (otpInput) setTimeout(() => otpInput.focus(), 60);
    showToast((res && res.message) || 'Verification code sent to your Gmail.', 'success');
  } catch (err) {
    if (confirmErr) {
      confirmErr.textContent = err.message || 'Failed to send verification code.';
      confirmErr.style.display = 'block';
    } else {
      showToast(err.message || 'Failed to send verification code.', 'error');
    }
  } finally {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Confirm & Send Code';
    }
  }
}

async function resendUsernameChangeCode() {
  if (!pendingProfileSavePayload) return;
  const resendBtn = document.getElementById('ucmResendBtn');
  const errBox = document.getElementById('ucmErrorBox');
  if (errBox) { errBox.style.display = 'none'; errBox.textContent = ''; }
  try {
    if (resendBtn) {
      resendBtn.disabled = true;
      resendBtn.textContent = 'Sending...';
    }
    const res = await apiFetch('/api/auth/username-change-code', {
      method: 'POST',
      body: JSON.stringify({ newUsername: pendingProfileSavePayload.username })
    });
    startUsernameCodeResendTimer();
    showToast((res && res.message) || 'New verification code sent.', 'success');
  } catch (err) {
    if (errBox) {
      errBox.textContent = err.message || 'Failed to resend code.';
      errBox.style.display = 'block';
    }
    stopUsernameCodeResendTimer();
  }
}

async function verifyAndSaveUsernameChange() {
  if (!pendingProfileSavePayload) return;
  const otpInput = document.getElementById('ucmOtpInput');
  const errBox = document.getElementById('ucmErrorBox');
  const verifyBtn = document.getElementById('ucmVerifySaveBtn');
  const verificationCode = (otpInput ? otpInput.value : '').replace(/\s+/g, '').trim();

  if (!/^\d{6}$/.test(verificationCode)) {
    if (errBox) {
      errBox.textContent = 'Please enter the 6-digit verification code.';
      errBox.style.display = 'block';
    }
    if (otpInput) otpInput.focus();
    return;
  }

  if (errBox) { errBox.style.display = 'none'; errBox.textContent = ''; }
  try {
    if (verifyBtn) {
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Verifying...';
    }
    const res = await apiFetch('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify({ ...pendingProfileSavePayload, verificationCode })
    });
    if (res && res.data) {
      currentUser = { ...currentUser, ...res.data };
      originalProfileUsername = (res.data.username || res.data.fullName || '').trim();
      localStorage.setItem('groupspace_user', JSON.stringify(currentUser));
      updateSidebarProfileCard();
      if (typeof loadOverview === 'function' && currentTab === 'overview') {
        loadOverview();
      }
    }
    showToast('Username and profile updated!', 'success');
    closeUsernameChangeModal();
    closeModal('userProfileModal');
  } catch (err) {
    if (errBox) {
      errBox.textContent = err.message || 'Invalid verification code.';
      errBox.style.display = 'block';
    } else {
      showToast(err.message || 'Invalid verification code.', 'error');
    }
  } finally {
    if (verifyBtn) {
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Verify & Save';
    }
  }
}

function openUserProfileModal() {
  if (!currentUser) return;
  const modal = document.getElementById('userProfileModal');
  if (!modal) return;

  const nameInput = document.getElementById('profileDisplayNameInput');
  const statusInput = document.getElementById('profileStatusMessageInput');
  const emailDisplay = document.getElementById('profileEmailDisplay');

  originalProfileUsername = (currentUser.username || currentUser.fullName || '').trim();
  if (nameInput) nameInput.value = originalProfileUsername;
  if (statusInput) statusInput.value = currentUser.statusMessage || '';
  if (emailDisplay) emailDisplay.textContent = currentUser.email || '';

  profileUsernameAvailable = true;
  setProfileUsernameStatus('hidden');
  closeUsernameChangeModal();

  selectedProfileAvatarColor = currentUser.avatarColor || '#4f46e5';
  selectedProfileAvatarUrl = currentUser.avatarUrl || '';
  const urlInput = document.getElementById('profilePictureUrlInput');
  if (urlInput) urlInput.value = selectedProfileAvatarUrl.startsWith('data:') ? '' : selectedProfileAvatarUrl;

  selectProfileAvatarColor(selectedProfileAvatarColor);
  renderProfileAvatarPreview();

  modal.classList.add('active');
}

function selectProfileAvatarColor(color) {
  selectedProfileAvatarColor = color || '#4f46e5';
  const preview = document.getElementById('profileAvatarPreview');
  if (preview) preview.style.backgroundColor = selectedProfileAvatarColor;
  const colorInput = document.getElementById('profileColorInput');
  if (colorInput) {
    colorInput.value = selectedProfileAvatarColor.startsWith('#') && selectedProfileAvatarColor.length === 7 ? selectedProfileAvatarColor : '#4f46e5';
  }
  document.querySelectorAll('.color-swatch-btn').forEach(btn => {
    const match = btn.getAttribute('onclick') && btn.getAttribute('onclick').includes(selectedProfileAvatarColor);
    btn.style.outline = match ? '2px solid var(--primary)' : 'none';
    btn.style.outlineOffset = match ? '2px' : '0';
  });
}

function updateProfileAvatarPreviewInitials(name) {
  if (!selectedProfileAvatarUrl) {
    renderProfileAvatarPreview();
  }
}

function setProfileStatusPreset(preset) {
  const input = document.getElementById('profileStatusMessageInput');
  if (input) {
    input.value = preset;
    input.focus();
  }
}

async function handleSaveUserProfile(e) {
  e.preventDefault();
  const username = document.getElementById('profileDisplayNameInput')?.value.trim();
  const statusMessage = document.getElementById('profileStatusMessageInput')?.value.trim();
  if (!username) {
    showToast('Please enter your username.', 'warning');
    return;
  }

  const payload = {
    username,
    fullName: username,
    avatarColor: selectedProfileAvatarColor,
    statusMessage,
    avatarUrl: selectedProfileAvatarUrl
  };

  const isChangingUsername = username.toLowerCase() !== (originalProfileUsername || '').toLowerCase();
  if (isChangingUsername) {
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
      showToast('Username must be 3-30 chars (letters, numbers, _, -, . and no spaces).', 'warning');
      return;
    }
    const saveBtn = document.getElementById('saveProfileBtn');
    try {
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Checking...';
      }
      const checkRes = await apiFetch('/api/auth/check-username?username=' + encodeURIComponent(username));
      if (!checkRes || !checkRes.available) {
        profileUsernameAvailable = false;
        setProfileUsernameStatus('error', (checkRes && checkRes.message) || 'This username is already taken.');
        showToast((checkRes && checkRes.message) || 'Please choose an available username.', 'warning');
        return;
      }
      profileUsernameAvailable = true;
      setProfileUsernameStatus('available', checkRes.message || 'Username is available.');
    } catch (err) {
      showToast(err.message || 'Could not verify username availability.', 'error');
      return;
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Profile';
      }
    }

    pendingProfileSavePayload = payload;
    document.getElementById('ucmOldUsername').textContent = originalProfileUsername || '';
    document.getElementById('ucmNewUsername').textContent = username;
    const email = (currentUser && currentUser.email) || '';
    document.getElementById('ucmEmailTarget').textContent = email;
    document.getElementById('ucmCodeEmailTarget').textContent = email;
    const confirmErr = document.getElementById('ucmConfirmErrorBox');
    if (confirmErr) { confirmErr.style.display = 'none'; confirmErr.textContent = ''; }
    backToUsernameConfirmStep();
    const verifyModal = document.getElementById('usernameChangeVerifyModal');
    if (verifyModal) verifyModal.classList.add('active');
    return;
  }

  const saveBtn = document.getElementById('saveProfileBtn');
  try {
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
    }

    const res = await apiFetch('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });

    if (res && res.data) {
      currentUser = { ...currentUser, ...res.data };
      originalProfileUsername = (res.data.username || res.data.fullName || '').trim();
      localStorage.setItem('groupspace_user', JSON.stringify(currentUser));
      updateSidebarProfileCard();
      // If leader/member homespace is mounted, re-render to reflect new name/avatar
      if (typeof loadOverview === 'function' && currentTab === 'overview') {
        loadOverview();
      }
    }
    showToast('Profile updated successfully!', 'success');
    closeModal('userProfileModal');
  } catch (err) {
    showToast(err.message || 'Failed to update profile.', 'error');
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Profile';
    }
  }
}


/* ─── Personal Expense Donut Chart & Category Analytics ─── */
const PERSONAL_EXPENSE_CATEGORIES = {
  'Food & Dining': { color: '#ef4444', emoji: '🍔' },
  'School & Books': { color: '#6366f1', emoji: '📚' },
  'Printing & Supplies': { color: '#0ea5e9', emoji: '🖨️' },
  'Transportation': { color: '#f59e0b', emoji: '🚌' },
  'Tech & Subscriptions': { color: '#8b5cf6', emoji: '💻' },
  'Project Materials': { color: '#10b981', emoji: '🎯' },
  'Personal / Other': { color: '#64748b', emoji: '🏷️' }
};

let currentPersonalExpenseFilter = 'ALL';
let cachedPersonalExpenseItems = [];

function getCategoryMeta(cat) {
  return PERSONAL_EXPENSE_CATEGORIES[cat] || { color: '#64748b', emoji: '🏷️' };
}

function filterPersonalExpensesByCategory(category) {
  currentPersonalExpenseFilter = category;
  renderPersonalExpenseAnalytics(cachedPersonalExpenseItems);
}

function renderPersonalExpenseAnalytics(items) {
  const container = document.getElementById('personalItemsContainer');
  if (!container) return;

  const total = items.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  // Group by category
  const catTotals = {};
  items.forEach(e => {
    const cat = e.category || 'Personal / Other';
    catTotals[cat] = (catTotals[cat] || 0) + (Number(e.amount) || 0);
  });

  const sortedCats = Object.keys(catTotals).sort((a, b) => catTotals[b] - catTotals[a]);
  const topCategory = sortedCats[0];
  const topCatAmount = catTotals[topCategory] || 0;
  const topCatMeta = topCategory ? getCategoryMeta(topCategory) : null;
  const topCatPct = total > 0 ? Math.round((topCatAmount / total) * 100) : 0;

  // SVG Donut calculation
  // Radius r = 65, circumference C = 2 * Math.PI * 65 ≈ 408.407
  const circumference = 408.4;
  let accumulatedLength = 0;

  const svgSlices = total > 0
    ? sortedCats.map(cat => {
        const amt = catTotals[cat];
        const sliceLen = (amt / total) * circumference;
        const meta = getCategoryMeta(cat);
        const dashArray = `${sliceLen.toFixed(1)} ${(circumference - sliceLen).toFixed(1)}`;
        const dashOffset = (-accumulatedLength).toFixed(1);
        accumulatedLength += sliceLen;
        const pct = Math.round((amt / total) * 100);
        return `
          <circle class="donut-chart-segment"
            cx="90" cy="90" r="65"
            stroke="${meta.color}"
            stroke-dasharray="${dashArray}"
            stroke-dashoffset="${dashOffset}"
            title="${escapeHtml(cat)}: ₱${amt.toFixed(2)} (${pct}%)"
            onclick="filterPersonalExpensesByCategory('${escapeHtml(cat).replace(/'/g, "\'")}')">
          </circle>
        `;
      }).join('')
    : `<circle cx="90" cy="90" r="65" fill="none" stroke="var(--border)" stroke-width="22"></circle>`;

  // Category Breakdown Legend
  const legendHtml = sortedCats.length > 0
    ? sortedCats.map(cat => {
        const amt = catTotals[cat];
        const pct = total > 0 ? Math.round((amt / total) * 100) : 0;
        const meta = getCategoryMeta(cat);
        return `
          <div class="category-legend-item" onclick="filterPersonalExpensesByCategory('${escapeHtml(cat).replace(/'/g, "\'")}')" style="cursor:pointer;" title="Click to filter by ${escapeHtml(cat)}">
            <div class="category-legend-header">
              <div class="category-legend-name">
                <span class="category-legend-dot" style="background:${meta.color};"></span>
                <span>${meta.emoji} ${escapeHtml(cat)}</span>
              </div>
              <div class="category-legend-val">₱${amt.toFixed(2)} <span style="font-size:11px; color:var(--muted-foreground); font-weight:normal;">(${pct}%)</span></div>
            </div>
            <div class="category-progress-track">
              <div class="category-progress-bar" style="width:${pct}%; background:${meta.color};"></div>
            </div>
          </div>
        `;
      }).join('')
    : `<div style="color:var(--muted-foreground); font-size:12px; padding:12px 0;">No expenses recorded yet. Click "+ Add Item" above to log your first expense!</div>`;

  // Top Expense Callout
  const topCalloutHtml = sortedCats.length > 0 && total > 0
    ? `
      <div class="category-top-callout">
        <span>💡 <strong>Top Expense:</strong> ${topCatMeta.emoji} ${escapeHtml(topCategory)} (₱${topCatAmount.toFixed(2)} — ${topCatPct}% of total)</span>
      </div>
    `
    : '';

  // Filter Chips
  const filterChipsList = ['ALL', ...sortedCats];
  const filterChipsHtml = `
    <div class="personal-expense-filter-chips">
      <span style="font-size:12px; font-weight:600; color:var(--muted-foreground); margin-right:4px;">Filter:</span>
      ${filterChipsList.map(c => {
        const isAll = c === 'ALL';
        const meta = isAll ? { emoji: '🏷️' } : getCategoryMeta(c);
        const label = isAll ? 'All Items' : `${meta.emoji} ${c}`;
        const isActive = currentPersonalExpenseFilter === c;
        return `
          <button type="button" class="personal-category-pill ${isActive ? 'active' : ''}" onclick="filterPersonalExpensesByCategory('${c}')">
            ${label}
          </button>
        `;
      }).join('')}
    </div>
  `;

  // Filtered rows for table
  const filteredItems = currentPersonalExpenseFilter === 'ALL'
    ? items
    : items.filter(e => (e.category || 'Personal / Other') === currentPersonalExpenseFilter);

  const tableRowsHtml = filteredItems.length > 0
    ? filteredItems.map(e => {
        const meta = getCategoryMeta(e.category || 'Personal / Other');
        return `
          <tr>
            <td><strong>${escapeHtml(e.title)}</strong></td>
            <td>
              <span style="display:inline-flex; align-items:center; gap:5px; font-size:11.5px; font-weight:600; padding:2px 8px; border-radius:999px; background:${meta.color}18; color:${meta.color}; border:1px solid ${meta.color}35;">
                ${meta.emoji} ${escapeHtml(e.category || 'Personal / Other')}
              </span>
            </td>
            <td style="color:var(--primary); font-weight:700; font-variant-numeric:tabular-nums;">₱${Number(e.amount).toFixed(2)}</td>
            <td><span style="cursor:pointer; color:#FF7272; font-size:11px; font-weight:600;" onclick="deletePersonalItem(${e.id})">Delete</span></td>
          </tr>
        `;
      }).join('')
    : `<tr><td colspan="4" style="text-align:center; padding:24px 12px; color:var(--muted-foreground); font-size:12.5px;">No expenses match "${escapeHtml(currentPersonalExpenseFilter)}".</td></tr>`;

  container.innerHTML = `
    <!-- Category Analytics Dashboard -->
    <div class="personal-expense-analytics">
      <!-- Donut Chart Card -->
      <div class="donut-chart-container">
        <svg class="donut-chart-svg" width="180" height="180" viewBox="0 0 180 180">
          <!-- Background track -->
          <circle cx="90" cy="90" r="65" fill="none" stroke="var(--muted)" stroke-width="22"></circle>
          <!-- Category Segments -->
          ${svgSlices}
        </svg>
        <div class="donut-chart-center-label">
          <div class="donut-chart-center-sub">Total Spent</div>
          <div class="donut-chart-center-val">₱${total.toFixed(2)}</div>
        </div>
      </div>

      <!-- Category Breakdown Legend & Progress Bars -->
      <div class="category-analytics-panel">
        ${topCalloutHtml}
        <div class="category-legend-list">
          ${legendHtml}
        </div>
      </div>
    </div>

    <!-- Category Filter Bar -->
    ${items.length > 0 ? filterChipsHtml : ''}

    <!-- Expense Details Table -->
    <table class="expense-table">
      <thead><tr><th>Item</th><th>Category</th><th>Amount</th><th>Action</th></tr></thead>
      <tbody>
        ${tableRowsHtml}
      </tbody>
    </table>
  `;
}

/* =========================================================
   FINANCIAL & TASK REPORT EXPORTS (EXCEL .XLSX / PDF / CSV)
   ========================================================= */

function _buildSafeExportFilename(prefix, ext) {
  const wsName = (currentGroupDetails && currentGroupDetails.name ? currentGroupDetails.name : 'Workspace')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const dateStamp = new Date().toISOString().slice(0, 10);
  return `GroupSpace_${wsName}_${prefix}_${dateStamp}.${ext}`;
}

function _ensureExportScript(src, isReadyFn) {
  if (isReadyFn()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = Array.from(document.scripts).find(s => s.src === src);
    if (existing) {
      if (isReadyFn()) { resolve(); return; }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load ' + src)), { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load ' + src));
    document.head.appendChild(s);
  });
}

function _triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function _downloadCsvReport(filename, headers, rows) {
  const escapeCsvCell = (val) => {
    const str = String(val == null ? '' : val).replace(/"/g, '""');
    return `"${str}"`;
  };
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map(r => r.map(escapeCsvCell).join(','))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  _triggerBlobDownload(blob, filename);
}

async function _downloadExcelReport({ filename, sheetName = 'Report', reportTitle, kpis = [], headers = [], rows = [], rightAlignCols = [], currencyCols = [], extraSection = null }) {
  try {
    await _ensureExportScript('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js', () => typeof window.ExcelJS !== 'undefined');
  } catch (err) {
    console.warn('ExcelJS failed to load, falling back to CSV:', err);
    _downloadCsvReport(filename.replace(/\.xlsx$/i, '.csv'), headers, rows);
    return false;
  }

  const wsName = currentGroupDetails && currentGroupDetails.name ? currentGroupDetails.name : 'Workspace';
  const generatedAt = new Date().toLocaleString();
  const colCount = Math.max(1, headers.length);

  const wb = new window.ExcelJS.Workbook();
  wb.creator = 'GroupSpace';
  wb.created = new Date();
  const ws = wb.addWorksheet(String(sheetName || 'Report').slice(0, 31), {
    views: [{ state: 'frozen', ySplit: 5 }]
  });

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
  };
  const headerBorder = {
    top: { style: 'thin', color: { argb: 'FF1E3A8A' } },
    left: { style: 'thin', color: { argb: 'FF3B82F6' } },
    bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
    right: { style: 'thin', color: { argb: 'FF3B82F6' } }
  };

  // Row 1: Report Title Banner
  const titleRow = ws.addRow([reportTitle]);
  ws.mergeCells(1, 1, 1, colCount);
  titleRow.height = 28;
  titleRow.getCell(1).font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0F172A' } };
  titleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  titleRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  // Row 2: Workspace & Timestamp Meta
  const metaRow = ws.addRow([`Workspace: ${wsName}   |   Generated: ${generatedAt}`]);
  ws.mergeCells(2, 1, 2, colCount);
  metaRow.height = 20;
  metaRow.getCell(1).font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
  metaRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  // Row 3: KPI Summary Strip
  const kpiSummaryText = kpis.map(k => `${k.label}: ${k.value}`).join('   |   ') || 'Summary';
  const kpiRow = ws.addRow([kpiSummaryText]);
  ws.mergeCells(3, 1, 3, colCount);
  kpiRow.height = 22;
  kpiRow.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF1E3A8A' } };
  kpiRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
  kpiRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  // Row 4: Spacer
  ws.addRow([]);

  // Row 5: Highlighted Table Header
  const headerRowIdx = 5;
  const headerRow = ws.addRow(headers);
  headerRow.height = 26;
  headerRow.eachCell((cell, colNumber) => {
    const zeroIdx = colNumber - 1;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    cell.border = headerBorder;
    cell.alignment = {
      vertical: 'middle',
      horizontal: rightAlignCols.includes(zeroIdx) ? 'right' : 'left'
    };
  });
  ws.autoFilter = {
    from: { row: headerRowIdx, column: 1 },
    to: { row: headerRowIdx, column: colCount }
  };

  // Data Rows (Full Table Grid & Alternating Shading)
  const colMaxLens = headers.map(h => String(h || '').length);
  if (rows.length === 0) {
    const emptyRow = ws.addRow(['No records available.']);
    ws.mergeCells(emptyRow.number, 1, emptyRow.number, colCount);
    emptyRow.height = 24;
    const c = emptyRow.getCell(1);
    c.font = { name: 'Calibri', size: 10.5, italic: true, color: { argb: 'FF64748B' } };
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = thinBorder;
  } else {
    rows.forEach((rowData, rIdx) => {
      const excelRow = ws.addRow(rowData);
      const isAlt = rIdx % 2 === 1;
      let maxTextLenInRow = 0;
      for (let cIdx = 0; cIdx < colCount; cIdx++) {
        const cell = excelRow.getCell(cIdx + 1);
        const val = rowData[cIdx];
        const isCurrency = currencyCols.includes(cIdx) && typeof val === 'number';
        const displayLen = isCurrency ? `₱${val.toFixed(2)}`.length + 2 : String(val == null ? '' : val).length;
        if (displayLen > colMaxLens[cIdx]) colMaxLens[cIdx] = displayLen;
        if (displayLen > maxTextLenInRow) maxTextLenInRow = displayLen;

        cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF0F172A' } };
        if (isAlt) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        cell.border = thinBorder;
        if (isCurrency) {
          cell.numFmt = '"₱"#,##0.00';
        }
        cell.alignment = {
          vertical: 'middle',
          horizontal: rightAlignCols.includes(cIdx) ? 'right' : 'left',
          wrapText: displayLen > 42
        };
      }
      excelRow.height = maxTextLenInRow > 42 ? 32 : 22;
    });
  }

  // Optional Secondary Section (e.g. Simplified Debt Settlement Plan)
  if (extraSection) {
    ws.addRow([]);
    const secTitleRow = ws.addRow([extraSection.title || 'Additional Details']);
    ws.mergeCells(secTitleRow.number, 1, secTitleRow.number, colCount);
    secTitleRow.height = 24;
    secTitleRow.getCell(1).font = { name: 'Calibri', size: 11.5, bold: true, color: { argb: 'FF0F172A' } };
    secTitleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    secTitleRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    if (!extraSection.rows || extraSection.rows.length === 0) {
      const okRow = ws.addRow([extraSection.emptyMessage || 'None.']);
      ws.mergeCells(okRow.number, 1, okRow.number, colCount);
      okRow.height = 22;
      okRow.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF047857' } };
      okRow.getCell(1).border = thinBorder;
      okRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    } else {
      const subHeaders = extraSection.headers || [];
      const subRightCols = extraSection.rightAlignCols || [];
      const subCurrencyCols = extraSection.currencyCols || [];
      const subHdrRow = ws.addRow(subHeaders);
      subHdrRow.height = 24;
      subHeaders.forEach((sh, cIdx) => {
        if (String(sh || '').length > (colMaxLens[cIdx] || 0)) colMaxLens[cIdx] = String(sh).length;
        const cell = subHdrRow.getCell(cIdx + 1);
        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
        cell.border = thinBorder;
        cell.alignment = { vertical: 'middle', horizontal: subRightCols.includes(cIdx) ? 'right' : 'left' };
      });
      extraSection.rows.forEach((sRow, sIdx) => {
        const er = ws.addRow(sRow);
        er.height = 22;
        sRow.forEach((val, cIdx) => {
          const isCurr = subCurrencyCols.includes(cIdx) && typeof val === 'number';
          const dispLen = isCurr ? `₱${val.toFixed(2)}`.length + 2 : String(val == null ? '' : val).length;
          if (dispLen > (colMaxLens[cIdx] || 0)) colMaxLens[cIdx] = dispLen;
          const cell = er.getCell(cIdx + 1);
          cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF0F172A' } };
          if (sIdx % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
          cell.border = thinBorder;
          if (isCurr) cell.numFmt = '"₱"#,##0.00';
          cell.alignment = { vertical: 'middle', horizontal: subRightCols.includes(cIdx) ? 'right' : 'left' };
        });
      });
    }
  }

  // Auto-fit column widths based on table header and body data
  for (let i = 0; i < colCount; i++) {
    ws.getColumn(i + 1).width = Math.min(48, Math.max((colMaxLens[i] || 10) + 5, 13));
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  _triggerBlobDownload(blob, filename);
  return true;
}

async function _downloadPdfReport({ filename, reportTitle, kpis = [], headers = [], rows = [], rightAlignCols = [], columnStyles = {}, extraTable = null }) {
  const wsName = currentGroupDetails && currentGroupDetails.name ? currentGroupDetails.name : 'Workspace';
  const generatedAt = new Date().toLocaleString();
  // jsPDF built-in Helvetica lacks the peso sign glyph; use clean ASCII 'PHP '
  const pdfSafe = (v) => String(v == null ? '' : v).replace(/₱/g, 'PHP ');

  await _ensureExportScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', () => Boolean(window.jspdf && window.jspdf.jsPDF));
  await _ensureExportScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js', () => Boolean(window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && typeof window.jspdf.jsPDF.API.autoTable === 'function'));

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const usableW = pageW - marginX * 2;

  // Top Header Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(37, 99, 235);
  doc.text('GROUPSPACE WORKSPACE REPORT', marginX, 15);

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe(reportTitle), marginX, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Workspace: ${pdfSafe(wsName)}`, marginX, 27.5);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${pdfSafe(generatedAt)}`, pageW - marginX, 27.5, { align: 'right' });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(marginX, 30.5, pageW - marginX, 30.5);

  // KPI Cards Strip
  let tableStartY = 35;
  if (kpis.length > 0) {
    const gap = 4;
    const cardW = (usableW - gap * (kpis.length - 1)) / kpis.length;
    const cardH = 15;
    kpis.forEach((k, idx) => {
      const x = marginX + idx * (cardW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, tableStartY, cardW, cardH, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe(k.label).toUpperCase(), x + 3, tableStartY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(pdfSafe(k.value), x + 3, tableStartY + 11.5);
    });
    tableStartY += cardH + 6;
  }

  // Main Formatted AutoTable
  const safeHeaders = headers.map(pdfSafe);
  const safeRows = rows.length > 0
    ? rows.map(r => r.map(pdfSafe))
    : [[{ content: 'No records available.', colSpan: headers.length, styles: { halign: 'center', textColor: [100, 116, 139], fontStyle: 'italic' } }]];

  const mergedColStyles = Object.assign({}, columnStyles);
  rightAlignCols.forEach(idx => {
    mergedColStyles[idx] = Object.assign({}, mergedColStyles[idx], { halign: 'right' });
  });

  doc.autoTable({
    startY: tableStartY,
    margin: { left: marginX, right: marginX },
    tableWidth: usableW,
    head: [safeHeaders],
    body: safeRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.8,
      cellPadding: { top: 2.8, right: 3, bottom: 2.8, left: 3 },
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      overflow: 'linebreak',
      valign: 'middle'
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      lineColor: [30, 58, 138]
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: mergedColStyles,
    didParseCell(data) {
      if (data.section === 'head' && rightAlignCols.includes(data.column.index)) {
        data.cell.styles.halign = 'right';
      }
    }
  });

  // Optional Secondary Table (Simplified Debt Settlement Plan)
  if (extraTable) {
    let nextY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : tableStartY) + 9;
    if (nextY > pageH - 35) {
      doc.addPage();
      nextY = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe(extraTable.title || 'Summary'), marginX, nextY);

    if (!extraTable.rows || extraTable.rows.length === 0) {
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(167, 243, 208);
      doc.roundedRect(marginX, nextY + 3, usableW, 10, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(4, 120, 87);
      doc.text(pdfSafe(extraTable.emptyMessage || 'None.'), marginX + 4, nextY + 9.5);
    } else {
      const subRight = extraTable.rightAlignCols || [];
      const subColStyles = {};
      subRight.forEach(idx => { subColStyles[idx] = { halign: 'right' }; });
      doc.autoTable({
        startY: nextY + 3,
        margin: { left: marginX, right: marginX },
        tableWidth: usableW,
        head: [(extraTable.headers || []).map(pdfSafe)],
        body: extraTable.rows.map(r => r.map(pdfSafe)),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.8,
          cellPadding: { top: 2.6, right: 3, bottom: 2.6, left: 3 },
          textColor: [15, 23, 42],
          lineColor: [203, 213, 225],
          lineWidth: 0.25,
          overflow: 'linebreak',
          valign: 'middle'
        },
        headStyles: {
          fillColor: [51, 65, 85],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        columnStyles: subColStyles,
        didParseCell(data) {
          if (data.section === 'head' && subRight.includes(data.column.index)) {
            data.cell.styles.halign = 'right';
          }
        }
      });
    }
  }

  // Page numbers footer
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${i} of ${totalPages}`, pageW - marginX, pageH - 8, { align: 'right' });
  }

  doc.save(filename);
}

async function exportTasksReport(format = 'excel') {
  try {
    if (!Array.isArray(window.currentTasks)) {
      await loadTasks();
    }
    const tasks = Array.isArray(window.currentTasks) ? window.currentTasks : [];
    const formatStatus = (s) => {
      const key = String(s || 'TODO').toUpperCase();
      if (key === 'PENDING_APPROVAL') return 'Awaiting Approval';
      if (key === 'IN_PROGRESS') return 'In Progress';
      if (key === 'DONE') return 'Done';
      return 'To Do';
    };

    const headers = ['Task Title', 'Status', 'Priority', 'Assignee', 'Due Date', 'Blocked / Flagged'];
    const rows = tasks.map(t => [
      t.title || 'Untitled Task',
      formatStatus(t.status),
      String(t.priority || 'MEDIUM').toUpperCase(),
      t.assignee_name || 'Unassigned',
      t.due_date ? formatDate(t.due_date) : 'No due date',
      t.is_flagged ? `Blocked (${t.flag_reason || 'Needs assist'})` : 'Clear'
    ]);

    const counts = {
      todo: tasks.filter(t => String(t.status || 'TODO').toUpperCase() === 'TODO').length,
      inProgress: tasks.filter(t => String(t.status || '').toUpperCase() === 'IN_PROGRESS').length,
      pending: tasks.filter(t => String(t.status || '').toUpperCase() === 'PENDING_APPROVAL').length,
      done: tasks.filter(t => String(t.status || '').toUpperCase() === 'DONE').length
    };
    const kpis = [
      { label: 'Total Tasks', value: String(tasks.length) },
      { label: 'To Do / In Progress', value: `${counts.todo} / ${counts.inProgress}` },
      { label: 'Awaiting Approval', value: String(counts.pending) },
      { label: 'Approved Done', value: String(counts.done) }
    ];

    const fmt = String(format).toLowerCase();
    if (fmt === 'csv') {
      const filename = _buildSafeExportFilename('Task_Board_Report', 'csv');
      _downloadCsvReport(filename, headers, rows);
      showToast('Task report exported as CSV.', 'success');
      return;
    }

    if (fmt === 'excel' || fmt === 'xlsx') {
      const filename = _buildSafeExportFilename('Task_Board_Report', 'xlsx');
      showToast('Generating formatted Task Board Excel report...', 'info');
      const usedExcel = await _downloadExcelReport({
        filename,
        sheetName: 'Task Board',
        reportTitle: 'Kanban Task Board Summary',
        kpis,
        headers,
        rows
      });
      showToast(usedExcel ? 'Task Board Excel (.xlsx) downloaded.' : 'Exported Task Board report as CSV fallback.', 'success');
      return;
    }

    const filename = _buildSafeExportFilename('Task_Board_Report', 'pdf');
    showToast('Generating Task Board PDF report...', 'info');
    await _downloadPdfReport({
      filename,
      reportTitle: 'Kanban Task Board Summary',
      kpis,
      headers,
      rows,
      columnStyles: {
        1: { cellWidth: 28 },
        2: { cellWidth: 20 },
        4: { cellWidth: 24 }
      }
    });
    showToast('Task Board PDF report downloaded.', 'success');
  } catch (err) {
    showToast('Failed to export task report: ' + err.message, 'error');
  }
}

async function exportExpensesReport(format = 'excel') {
  try {
    if (!Array.isArray(window.currentExpenses) || !window.currentExpenseSummary) {
      await loadExpenses();
    }
    const expenses = Array.isArray(window.currentExpenses) ? window.currentExpenses : [];
    const summary = window.currentExpenseSummary || { totalSpent: 0, settlements: [] };
    const settlements = Array.isArray(summary.settlements) ? summary.settlements : [];

    const formatSplit = (e) => {
      if (e.category === 'Settlement') return 'Settlement';
      if (e.split_type === 'SUBSET') return `Selected (${e.splits ? e.splits.length : 0})`;
      if (e.split_type === 'EXACT') return 'Exact Split';
      if (e.split_type === 'PERCENT') return 'Percentage';
      if (e.split_type === 'SHARES') return 'Shares';
      return 'Equal Split';
    };

    const headers = ['Date', 'Description', 'Category', 'Paid By', 'Split Mode', 'Amount (PHP)'];
    const kpis = [
      { label: 'Total Expenditure', value: `₱${Number(summary.totalSpent || 0).toFixed(2)}` },
      { label: 'Ledger Entries', value: String(expenses.length) },
      { label: 'Active Settlements', value: String(settlements.length) }
    ];

    const fmt = String(format).toLowerCase();
    if (fmt === 'csv') {
      const csvRows = expenses.map(e => [
        e.date || '',
        e.title || '',
        e.category || 'General',
        e.payer_name || '',
        formatSplit(e),
        `₱${Number(e.amount || 0).toFixed(2)}`
      ]);
      const filename = _buildSafeExportFilename('Expense_Ledger_Report', 'csv');
      _downloadCsvReport(filename, headers, csvRows);
      showToast('Expense ledger exported as CSV.', 'success');
      return;
    }

    if (fmt === 'excel' || fmt === 'xlsx') {
      const excelRows = expenses.map(e => [
        e.date || '',
        e.title || '',
        e.category || 'General',
        e.payer_name || '',
        formatSplit(e),
        Number(e.amount || 0)
      ]);
      const filename = _buildSafeExportFilename('Expense_Ledger_Report', 'xlsx');
      showToast('Generating formatted Expense Ledger Excel report...', 'info');
      const usedExcel = await _downloadExcelReport({
        filename,
        sheetName: 'Expense Ledger',
        reportTitle: 'Expense Ledger & Settlement Report',
        kpis,
        headers,
        rows: excelRows,
        rightAlignCols: [5],
        currencyCols: [5],
        extraSection: {
          title: 'Simplified Debt Settlement Plan',
          emptyMessage: 'All balances settled — no pending transfers required.',
          headers: ['Debtor (Pays)', 'Creditor (Receives)', 'Settlement Amount'],
          rightAlignCols: [2],
          currencyCols: [2],
          rows: settlements.map(s => [s.fromName || '', s.toName || '', Number(s.amount || 0)])
        }
      });
      showToast(usedExcel ? 'Expense Ledger Excel (.xlsx) downloaded.' : 'Exported Expense Ledger as CSV fallback.', 'success');
      return;
    }

    const pdfRows = expenses.map(e => [
      e.date || '',
      e.title || '',
      e.category || 'General',
      e.payer_name || '',
      formatSplit(e),
      `PHP ${Number(e.amount || 0).toFixed(2)}`
    ]);

    const filename = _buildSafeExportFilename('Expense_Ledger_Report', 'pdf');
    showToast('Generating Expense Ledger PDF report...', 'info');
    await _downloadPdfReport({
      filename,
      reportTitle: 'Expense Ledger & Settlement Report',
      kpis,
      headers,
      rows: pdfRows,
      rightAlignCols: [5],
      columnStyles: {
        0: { cellWidth: 23 },
        2: { cellWidth: 24 },
        4: { cellWidth: 24 },
        5: { cellWidth: 28, halign: 'right' }
      },
      extraTable: {
        title: 'Simplified Debt Settlement Plan',
        emptyMessage: 'All balances settled - no pending transfers required.',
        headers: ['Debtor (Pays)', 'Creditor (Receives)', 'Amount (PHP)'],
        rightAlignCols: [2],
        rows: settlements.map(s => [s.fromName || '', s.toName || '', `PHP ${Number(s.amount || 0).toFixed(2)}`])
      }
    });
    showToast('Expense Ledger PDF report downloaded.', 'success');
  } catch (err) {
    showToast('Failed to export expense report: ' + err.message, 'error');
  }
}

window.exportTasksReport = exportTasksReport;
window.exportExpensesReport = exportExpensesReport;
