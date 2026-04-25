/**
 * app.js  —  Planner To-Do App
 * ─────────────────────────────────────────────────────────────────────────────
 * All UI logic, event binding, rendering, and state management.
 * Reads/writes data exclusively through the functions in data.js.
 *
 * Sections:
 *   1.  App State
 *   2.  DOM References
 *   3.  Boot / Init
 *   4.  Sidebar rendering (lists, nav counts)
 *   5.  Task list rendering
 *   6.  Task item builder (HTML → DOM)
 *   7.  Modal — task form (open / close / validate / submit)
 *   8.  Modal — delete confirm
 *   9.  Event listeners
 *   10. Utilities (date formatting, due-status, sort/filter)
 * ─────────────────────────────────────────────────────────────────────────────
 */

"use strict";

/* ══════════════════════════════════════════════════════════════════════════
   1. APP STATE
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * AppState — single source of truth for all UI-level state.
 * Does NOT duplicate data from localStorage; holds only view state.
 */
const AppState = {
  activeFilter:   "all",       // "all" | "today" | "upcoming" | "completed" | list id
  priorityFilter: "all",       // "all" | "high" | "medium" | "low"
  sortBy:         "created",   // "created" | "due" | "priority" | "alpha"
  searchQuery:    "",
  editingTaskId:  null,        // id of task being edited, or null for new
  pendingDeleteId: null,       // id of task pending confirm delete
  completedOpen:  false        // is the completed section expanded?
};


/* ══════════════════════════════════════════════════════════════════════════
   2. DOM REFERENCES
   ══════════════════════════════════════════════════════════════════════════ */

const EL = {
  // Sidebar
  sidebar:         document.getElementById("sidebar"),
  navItems:        document.querySelectorAll(".nav-item"),
  listItemsWrap:   document.getElementById("list-items"),
  btnAddList:      document.getElementById("btn-add-list"),
  newListForm:     document.getElementById("new-list-form"),
  newListInput:    document.getElementById("new-list-input"),
  btnListSave:     document.getElementById("btn-list-save"),
  btnListCancel:   document.getElementById("btn-list-cancel"),
  countAll:        document.getElementById("count-all"),
  countToday:      document.getElementById("count-today"),
  countUpcoming:   document.getElementById("count-upcoming"),
  countCompleted:  document.getElementById("count-completed"),
  statDone:        document.getElementById("stat-done"),
  statOverdue:     document.getElementById("stat-overdue"),

  // Topbar
  btnHamburger:    document.getElementById("btn-hamburger"),
  pageTitle:       document.getElementById("page-title"),
  pageDate:        document.getElementById("page-date"),
  searchInput:     document.getElementById("search-input"),
  btnAddTask:      document.getElementById("btn-add-task"),

  // Filter bar
  sortSelect:      document.getElementById("sort-select"),
  priorityPills:   document.querySelectorAll(".pill"),

  // Task lists
  taskListActive:    document.getElementById("task-list-active"),
  taskListCompleted: document.getElementById("task-list-completed"),
  sectionCompleted:  document.getElementById("section-completed"),
  completedToggle:   document.getElementById("completed-toggle"),
  countCompletedInl: document.getElementById("count-completed-inline"),
  emptyState:        document.getElementById("empty-state"),

  // Modal — task form
  modalOverlay:  document.getElementById("modal-overlay"),
  modalTitle:    document.getElementById("modal-title"),
  btnModalClose: document.getElementById("btn-modal-close"),
  btnCancel:     document.getElementById("btn-cancel"),
  taskForm:      document.getElementById("task-form"),
  fieldId:       document.getElementById("task-id"),
  fieldText:     document.getElementById("task-text"),
  fieldList:     document.getElementById("task-list"),
  fieldDate:     document.getElementById("task-date"),
  fieldTime:     document.getElementById("task-time"),
  fieldNotes:    document.getElementById("task-notes"),
  errText:       document.getElementById("err-text"),
  btnSave:       document.getElementById("btn-save"),

  // Modal — confirm delete
  confirmOverlay:  document.getElementById("confirm-overlay"),
  btnConfirmDel:   document.getElementById("btn-confirm-delete"),
  btnConfirmCancel:document.getElementById("btn-confirm-cancel")
};


/* ══════════════════════════════════════════════════════════════════════════
   3. BOOT
   ══════════════════════════════════════════════════════════════════════════ */

/** Entry point. Called once the DOM is ready. */
function init() {
  setPageDateHeader();
  bindEvents();
  renderAll();
}

/** Writes today's friendly date into the topbar. */
function setPageDateHeader() {
  const now = new Date();
  EL.pageDate.textContent = now.toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });
}

/** Master re-render: sidebar + task list. Call after any data mutation. */
function renderAll() {
  renderSidebar();
  renderTaskList();
}


/* ══════════════════════════════════════════════════════════════════════════
   4. SIDEBAR RENDERING
   ══════════════════════════════════════════════════════════════════════════ */

/** Renders list items and nav counts in the sidebar. */
function renderSidebar() {
  const tasks = getTasks();
  const today = todayStr();

  // ── Nav counts ──────────────────────────────────────────────────────────
  const activeTasks   = tasks.filter(t => !t.completed);
  const todayTasks    = activeTasks.filter(t => t.dueDate === today);
  const upcomingTasks = activeTasks.filter(t => t.dueDate && t.dueDate > today);
  const doneTasks     = tasks.filter(t => t.completed);
  const overdueTasks  = activeTasks.filter(t => t.dueDate && t.dueDate < today);

  EL.countAll.textContent      = activeTasks.length;
  EL.countToday.textContent    = todayTasks.length;
  EL.countUpcoming.textContent = upcomingTasks.length;
  EL.countCompleted.textContent = doneTasks.length;

  // Footer stats
  const doneToday = doneTasks.filter(t => t.dueDate === today).length;
  EL.statDone.textContent    = doneToday;
  EL.statOverdue.textContent = overdueTasks.length;

  // ── Custom lists ─────────────────────────────────────────────────────────
  const lists = getLists();
  EL.listItemsWrap.innerHTML = "";

  // Populate the modal's list select too
  EL.fieldList.innerHTML = "";

  lists.forEach(list => {
    // Task count for this list (active only)
    const count = activeTasks.filter(t => t.listId === list.id).length;

    // Sidebar list button
    const btn = document.createElement("button");
    btn.className  = `list-item${AppState.activeFilter === list.id ? " active" : ""}`;
    btn.setAttribute("role", "listitem");
    btn.setAttribute("data-list-id", list.id);
    btn.setAttribute("aria-label", `${list.name} list`);
    btn.innerHTML = `
      <span class="list-dot" style="background:${list.color}"></span>
      <span class="list-item-name">${escapeHtml(list.name)}</span>
      <span class="list-item-count">${count}</span>
      <button class="list-delete-btn" data-delete-list="${list.id}" aria-label="Delete ${escapeHtml(list.name)} list" title="Delete list">✕</button>
    `;
    btn.addEventListener("click", (e) => {
      // Don't trigger filter if delete btn was clicked
      if (e.target.closest("[data-delete-list]")) return;
      setFilter(list.id);
    });
    EL.listItemsWrap.appendChild(btn);

    // Modal <select> option
    const opt = document.createElement("option");
    opt.value       = list.id;
    opt.textContent = list.name;
    EL.fieldList.appendChild(opt);
  });

  // ── Sync active state on nav items ──────────────────────────────────────
  EL.navItems.forEach(item => {
    item.classList.toggle("active", item.dataset.filter === AppState.activeFilter);
  });

  // ── Update page title ────────────────────────────────────────────────────
  const TITLE_MAP = {
    all: "All Tasks", today: "Today", upcoming: "Upcoming", completed: "Completed"
  };
  const listName = lists.find(l => l.id === AppState.activeFilter)?.name;
  EL.pageTitle.textContent = listName || TITLE_MAP[AppState.activeFilter] || "Tasks";
}


/* ══════════════════════════════════════════════════════════════════════════
   5. TASK LIST RENDERING
   ══════════════════════════════════════════════════════════════════════════ */

/** Filters, sorts, and renders all tasks into the DOM. */
function renderTaskList() {
  let tasks = getTasks();
  const query = AppState.searchQuery.toLowerCase().trim();

  // ── 1. Filter by active nav ─────────────────────────────────────────────
  const today = todayStr();
  switch (AppState.activeFilter) {
    case "all":       tasks = tasks.filter(t => !t.completed); break;
    case "today":     tasks = tasks.filter(t => !t.completed && t.dueDate === today); break;
    case "upcoming":  tasks = tasks.filter(t => !t.completed && t.dueDate && t.dueDate > today); break;
    case "completed": tasks = tasks.filter(t => t.completed); break;
    default:          tasks = tasks.filter(t => !t.completed && t.listId === AppState.activeFilter);
  }

  // ── 2. Filter by priority pill ──────────────────────────────────────────
  if (AppState.priorityFilter !== "all") {
    tasks = tasks.filter(t => t.priority === AppState.priorityFilter);
  }

  // ── 3. Search filter ────────────────────────────────────────────────────
  if (query) {
    tasks = tasks.filter(t =>
      t.text.toLowerCase().includes(query) ||
      t.notes.toLowerCase().includes(query)
    );
  }

  // ── 4. Sort ─────────────────────────────────────────────────────────────
  const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  tasks.sort((a, b) => {
    switch (AppState.sortBy) {
      case "due": {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }
      case "priority":
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      case "alpha":
        return a.text.localeCompare(b.text);
      default: // "created" — newest first (already stored newest first)
        return b.createdAt - a.createdAt;
    }
  });

  // ── 5. Split active / completed ─────────────────────────────────────────
  const activeTasks    = tasks.filter(t => !t.completed);
  const completedTasks = AppState.activeFilter === "completed"
    ? tasks   // already filtered to completed above
    : getTasks().filter(t => t.completed);

  // ── 6. Render active ────────────────────────────────────────────────────
  EL.taskListActive.innerHTML = "";
  activeTasks.forEach(task => {
    EL.taskListActive.appendChild(buildTaskItem(task));
  });

  // ── 7. Render completed section (only for non-"completed" filters) ──────
  if (AppState.activeFilter !== "completed") {
    const filteredCompleted = completedTasks.filter(t => {
      // Apply search to completed too
      if (query) return t.text.toLowerCase().includes(query) || t.notes.toLowerCase().includes(query);
      return true;
    });

    EL.taskListCompleted.innerHTML = "";
    filteredCompleted.forEach(task => {
      EL.taskListCompleted.appendChild(buildTaskItem(task));
    });

    EL.countCompletedInl.textContent = filteredCompleted.length;
    EL.sectionCompleted.hidden = filteredCompleted.length === 0;
    EL.taskListCompleted.classList.toggle("open", AppState.completedOpen);
    EL.completedToggle.setAttribute("aria-expanded", AppState.completedOpen);
  } else {
    // Viewing "Completed" filter — show all completed in active list
    EL.sectionCompleted.hidden = true;
  }

  // ── 8. Empty state ───────────────────────────────────────────────────────
  const totalVisible = activeTasks.length +
    (AppState.activeFilter !== "completed" ? 0 : 0);
  EL.emptyState.classList.toggle("hidden",
    activeTasks.length > 0 ||
    (AppState.activeFilter === "completed" && completedTasks.length > 0)
  );
}


/* ══════════════════════════════════════════════════════════════════════════
   6. TASK ITEM BUILDER
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Builds and returns an <li> DOM element for a task.
 * @param {Object} task
 * @returns {HTMLLIElement}
 */
function buildTaskItem(task) {
  const lists      = getLists();
  const list       = lists.find(l => l.id === task.listId);
  const dueStatus  = getDueStatus(task);
  const dueLabel   = formatDueLabel(task);

  const li = document.createElement("li");
  li.className = `task-item${task.completed ? " is-completed" : ""}`;
  li.dataset.id       = task.id;
  li.dataset.priority = task.priority;

  li.innerHTML = `
    <!-- Checkbox -->
    <div class="task-checkbox-wrap">
      <label aria-label="${task.completed ? "Mark incomplete" : "Mark complete"}">
        <input
          type="checkbox"
          class="task-checkbox"
          ${task.completed ? "checked" : ""}
          data-action="toggle"
          data-id="${task.id}"
        />
        <span class="task-checkbox-ui"></span>
      </label>
    </div>

    <!-- Body -->
    <div class="task-body">
      <p class="task-title">${escapeHtml(task.text)}</p>
      ${task.notes ? `<p class="task-notes">${escapeHtml(task.notes)}</p>` : ""}
      <div class="task-meta">
        ${list ? `<span class="task-badge badge-list" style="border-left: 2px solid ${list.color}">${escapeHtml(list.name)}</span>` : ""}
        <span class="task-badge badge-priority-${task.priority}">${ucFirst(task.priority)}</span>
        ${dueLabel ? `<span class="task-badge badge-due ${dueStatus}">${dueLabel}</span>` : ""}
      </div>
    </div>

    <!-- Actions -->
    <div class="task-actions" role="group" aria-label="Task actions">
      <button class="task-btn" data-action="edit" data-id="${task.id}" aria-label="Edit task" title="Edit">✎</button>
      <button class="task-btn delete" data-action="delete" data-id="${task.id}" aria-label="Delete task" title="Delete">✕</button>
    </div>
  `;

  return li;
}


/* ══════════════════════════════════════════════════════════════════════════
   7. MODAL — TASK FORM
   ══════════════════════════════════════════════════════════════════════════ */

/** Opens the task modal for a new task (no id) or existing task (id provided). */
function openTaskModal(taskId = null) {
  AppState.editingTaskId = taskId;
  EL.errText.textContent = "";

  // Populate list dropdown (done in renderSidebar, but ensure it's fresh)
  renderSidebar();

  if (taskId) {
    // EDIT mode — pre-fill form
    const task = getTaskById(taskId);
    if (!task) return;
    EL.modalTitle.textContent   = "Edit Task";
    EL.btnSave.textContent      = "Save Changes";
    EL.fieldId.value            = task.id;
    EL.fieldText.value          = task.text;
    EL.fieldNotes.value         = task.notes;
    EL.fieldList.value          = task.listId;
    EL.fieldDate.value          = task.dueDate;
    EL.fieldTime.value          = task.dueTime;
    selectPriorityChip(task.priority);
  } else {
    // NEW mode — reset form
    EL.modalTitle.textContent = "New Task";
    EL.btnSave.textContent    = "Save Task";
    EL.taskForm.reset();
    EL.fieldId.value = "";
    selectPriorityChip("medium");   // sensible default
    // Pre-select "today" if in today filter
    if (AppState.activeFilter === "today") {
      EL.fieldDate.value = todayStr();
    }
    // Pre-select current list filter
    const currentList = getLists().find(l => l.id === AppState.activeFilter);
    if (currentList) EL.fieldList.value = currentList.id;
  }

  EL.modalOverlay.classList.remove("hidden");
  EL.fieldText.focus();
}

/** Closes and resets the task modal. */
function closeTaskModal() {
  EL.modalOverlay.classList.add("hidden");
  EL.taskForm.reset();
  AppState.editingTaskId = null;
  EL.errText.textContent = "";
  document.querySelectorAll(".priority-chip").forEach(c => c.classList.remove("selected"));
}

/** Handles task form submission (create or update). */
function handleTaskSubmit(e) {
  e.preventDefault();

  const text = EL.fieldText.value.trim();

  // Validation
  if (!text) {
    EL.errText.textContent = "Task text is required.";
    EL.fieldText.focus();
    return;
  }

  // Read priority from selected chip
  const selectedChip = document.querySelector(".priority-chip.selected");
  const priority = selectedChip?.dataset.priority || "medium";

  const data = {
    text,
    notes:    EL.fieldNotes.value.trim(),
    listId:   EL.fieldList.value,
    priority,
    dueDate:  EL.fieldDate.value,
    dueTime:  EL.fieldTime.value
  };

  if (AppState.editingTaskId) {
    updateTask(AppState.editingTaskId, data);
  } else {
    createTask(data);
  }

  closeTaskModal();
  renderAll();
}

/** Highlights the chosen priority chip. */
function selectPriorityChip(value) {
  document.querySelectorAll(".priority-chip").forEach(chip => {
    chip.classList.toggle("selected", chip.dataset.priority === value);
    const radio = chip.querySelector("input[type='radio']");
    if (radio) radio.checked = chip.dataset.priority === value;
  });
}


/* ══════════════════════════════════════════════════════════════════════════
   8. MODAL — DELETE CONFIRM
   ══════════════════════════════════════════════════════════════════════════ */

function openConfirmModal(taskId) {
  AppState.pendingDeleteId = taskId;
  EL.confirmOverlay.classList.remove("hidden");
}

function closeConfirmModal() {
  EL.confirmOverlay.classList.add("hidden");
  AppState.pendingDeleteId = null;
}

function handleConfirmDelete() {
  if (AppState.pendingDeleteId) {
    deleteTask(AppState.pendingDeleteId);
    closeConfirmModal();
    renderAll();
  }
}


/* ══════════════════════════════════════════════════════════════════════════
   9. EVENT LISTENERS
   ══════════════════════════════════════════════════════════════════════════ */

function bindEvents() {

  // ── Sidebar nav filter buttons ───────────────────────────────────────────
  EL.navItems.forEach(btn => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
  });

  // ── Add-list flow ────────────────────────────────────────────────────────
  EL.btnAddList.addEventListener("click", () => {
    EL.newListForm.classList.remove("hidden");
    EL.newListInput.focus();
  });

  EL.btnListCancel.addEventListener("click", () => {
    EL.newListForm.classList.add("hidden");
    EL.newListInput.value = "";
  });

  EL.btnListSave.addEventListener("click", handleNewListSave);
  EL.newListInput.addEventListener("keydown", e => {
    if (e.key === "Enter") handleNewListSave();
    if (e.key === "Escape") EL.btnListCancel.click();
  });

  // ── Delete list (event delegation on list items wrap) ────────────────────
  EL.listItemsWrap.addEventListener("click", e => {
    const btn = e.target.closest("[data-delete-list]");
    if (!btn) return;
    e.stopPropagation();
    const listId = btn.dataset.deleteList;
    // Confirm before deleting (simple confirm — could be upgraded to modal)
    if (window.confirm("Delete this list and all its tasks?")) {
      deleteList(listId);
      if (AppState.activeFilter === listId) setFilter("all");
      else renderAll();
    }
  });

  // ── Mobile hamburger ─────────────────────────────────────────────────────
  EL.btnHamburger.addEventListener("click", () => {
    const isOpen = EL.sidebar.classList.toggle("open");
    EL.btnHamburger.setAttribute("aria-expanded", isOpen);
  });

  // Close sidebar when clicking outside (mobile)
  document.addEventListener("click", e => {
    if (window.innerWidth > 768) return;
    if (!EL.sidebar.contains(e.target) && !EL.btnHamburger.contains(e.target)) {
      EL.sidebar.classList.remove("open");
      EL.btnHamburger.setAttribute("aria-expanded", false);
    }
  });

  // ── Add task button ──────────────────────────────────────────────────────
  EL.btnAddTask.addEventListener("click", () => openTaskModal(null));

  // ── Search ───────────────────────────────────────────────────────────────
  EL.searchInput.addEventListener("input", () => {
    AppState.searchQuery = EL.searchInput.value;
    renderTaskList();
  });

  // ── Sort ─────────────────────────────────────────────────────────────────
  EL.sortSelect.addEventListener("change", () => {
    AppState.sortBy = EL.sortSelect.value;
    renderTaskList();
  });

  // ── Priority filter pills ────────────────────────────────────────────────
  EL.priorityPills.forEach(pill => {
    pill.addEventListener("click", () => {
      EL.priorityPills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      AppState.priorityFilter = pill.dataset.priorityFilter;
      renderTaskList();
    });
  });

  // ── Task area — event delegation (check / edit / delete) ─────────────────
  EL.taskListActive.addEventListener("click", handleTaskAreaClick);
  EL.taskListCompleted.addEventListener("click", handleTaskAreaClick);

  // ── Completed section toggle ─────────────────────────────────────────────
  EL.completedToggle.addEventListener("click", () => {
    AppState.completedOpen = !AppState.completedOpen;
    EL.taskListCompleted.classList.toggle("open", AppState.completedOpen);
    EL.completedToggle.setAttribute("aria-expanded", AppState.completedOpen);
  });

  // ── Task form modal ──────────────────────────────────────────────────────
  EL.taskForm.addEventListener("submit", handleTaskSubmit);
  EL.btnModalClose.addEventListener("click", closeTaskModal);
  EL.btnCancel.addEventListener("click", closeTaskModal);
  EL.modalOverlay.addEventListener("click", e => {
    if (e.target === EL.modalOverlay) closeTaskModal();
  });

  // Priority chip click
  document.querySelectorAll(".priority-chip").forEach(chip => {
    chip.addEventListener("click", () => selectPriorityChip(chip.dataset.priority));
  });

  // ── Confirm delete modal ─────────────────────────────────────────────────
  EL.btnConfirmDel.addEventListener("click", handleConfirmDelete);
  EL.btnConfirmCancel.addEventListener("click", closeConfirmModal);
  EL.confirmOverlay.addEventListener("click", e => {
    if (e.target === EL.confirmOverlay) closeConfirmModal();
  });

  // ── Global keyboard ──────────────────────────────────────────────────────
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      closeTaskModal();
      closeConfirmModal();
    }
  });
}

/**
 * Handles click events inside a task list (delegation pattern).
 * Routes to toggle, edit, or delete based on data-action attribute.
 */
function handleTaskAreaClick(e) {
  const actionEl = e.target.closest("[data-action]");
  if (!actionEl) return;

  const { action, id } = actionEl.dataset;

  switch (action) {
    case "toggle":
      toggleTask(id);
      renderAll();
      break;
    case "edit":
      openTaskModal(id);
      break;
    case "delete":
      openConfirmModal(id);
      break;
  }
}

/** Handles saving a new custom list. */
function handleNewListSave() {
  const name = EL.newListInput.value.trim();
  if (!name) { EL.newListInput.focus(); return; }
  createList(name);
  EL.newListForm.classList.add("hidden");
  EL.newListInput.value = "";
  renderAll();
}


/* ══════════════════════════════════════════════════════════════════════════
   10. UTILITIES
   ══════════════════════════════════════════════════════════════════════════ */

/** Sets the active nav/list filter and re-renders. */
function setFilter(filter) {
  AppState.activeFilter = filter;
  renderAll();
  // On mobile, close sidebar after selecting
  if (window.innerWidth <= 768) {
    EL.sidebar.classList.remove("open");
    EL.btnHamburger.setAttribute("aria-expanded", false);
  }
}

/** Returns today's date as "YYYY-MM-DD" string. */
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Returns a CSS class for the due badge: "overdue" | "today" | "".
 * @param {Object} task
 * @returns {string}
 */
function getDueStatus(task) {
  if (!task.dueDate || task.completed) return "";
  const today = todayStr();
  if (task.dueDate < today)  return "overdue";
  if (task.dueDate === today) return "today";
  return "";
}

/**
 * Formats due date + time into a readable label.
 * @param {Object} task
 * @returns {string}
 */
function formatDueLabel(task) {
  if (!task.dueDate) return "";
  const today    = todayStr();
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  let label;
  if (task.dueDate === today)    label = "Today";
  else if (task.dueDate === tomorrow) label = "Tomorrow";
  else {
    const d = new Date(task.dueDate + "T00:00:00");
    label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  if (task.dueTime) {
    const [h, m] = task.dueTime.split(":");
    const d = new Date();
    d.setHours(+h, +m);
    label += " · " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  return label;
}

/**
 * Escapes HTML special chars to prevent XSS when injecting user content.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Capitalises the first letter of a string. */
function ucFirst(str) {
  return str ? str[0].toUpperCase() + str.slice(1) : "";
}


/* ══════════════════════════════════════════════════════════════════════════
   BOOT
   ══════════════════════════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", init);
