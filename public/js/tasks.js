/**
 * GroupSpace — Tasks & Kanban Client Module (tasks.js)
 * 
 * Features:
 * 1. Streamlined 2-line minimalist Kanban task card
 * 2. Full Task Details Modal (descriptions, blockers, leader notes, peer comments/offers)
 * 3. Leader "Pending Approval" backlog badge
 * 4. Peer assistance workflow & blocker flagging
 */

'use strict';

/**
 * Resolves current user and task context for role-based actions.
 * Evaluates currentUser.id, task.assigned_to, and currentUser.role.
 */
function formatTaskAssigneesDisplay(task) {
  const assignees = Array.isArray(task.assignees) ? task.assignees : [];
  if (assignees.length === 0) {
    return task.assignee_name || 'Unassigned';
  }
  const totalMembers = (typeof currentGroupDetails !== 'undefined' && currentGroupDetails && Array.isArray(currentGroupDetails.members))
    ? currentGroupDetails.members.length
    : 0;
  if (totalMembers > 1 && assignees.length >= totalMembers) {
    return `All Members (${assignees.length})`;
  }
  if (assignees.length === 1) {
    return assignees[0].full_name || task.assignee_name || 'Unassigned';
  }
  if (assignees.length === 2) {
    return assignees.map(a => a.full_name).join(', ');
  }
  return `${assignees[0].full_name}, ${assignees[1].full_name} +${assignees.length - 2}`;
}

function resolveTaskRoleContext(task) {
  // Normalize task.assigned_to and task.assignees
  const assignedTo = (task.assigned_to !== undefined && task.assigned_to !== null)
    ? Number(task.assigned_to)
    : (task.assigned_to_user_id ? Number(task.assigned_to_user_id) : null);
  task.assigned_to = assignedTo;

  const assignees = Array.isArray(task.assignees) ? task.assignees : [];

  // Resolve currentUser and ensure role property
  const user = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : { id: null, role: null };
  const userRole = (user.role || (typeof currentGroupDetails !== 'undefined' && currentGroupDetails?.role) || 'member').toLowerCase();
  user.role = userRole;

  const currentUserId = user.id ? Number(user.id) : null;
  const isAssigned = Boolean(
    currentUserId && (
      (assignedTo && currentUserId === assignedTo) ||
      assignees.some(a => Number(a.user_id) === currentUserId)
    )
  );
  const isLeader = user.role === 'leader' || user.role === 'co_leader';
  const hasAssignee = Boolean(assignedTo || assignees.length > 0);
  const isTeammateTask = Boolean(hasAssignee && !isAssigned);

  return {
    currentUser: user,
    currentUserId,
    assignedTo,
    isAssigned,
    isLeader,
    isTeammateTask
  };
}

/**
 * Render a streamlined 2-line minimalist Kanban task card
 * LINE 1: Bold Task Title (truncated with ellipsis if too long)
 * LINE 2: ONLY the assigned member's name (subtle gray: font-size: 0.8rem; color: #94a3b8;)
 * ROLE ACTIONS:
 *   - Assigned Members (currentUser.id === task.assigned_to): "Start Task"
 *   - Leaders (currentUser.role === 'leader' and currentUser.id !== task.assigned_to): "Follow Up"
 * Clicking anywhere opens the complete Task Details Modal.
 */
function renderKanbanCard(task) {
  const card = document.createElement('div');
  const statusClass = task.status === 'PENDING_APPROVAL' ? 'pending-approval' : task.status === 'DONE' ? 'done' : '';
  card.className = `kanban-card ${statusClass}`.trim();
  card.setAttribute('data-task-id', task.id);
  card.onclick = () => openTaskDetailsModal(task.id);
  card.style.cssText = 'cursor:pointer; padding:12px 14px; border:1px solid var(--border); border-radius:8px; background:var(--card, #ffffff); transition:box-shadow 0.15s ease, transform 0.15s ease;';

  // LINE 1: Bold Task Title
  const titleEl = document.createElement('div');
  titleEl.className = 'kanban-card-title';
  titleEl.style.cssText = 'font-weight:700; font-size:0.92rem; color:var(--text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.35; margin-bottom:4px;';
  titleEl.textContent = task.title || 'Untitled Task';
  titleEl.title = task.title || '';

  // LINE 2: ONLY assigned member's name (Clickable for Quick PM)
  const assigneeEl = document.createElement('div');
  assigneeEl.className = 'kanban-card-assignee';
  assigneeEl.style.cssText = 'font-size:0.8rem; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2;';
  const assigneeDisplay = formatTaskAssigneesDisplay(task);
  assigneeEl.textContent = assigneeDisplay;
  const assigneesList = Array.isArray(task.assignees) ? task.assignees : [];
  if (assigneesList.length > 1) {
    assigneeEl.title = assigneesList.map(a => a.full_name).join(', ');
  } else if (task.assigned_to) {
    assigneeEl.style.cursor = 'pointer';
    assigneeEl.title = `Direct Message ${task.assignee_name || 'Assignee'}`;
    assigneeEl.onclick = (e) => {
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      if (typeof openDirectMessageDrawer === 'function') {
        openDirectMessageDrawer(task.assigned_to, task.assignee_name || 'Teammate');
      }
    };
  }

  card.appendChild(titleEl);
  card.appendChild(assigneeEl);

  // Role-based action buttons evaluated on currentUser.id, task.assigned_to, and currentUser.role
  const { currentUserId, assignedTo, isAssigned, isLeader } = resolveTaskRoleContext(task);

  if (task.status === 'TODO') {
    if (isAssigned) {
      // FOR ASSIGNED MEMBERS: primary action button "Start Task"
      const startBtn = document.createElement('button');
      startBtn.type = 'button';
      startBtn.className = 'btn-green btn-start-task';
      startBtn.style.cssText = 'margin-top:8px; padding:4px 10px; font-size:11px; font-weight:600; border-radius:6px; cursor:pointer; width:100%; text-align:center; display:block;';
      startBtn.textContent = 'Start Task';
      startBtn.onclick = (e) => {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (typeof updateTaskStatus === 'function') {
          updateTaskStatus(task.id, 'IN_PROGRESS');
        }
      };
      card.appendChild(startBtn);
    }
  } else if (task.status === 'PENDING_APPROVAL') {
    if (isLeader) {
      const reviewBtn = document.createElement('button');
      reviewBtn.type = 'button';
      reviewBtn.className = 'btn-green btn-review-approve';
      reviewBtn.style.cssText = 'margin-top:8px; padding:4px 10px; font-size:11px; font-weight:600; border-radius:6px; cursor:pointer; width:100%; text-align:center; display:block;';
      reviewBtn.textContent = 'Review & Approve';
      reviewBtn.onclick = (e) => {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (typeof openReviewModal === 'function') {
          openReviewModal(task.id, task.title);
        }
      };
      card.appendChild(reviewBtn);
    } else {
      const statusNote = document.createElement('div');
      statusNote.style.cssText = 'margin-top:8px; font-size:11px; color:var(--warning, #f59e0b); font-weight:600; text-align:center;';
      statusNote.textContent = '⏳ Awaiting Leader Review';
      card.appendChild(statusNote);
    }
  }

  return card;
}

/**
 * Opens the complete Task Details Modal showing descriptions, blockers, and comments.
 */
async function openTaskDetailsModal(taskId) {
  const modal = document.getElementById('taskDetailsModal');
  if (!modal) return;

  let task = null;
  if (Array.isArray(window.currentTasks)) {
    task = window.currentTasks.find(t => Number(t.id) === Number(taskId));
  }
  if (!task && ((typeof currentGroupId !== 'undefined' && currentGroupId) || (typeof calendarGroupId !== 'undefined' && calendarGroupId))) {
    const activeGid = (typeof currentGroupId !== 'undefined' && currentGroupId) ? currentGroupId : calendarGroupId;
    try {
      const res = await apiFetch(`/api/tasks?groupId=${activeGid}`);
      if (res && res.data) {
        window.currentTasks = res.data;
        task = window.currentTasks.find(t => Number(t.id) === Number(taskId));
      }
    } catch (e) {
      console.error('[Tasks] Failed to fetch task for details modal:', e);
    }
  }

  if (!task) {
    if (typeof showToast === 'function') showToast('Task details could not be found.', 'error');
    return;
  }

  const { currentUserId, assignedTo, currentUser: user, isAssigned, isLeader } = resolveTaskRoleContext(task);
  const isAssignee = isAssigned;
  const isCreator = currentUserId && Number(task.created_by_user_id) === Number(currentUserId);

  // Set modal header elements
  const priorityEl = document.getElementById('taskDetailsPriority');
  if (priorityEl) {
    const priority = (task.priority || 'MEDIUM').toUpperCase();
    priorityEl.textContent = priority;
    priorityEl.className = `task-tag tag-${priority.toLowerCase()}`;
  }

  const statusEl = document.getElementById('taskDetailsStatus');
  if (statusEl) {
    const statusText = (task.status || 'TODO').replace(/_/g, ' ');
    statusEl.textContent = statusText;
  }

  const titleEl = document.getElementById('taskDetailsTitle');
  if (titleEl) {
    titleEl.textContent = task.title || 'Untitled Task';
  }

  const bodyEl = document.getElementById('taskDetailsBody');
  if (!bodyEl) return;

  // Fetch helper assist offers / comments
  let assistOffers = [];
  try {
    const assistRes = await apiFetch(`/api/groups/${currentGroupId}/tasks/${task.id}/assist`);
    assistOffers = Array.isArray(assistRes.data) ? assistRes.data : [];
  } catch (e) {
    assistOffers = [];
  }

  // Determine available workflow action buttons (evaluates currentUser.id, task.assigned_to, currentUser.role)
  // 24-hour follow-up cooldown check
  const isFollowUpCooldown = Boolean(
    task.last_followed_up_at &&
    (Date.now() - new Date(task.last_followed_up_at).getTime() < 24 * 60 * 60 * 1000)
  );

  function getFollowUpButtonHtml() {
    if (!isLeader || !assignedTo || currentUserId === assignedTo) {
      return '';
    }
    if (isFollowUpCooldown) {
      return `<button type="button" class="btn-outline btn-follow-up" data-task-id="${task.id}" disabled style="padding:7px 16px; font-size:12px; font-weight:600; color:var(--gray); border:1px solid var(--border); opacity:0.65; cursor:not-allowed;" title="Follow-up already sent in the last 24 hours">Followed Up Today ✓</button>`;
    }
    return `<button type="button" class="btn-outline btn-follow-up" data-task-id="${task.id}" style="padding:7px 16px; font-size:12px; font-weight:600; color:var(--primary); border:1px solid var(--border);" onclick="event.preventDefault(); followUpOnTask(${task.id}, '${escapeHtml(task.title).replace(/'/g, "\\'")}', this, event)">Follow Up</button>`;
  }

  let actionsHtml = '';
  if (task.status === 'TODO') {
    if (isAssigned) {
      // FOR ASSIGNED MEMBERS (currentUser.id === task.assigned_to): primary action button "Start Task"
      actionsHtml += `<button type="button" class="btn-green btn-start-task" style="padding:7px 16px; font-size:12px; font-weight:600;" onclick="event.preventDefault(); updateTaskStatusAndClose(${task.id}, 'IN_PROGRESS', event)">Start Task</button>`;
    } else {
      actionsHtml += getFollowUpButtonHtml();
    }
  } else if (task.status === 'IN_PROGRESS') {
    if (isAssigned) {
      actionsHtml += `<button type="button" class="btn-green" style="padding:7px 16px; font-size:12px; font-weight:600;" onclick="event.preventDefault(); updateTaskStatusAndClose(${task.id}, 'PENDING_APPROVAL', event)">Submit for Review</button>`;
    } else {
      actionsHtml += getFollowUpButtonHtml();
    }
  } else if (task.status === 'PENDING_APPROVAL') {
    if (isLeader) {
      actionsHtml += `<button type="button" class="btn-green" style="padding:7px 16px; font-size:12px; font-weight:600;" onclick="event.preventDefault(); closeModal('taskDetailsModal'); openReviewModal(${task.id}, '${escapeHtml(task.title).replace(/'/g, "\\'")}')">Review & Approve</button>`;
      actionsHtml += getFollowUpButtonHtml();
    } else {
      actionsHtml += `<span style="font-size:12px; color:var(--warning); font-weight:600;">⏳ Awaiting Leader Review</span>`;
    }
  } else if (task.status !== 'DONE') {
    actionsHtml += getFollowUpButtonHtml();
  }

  if (isCreator || isLeader) {
    actionsHtml += `<button type="button" class="btn-outline" style="padding:7px 14px; font-size:12px; color:#ef4444; border-color:rgba(239,68,68,0.4);" onclick="event.preventDefault(); deleteTaskAndClose(${task.id}, event)">Delete Task</button>`;
  }

  bodyEl.innerHTML = `
    <!-- Assignee & Due Date Meta -->
    <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 14px; background:var(--muted, #f8fafc); border:1px solid var(--border); border-radius:8px; font-size:13px; gap:12px; flex-wrap:wrap;">
      <div>
        <span style="color:var(--gray); font-size:11px; text-transform:uppercase; font-weight:600; display:block; margin-bottom:2px;">Assignee(s)</span>
        <strong style="color:var(--text); font-size:13.5px;">${escapeHtml((Array.isArray(task.assignees) && task.assignees.length > 0) ? task.assignees.map(a => a.full_name).join(', ') : (task.assignee_name || 'Unassigned'))}</strong>
      </div>
      <div style="text-align:right;">
        <span style="color:var(--gray); font-size:11px; text-transform:uppercase; font-weight:600; display:block; margin-bottom:2px;">Estimated Deadline</span>
        <strong style="color:var(--text); font-size:13.5px;">${(task.estimated_due_date || task.due_date) ? (typeof formatDate === 'function' ? formatDate(task.estimated_due_date || task.due_date) : new Date(task.estimated_due_date || task.due_date).toLocaleDateString()) : 'No deadline set'}</strong>
      </div>
    </div>

    <!-- Description -->
    <div>
      <div style="font-size:11px; font-weight:700; color:var(--gray); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">Description</div>
      <div style="font-size:13.5px; color:var(--text); line-height:1.6; white-space:pre-wrap; background:var(--card, #fff); border:1px solid var(--border); border-radius:8px; padding:12px 14px;">${escapeHtml(task.description || 'No description provided.')}</div>
    </div>

    <!-- Blockers & Assistance -->
    <div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <div style="font-size:11px; font-weight:700; color:var(--gray); text-transform:uppercase; letter-spacing:0.5px;">Blockers & Assistance</div>
        ${isAssignee ? `
          <button type="button" class="btn-outline" style="padding:3px 10px; font-size:11px; border-radius:6px; color:${task.is_flagged ? '#10b981' : '#ef4444'}; border-color:${task.is_flagged ? '#10b981' : 'rgba(239,68,68,0.4)'}; cursor:pointer;" onclick="event.preventDefault(); toggleTaskFlagDetails(${task.id}, ${Boolean(task.is_flagged)}, event)">
            ${task.is_flagged ? 'Clear Help Flag' : 'Flag for Help'}
          </button>
        ` : (task.is_flagged ? `
          <button type="button" class="btn-outline" style="padding:3px 10px; font-size:11px; border-radius:6px; color:var(--primary); border-color:var(--primary); cursor:pointer;" onclick="event.preventDefault(); offerTaskHelpDetails(${task.id}, event)">
            Offer Help
          </button>
        ` : '')}
      </div>
      ${task.is_flagged ? `
        <div style="background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.3); border-radius:8px; padding:10px 14px;">
          <div style="font-size:12px; font-weight:700; color:#ef4444; margin-bottom:2px;">Blocker Reported</div>
          <p style="margin:0; font-size:13px; color:var(--text);">${escapeHtml(task.flagged_reason || 'Help requested by assignee')}</p>
        </div>
      ` : `
        <div style="font-size:12px; color:var(--gray); padding:4px 0;">No active blockers reported on this task.</div>
      `}
    </div>

    <!-- Leader Review Notes -->
    ${task.approval_notes ? `
      <div>
        <div style="font-size:11px; font-weight:700; color:var(--gray); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">Leader Review Notes</div>
        <div style="background:rgba(79,70,229,0.06); border-left:3px solid var(--primary); border-radius:6px; padding:10px 14px; font-size:13px; color:var(--text);">
          ${escapeHtml(task.approval_notes)}
        </div>
      </div>
    ` : ''}

    <!-- Comments & Help Offers -->
    <div>
      <div style="font-size:11px; font-weight:700; color:var(--gray); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">Comments & Help Offers (${assistOffers.length})</div>
      <div style="display:flex; flex-direction:column; gap:8px; max-height:160px; overflow-y:auto;">
        ${assistOffers.length === 0 ? `
          <div style="font-size:12px; color:var(--gray); padding:4px 0;">No comments or volunteer offers on this task yet.</div>
        ` : assistOffers.map(o => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; background:var(--muted, #f8fafc); border:1px solid var(--border); border-radius:6px; font-size:12px;">
            <div>
              <strong>${escapeHtml(o.helper_name || 'Teammate')}:</strong>
              <span style="color:var(--text); margin-left:4px;">${escapeHtml(o.message || 'Offered help')}</span>
              <span style="font-size:10px; color:var(--gray); margin-left:6px;">(${o.status})</span>
            </div>
            ${(isAssignee || isLeader) && o.status === 'offered' ? `
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn-green" style="padding:2px 8px; font-size:10px;" onclick="event.preventDefault(); respondAssistOffer(${task.id}, ${o.user_id}, 'accepted', event)">Accept</button>
                <button type="button" class="btn-outline" style="padding:2px 8px; font-size:10px;" onclick="event.preventDefault(); respondAssistOffer(${task.id}, ${o.user_id}, 'declined', event)">Decline</button>
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>

    <!-- Actions Footer -->
    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border); padding-top:14px; margin-top:6px; gap:8px; flex-wrap:wrap;">
      <div style="display:flex; gap:8px; align-items:center;">
        ${actionsHtml}
      </div>
      <button type="button" class="btn-outline" style="padding:7px 16px; font-size:12px;" onclick="event.preventDefault(); closeModal('taskDetailsModal')">Close</button>
    </div>
  `;

  if (typeof openModal === 'function') {
    openModal('taskDetailsModal');
  }
}

/**
 * Task Details Modal workflow helpers
 */
async function updateTaskStatusAndClose(taskId, status, event = null) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  if (typeof closeModal === 'function') closeModal('taskDetailsModal');
  if (typeof updateTaskStatus === 'function') {
    await updateTaskStatus(taskId, status);
  }
}

async function deleteTaskAndClose(taskId, event = null) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  if (typeof closeModal === 'function') closeModal('taskDetailsModal');
  if (typeof deleteTask === 'function') {
    await deleteTask(taskId, event);
  }
}

async function toggleTaskFlagDetails(taskId, currentlyFlagged, event = null) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  await toggleTaskFlag(taskId, currentlyFlagged);
  if (typeof openTaskDetailsModal === 'function') {
    openTaskDetailsModal(taskId);
  }
}

async function offerTaskHelpDetails(taskId, event = null) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  await offerTaskHelp(taskId);
  if (typeof openTaskDetailsModal === 'function') {
    openTaskDetailsModal(taskId);
  }
}

async function respondAssistOffer(taskId, helperId, status, event = null) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  try {
    const activeGroupId = typeof currentGroupId !== 'undefined' ? currentGroupId : null;
    if (!activeGroupId) return;

    const decision = status === 'accepted' ? 'accept' : status === 'declined' ? 'decline' : status;
    await apiFetch(`/api/groups/${activeGroupId}/tasks/${taskId}/assist/${helperId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, decision })
    });
    if (typeof showToast === 'function') showToast(`Help offer ${status}.`, 'success');
    openTaskDetailsModal(taskId);
  } catch (err) {
    console.error('Failed to respond to assist offer:', err);
    if (typeof showToast === 'function') showToast(err.message || 'Error updating offer', 'error');
  }
}

/**
 * Toggle task flagged status (Assignee only)
 */
async function toggleTaskFlag(taskId, currentlyFlagged) {
  try {
    const activeGroupId = typeof currentGroupId !== 'undefined' ? currentGroupId : null;
    if (!activeGroupId) return;

    let task = Array.isArray(window.currentTasks) ? window.currentTasks.find(t => Number(t.id) === Number(taskId)) : null;
    if (task) {
      const { isAssigned } = resolveTaskRoleContext(task);
      if (!isAssigned) {
        if (typeof showToast === 'function') showToast('Only the assigned member can report a blocker or flag this task for help.', 'error');
        return;
      }
    }

    if (currentlyFlagged) {
      await apiFetch(`/api/groups/${activeGroupId}/tasks/${taskId}/unflag`, {
        method: 'PATCH'
      });
      if (typeof showToast === 'function') showToast('Task flag cleared.', 'success');
    } else {
      const reason = window.gsPrompt ? await window.gsPrompt('What is blocking this task or what help do you need?', 'Need assistance on implementation', { title: 'Flag Task for Help' }) : prompt('What is blocking this task or what help do you need?', 'Need assistance on implementation');
      if (reason === null) return;

      await apiFetch(`/api/groups/${activeGroupId}/tasks/${taskId}/flag`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: reason || 'Help needed' })
      });
      if (typeof showToast === 'function') showToast('Task flagged for peer help!', 'success');
    }

    if (typeof loadTasks === 'function') await loadTasks();
  } catch (err) {
    console.error('Failed to toggle task flag:', err);
    if (typeof showToast === 'function') showToast(err.message || 'Error updating task flag', 'error');
  }
}

/**
 * Offer peer help on a flagged task
 */
async function offerTaskHelp(taskId) {
  try {
    const activeGroupId = typeof currentGroupId !== 'undefined' ? currentGroupId : null;
    if (!activeGroupId) return;

    const message = window.gsPrompt ? await window.gsPrompt('Leave a brief note on how you can assist (optional):', 'I can help review or pair program!', { title: 'Offer Assistance' }) : prompt('Leave a brief note on how you can assist (optional):', 'I can help review or pair program!');
    if (message === null) return;

    await apiFetch(`/api/groups/${activeGroupId}/tasks/${taskId}/assist`, {
      method: 'POST',
      body: JSON.stringify({ message })
    });

    if (typeof showToast === 'function') showToast('Help offer submitted to assignee!', 'success');
    if (typeof loadTasks === 'function') await loadTasks();
  } catch (err) {
    console.error('Failed to offer help:', err);
    if (typeof showToast === 'function') showToast(err.message || 'Error submitting help offer', 'error');
  }
}

/**
 * Update the Leader "Pending Approval" Backlog Badge
 */
function updateLeaderBacklogBadge(pendingCount, isLeader) {
  const tabBtn = document.querySelector('#sidebarMenu li[onclick*="tasks"], button[onclick*="tab-tasks"]');
  if (tabBtn) {
    let badge = tabBtn.querySelector('.pending-backlog-badge');
    if (isLeader && pendingCount > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'pending-backlog-badge';
        badge.style.cssText = 'background:var(--warning); color:#111; font-size:10px; font-weight:800; padding:1px 6px; border-radius:10px; margin-left:6px;';
        tabBtn.appendChild(badge);
      }
      badge.textContent = `${pendingCount} review`;
    } else if (badge) {
      badge.remove();
    }
  }

  const colBadge = document.getElementById('count-pending_approval');
  if (colBadge) {
    colBadge.textContent = pendingCount;
    if (isLeader && pendingCount > 0) {
      colBadge.style.background = 'rgba(255,193,7,.25)';
      colBadge.style.padding = '2px 8px';
      colBadge.style.borderRadius = '8px';
    }
  }
}

/**
 * Send a follow-up ping on a task to the assigned member's Personal Feed drawer.
 * Provides immediate visual feedback ("Follow-Up Sent ✓" for 2 seconds before reverting)
 * and dispatches the notification without refreshing or breaking the DOM.
 * Route: POST /api/tasks/:taskId/follow-up
 */
async function followUpOnTask(taskId, taskTitle, btnEl = null, event = null) {
  if (event && typeof event.preventDefault === 'function') {
    event.preventDefault();
    if (typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
  }

  // Collect all matching Follow Up buttons for this task in the DOM
  const targetButtons = new Set();
  if (btnEl && btnEl.nodeType === 1) {
    targetButtons.add(btnEl);
  }
  if (typeof document !== 'undefined') {
    document.querySelectorAll(`.btn-follow-up[data-task-id="${taskId}"]`).forEach(el => targetButtons.add(el));
    if (targetButtons.size === 0 && document.activeElement && document.activeElement.classList?.contains('btn-follow-up')) {
      targetButtons.add(document.activeElement);
    }
  }

  // Provide immediate visual feedback: temporarily change label/badge to "Follow-Up Sent ✓" for 2 seconds
  targetButtons.forEach((btn) => {
    if (btn._followUpTimer) {
      clearTimeout(btn._followUpTimer);
    }
    const originalText = btn.getAttribute('data-original-label') || 'Follow Up';
    btn.setAttribute('data-original-label', originalText);
    btn.textContent = 'Follow-Up Sent ✓';
    btn.classList.add('follow-up-sent');
    btn.disabled = true;

    btn._followUpTimer = setTimeout(() => {
      if (btn && btn.isConnected !== false) {
        btn.textContent = 'Followed Up Today ✓';
        btn.classList.remove('follow-up-sent');
        btn.disabled = true;
        btn.style.opacity = '0.65';
        btn.style.cursor = 'not-allowed';
      }
      btn._followUpTimer = null;
    }, 2000);
  });

  try {
    const activeGroupId = (typeof currentGroupId !== 'undefined' && currentGroupId)
      ? currentGroupId
      : localStorage.getItem('groupspace_active_group_id');

    let res;
    try {
      res = await apiFetch(`/api/tasks/${taskId}/follow-up`, {
        method: 'POST',
        body: JSON.stringify({
          groupId: activeGroupId
        })
      });
    } catch (primaryErr) {
      if (activeGroupId) {
        res = await apiFetch(`/api/groups/${activeGroupId}/tasks/${taskId}/follow-up`, {
          method: 'POST',
          body: JSON.stringify({
            groupId: activeGroupId
          })
        });
      } else {
        throw primaryErr;
      }
    }

    // Update in-memory task to record 24h cooldown timestamp
    const nowIso = new Date().toISOString();
    if (Array.isArray(window.currentTasks)) {
      const currentTask = window.currentTasks.find(t => Number(t.id) === Number(taskId));
      if (currentTask) {
        currentTask.last_followed_up_at = nowIso;
      }
    }

    if (typeof showToast === 'function') {
      showToast((res && res.message) || `Followed up on task: "${taskTitle || 'Task'}"`, 'success');
    }
    if (typeof window.refreshAppFeed === 'function') {
      window.refreshAppFeed();
    }
  } catch (err) {
    console.error('Failed to send task follow-up:', err);
    // If rate-limited with 429, immediately set button state to "Followed Up Today ✓"
    if (err && (err.httpStatus === 429 || (err.message && err.message.includes('already sent today')))) {
      targetButtons.forEach((btn) => {
        if (btn._followUpTimer) clearTimeout(btn._followUpTimer);
        btn.textContent = 'Followed Up Today ✓';
        btn.classList.remove('follow-up-sent');
        btn.disabled = true;
        btn.style.opacity = '0.65';
        btn.style.cursor = 'not-allowed';
      });
    }
    if (typeof showToast === 'function') {
      showToast(err.message || 'Failed to send follow-up notification.', 'error');
    }
  }
}

// Global exports
window.renderKanbanCard = renderKanbanCard;
window.openTaskDetailsModal = openTaskDetailsModal;
window.updateTaskStatusAndClose = updateTaskStatusAndClose;
window.deleteTaskAndClose = deleteTaskAndClose;
window.followUpOnTask = followUpOnTask;
window.toggleTaskFlagDetails = toggleTaskFlagDetails;
window.offerTaskHelpDetails = offerTaskHelpDetails;
window.respondAssistOffer = respondAssistOffer;
window.toggleTaskFlag = toggleTaskFlag;
window.offerTaskHelp = offerTaskHelp;
window.updateLeaderBacklogBadge = updateLeaderBacklogBadge;

// Ensure all task submit buttons have explicit event listeners with e.preventDefault() and double-click protection
function setupTaskEventListeners() {
  const taskForm = document.getElementById('createTaskForm');
  const taskBtn = document.getElementById('createTaskSubmitBtn');

  function onTaskFormSubmit(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (window.isSubmittingTask) {
      console.warn('[Tasks] Submission already in progress; ignoring duplicate event.');
      return;
    }
    if (typeof handleCreateTask === 'function') {
      handleCreateTask(e);
    }
  }

  if (taskForm) {
    taskForm.removeEventListener('submit', onTaskFormSubmit);
    taskForm.addEventListener('submit', onTaskFormSubmit);
  }

  if (taskBtn && !taskForm) {
    taskBtn.removeEventListener('click', onTaskFormSubmit);
    taskBtn.addEventListener('click', onTaskFormSubmit);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupTaskEventListeners);
} else {
  setupTaskEventListeners();
}
