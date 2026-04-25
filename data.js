/**
 * data.js  —  Planner To-Do App
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles all data persistence via localStorage.
 * Both tasks and lists (categories) survive page refreshes.
 *
 * Schema:
 *   Task {
 *     id        : string   — uuid-style unique key
 *     text      : string   — task title
 *     notes     : string   — optional notes
 *     listId    : string   — id of the parent list
 *     priority  : "low" | "medium" | "high"
 *     dueDate   : string   — ISO date "YYYY-MM-DD" or ""
 *     dueTime   : string   — "HH:MM" or ""
 *     completed : boolean
 *     createdAt : number   — Date.now() timestamp
 *   }
 *
 *   List {
 *     id    : string
 *     name  : string
 *     color : string  — hex accent colour
 *   }
 * ─────────────────────────────────────────────────────────────────────────────
 */

"use strict";

/* ── localStorage keys ────────────────────────────────────────────────────── */
const STORAGE_KEYS = {
  TASKS: "planner_tasks",
  LISTS: "planner_lists"
};

/* ── Default lists seeded on first launch ───────────────────────────────── */
const DEFAULT_LISTS = [
  { id: "work",     name: "Work",     color: "#4a8c6a" },
  { id: "personal", name: "Personal", color: "#c0604a" },
  { id: "shopping", name: "Shopping", color: "#c89a3a" }
];

/* ══════════════════════════════════════════════════════════════════════════
   HELPERS
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Generates a lightweight unique ID.
 * Combines a random base-36 string with Date.now for collision resistance.
 * @returns {string}
 */
function generateId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Safe JSON parse — returns fallback on error. */
function safeParseJSON(str, fallback) {
  try { return JSON.parse(str) ?? fallback; }
  catch { return fallback; }
}

/* ══════════════════════════════════════════════════════════════════════════
   LISTS  (categories)
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Returns all lists from localStorage, seeding defaults on first use.
 * @returns {Array<Object>}
 */
function getLists() {
  const stored = localStorage.getItem(STORAGE_KEYS.LISTS);
  if (!stored) {
    saveLists(DEFAULT_LISTS);
    return DEFAULT_LISTS;
  }
  return safeParseJSON(stored, DEFAULT_LISTS);
}

/** Persists the lists array. */
function saveLists(lists) {
  localStorage.setItem(STORAGE_KEYS.LISTS, JSON.stringify(lists));
}

/**
 * Creates a new list and saves it.
 * @param {string} name
 * @returns {Object} The new list object.
 */
function createList(name) {
  const lists = getLists();
  // Cycle through a small set of nice colours
  const COLOURS = ["#4a8c6a", "#c0604a", "#c89a3a", "#4a6a8c", "#8c4a7a", "#6a8c4a"];
  const color   = COLOURS[lists.length % COLOURS.length];
  const newList = { id: generateId(), name: name.trim(), color };
  lists.push(newList);
  saveLists(lists);
  return newList;
}

/**
 * Deletes a list by id and removes all tasks in that list.
 * @param {string} listId
 */
function deleteList(listId) {
  // Remove list
  const lists = getLists().filter(l => l.id !== listId);
  saveLists(lists);
  // Remove tasks in that list
  const tasks = getTasks().filter(t => t.listId !== listId);
  saveTasks(tasks);
}

/* ══════════════════════════════════════════════════════════════════════════
   TASKS
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Returns all tasks from localStorage.
 * @returns {Array<Object>}
 */
function getTasks() {
  return safeParseJSON(localStorage.getItem(STORAGE_KEYS.TASKS), []);
}

/** Persists the full tasks array. */
function saveTasks(tasks) {
  localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
}

/**
 * Creates a new task with default values for optional fields.
 * @param {Object} data  — partial task data from the form
 * @returns {Object} The complete new task.
 */
function createTask(data) {
  const task = {
    id:        generateId(),
    text:      data.text.trim(),
    notes:     (data.notes || "").trim(),
    listId:    data.listId || getLists()[0]?.id || "personal",
    priority:  data.priority  || "medium",
    dueDate:   data.dueDate   || "",
    dueTime:   data.dueTime   || "",
    completed: false,
    createdAt: Date.now()
  };
  const tasks = getTasks();
  tasks.unshift(task);   // newest first
  saveTasks(tasks);
  return task;
}

/**
 * Updates an existing task by id. Merges partial data.
 * @param {string} id
 * @param {Object} updates
 * @returns {Object|null} Updated task, or null if not found.
 */
function updateTask(id, updates) {
  const tasks   = getTasks();
  const idx     = tasks.findIndex(t => t.id === id);
  if (idx === -1) return null;
  tasks[idx] = { ...tasks[idx], ...updates };
  saveTasks(tasks);
  return tasks[idx];
}

/**
 * Toggles the completed status of a task.
 * @param {string} id
 * @returns {Object|null}
 */
function toggleTask(id) {
  const tasks = getTasks();
  const task  = tasks.find(t => t.id === id);
  if (!task) return null;
  return updateTask(id, { completed: !task.completed });
}

/**
 * Deletes a task by id.
 * @param {string} id
 */
function deleteTask(id) {
  const tasks = getTasks().filter(t => t.id !== id);
  saveTasks(tasks);
}

/**
 * Returns a single task by id.
 * @param {string} id
 * @returns {Object|undefined}
 */
function getTaskById(id) {
  return getTasks().find(t => t.id === id);
}
