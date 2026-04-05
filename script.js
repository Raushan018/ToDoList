const TASKS_KEY = "nova_tasks_v1";
const THEME_KEY = "nova_theme_v1";

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const submitButton = document.getElementById("submitButton");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const clearCompletedBtn = document.getElementById("clearCompletedBtn");
const themeToggle = document.getElementById("themeToggle");

const totalCountEl = document.getElementById("totalCount");
const completedCountEl = document.getElementById("completedCount");
const remainingCountEl = document.getElementById("remainingCount");
const toast = document.getElementById("toast");

let tasks = loadTasks();
let currentFilter = "all";
let editingTaskId = null;
let draggedTaskId = null;

initializeTheme();
render();

function loadTasks() {
  try {
    const savedTasks = localStorage.getItem(TASKS_KEY);
    return savedTasks ? JSON.parse(savedTasks) : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

function initializeTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = savedTheme || (preferredDark ? "dark" : "light");

  applyTheme(theme);
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", theme);

  themeToggle.innerHTML = isDark
    ? '<i class="ri-sun-line"></i>'
    : '<i class="ri-moon-clear-line"></i>';
}

function setFilter(newFilter) {
  currentFilter = newFilter;

  document.querySelectorAll(".filter-btn").forEach((button) => {
    const isActive = button.dataset.filter === newFilter;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  render();
}

function getFilteredTasks() {
  if (currentFilter === "completed") {
    return tasks.filter((task) => task.completed);
  }

  if (currentFilter === "pending") {
    return tasks.filter((task) => !task.completed);
  }

  return tasks;
}

function updateStats() {
  const completedCount = tasks.filter((task) => task.completed).length;
  const remainingCount = tasks.length - completedCount;

  totalCountEl.textContent = tasks.length;
  completedCountEl.textContent = completedCount;
  remainingCountEl.textContent = remainingCount;
}

function render() {
  updateStats();
  const filteredTasks = getFilteredTasks();

  taskList.innerHTML = "";

  if (!filteredTasks.length) {
    emptyState.hidden = false;

    if (!tasks.length) {
      emptyState.querySelector("h3").textContent = "No tasks yet";
      emptyState.querySelector("p").textContent = "Add your first task and start building momentum.";
    } else if (currentFilter === "completed") {
      emptyState.querySelector("h3").textContent = "No completed tasks";
      emptyState.querySelector("p").textContent = "Complete tasks to see them listed here.";
    } else {
      emptyState.querySelector("h3").textContent = "No pending tasks";
      emptyState.querySelector("p").textContent = "You are all caught up. Great work!";
    }
    return;
  }

  emptyState.hidden = true;

  filteredTasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = `task-item${task.completed ? " completed" : ""}`;
    item.dataset.id = task.id;
    item.draggable = true;

    const formattedDate = new Date(task.createdAt).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });

    item.innerHTML = `
      <button class="task-toggle ripple-btn" data-action="toggle" aria-label="Toggle task completion">
        <i class="ri-check-line"></i>
      </button>
      <div class="task-main">
        <p class="task-title">${escapeHtml(task.text)}</p>
        <p class="task-meta">Created ${formattedDate}</p>
      </div>
      <div class="task-actions">
        <button class="task-btn edit ripple-btn" data-action="edit" aria-label="Edit task">
          <i class="ri-pencil-line"></i>
        </button>
        <button class="task-btn delete ripple-btn" data-action="delete" aria-label="Delete task">
          <i class="ri-delete-bin-6-line"></i>
        </button>
      </div>
    `;

    taskList.appendChild(item);
  });
}

function addTask(text) {
  const task = {
    id: crypto.randomUUID(),
    text,
    completed: false,
    createdAt: Date.now(),
  };

  tasks.unshift(task);
  saveTasks();
  render();
  showToast("Task added");
}

function updateTask(id, newText) {
  tasks = tasks.map((task) =>
    task.id === id
      ? {
          ...task,
          text: newText,
        }
      : task
  );

  saveTasks();
  render();
  showToast("Task updated");
}

function deleteTask(id) {
  tasks = tasks.filter((task) => task.id !== id);

  saveTasks();
  render();
  showToast("Task deleted");
}

function toggleTask(id) {
  tasks = tasks.map((task) =>
    task.id === id
      ? {
          ...task,
          completed: !task.completed,
        }
      : task
  );

  saveTasks();
  render();
  showToast("Task status changed");
}

function clearCompletedTasks() {
  const beforeCount = tasks.length;
  tasks = tasks.filter((task) => !task.completed);

  if (tasks.length === beforeCount) {
    showToast("No completed tasks to clear");
    return;
  }

  saveTasks();
  render();
  showToast("Completed tasks cleared");
}

function startEditingTask(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) {
    return;
  }

  editingTaskId = task.id;
  taskInput.value = task.text;
  taskInput.focus();

  submitButton.innerHTML = '<i class="ri-save-3-line"></i><span>Save Task</span>';
  showToast("Editing mode enabled");
}

function stopEditingTask() {
  editingTaskId = null;
  taskForm.reset();
  submitButton.innerHTML = '<i class="ri-add-line"></i><span>Add Task</span>';
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("show");

  // Restart the animation when the same toast repeats.
  void toast.offsetWidth;
  toast.classList.add("show");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function reorderTasks(draggedId, targetId) {
  if (!draggedId || !targetId || draggedId === targetId) {
    return;
  }

  const fromIndex = tasks.findIndex((task) => task.id === draggedId);
  const toIndex = tasks.findIndex((task) => task.id === targetId);

  if (fromIndex < 0 || toIndex < 0) {
    return;
  }

  const [moved] = tasks.splice(fromIndex, 1);
  tasks.splice(toIndex, 0, moved);
  saveTasks();
  render();
  showToast("Task order updated");
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const text = taskInput.value.trim();
  if (!text) {
    return;
  }

  if (editingTaskId) {
    updateTask(editingTaskId, text);
    stopEditingTask();
    return;
  }

  addTask(text);
  taskForm.reset();
});

taskList.addEventListener("click", (event) => {
  const actionButton = event.target.closest("button[data-action]");
  const taskItem = event.target.closest(".task-item");

  if (!actionButton || !taskItem) {
    return;
  }

  const taskId = taskItem.dataset.id;
  const action = actionButton.dataset.action;

  if (action === "toggle") {
    toggleTask(taskId);
    return;
  }

  if (action === "edit") {
    startEditingTask(taskId);
    return;
  }

  if (action === "delete") {
    deleteTask(taskId);
  }
});

document.querySelectorAll(".filter-btn").forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

clearCompletedBtn.addEventListener("click", clearCompletedTasks);

themeToggle.addEventListener("click", () => {
  const currentTheme = document.documentElement.getAttribute("data-theme") || "light";
  const nextTheme = currentTheme === "dark" ? "light" : "dark";

  localStorage.setItem(THEME_KEY, nextTheme);
  applyTheme(nextTheme);
  showToast(`${nextTheme[0].toUpperCase()}${nextTheme.slice(1)} mode enabled`);
});

document.addEventListener("click", (event) => {
  const target = event.target.closest(".ripple-btn");
  if (!target) {
    return;
  }

  const ripple = document.createElement("span");
  ripple.className = "ripple";

  const rect = target.getBoundingClientRect();
  ripple.style.left = `${event.clientX - rect.left}px`;
  ripple.style.top = `${event.clientY - rect.top}px`;

  target.appendChild(ripple);
  ripple.addEventListener("animationend", () => ripple.remove());
});

// Drag and drop support for reordering tasks.
taskList.addEventListener("dragstart", (event) => {
  const item = event.target.closest(".task-item");
  if (!item) {
    return;
  }

  draggedTaskId = item.dataset.id;
  item.classList.add("dragging");
  event.dataTransfer.effectAllowed = "move";
});

taskList.addEventListener("dragover", (event) => {
  event.preventDefault();
  const target = event.target.closest(".task-item");
  if (!target || target.dataset.id === draggedTaskId) {
    return;
  }

  taskList.querySelectorAll(".task-item").forEach((item) => item.classList.remove("drop-target"));
  target.classList.add("drop-target");
});

taskList.addEventListener("dragleave", (event) => {
  const target = event.target.closest(".task-item");
  if (target) {
    target.classList.remove("drop-target");
  }
});

taskList.addEventListener("drop", (event) => {
  event.preventDefault();
  const target = event.target.closest(".task-item");
  if (!target) {
    return;
  }

  target.classList.remove("drop-target");
  reorderTasks(draggedTaskId, target.dataset.id);
});

taskList.addEventListener("dragend", () => {
  taskList.querySelectorAll(".task-item").forEach((item) => {
    item.classList.remove("dragging", "drop-target");
  });

  draggedTaskId = null;
});
