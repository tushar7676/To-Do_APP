# To-Do App

A warm, planner-style task manager built with vanilla HTML, CSS, and JavaScript.

## Overview

This app helps users organize tasks and lists, set priorities, add due dates, and keep track of completed items. It stores task and list data in the browser using `localStorage`, so data persists across page refreshes.

## Features

- Add, edit, and delete tasks
- Mark tasks as completed
- Create and delete custom task lists
- Filter tasks by all, today, upcoming, completed, or custom lists
- Sort tasks by date added, due date, priority, or alphabetical order
- Search tasks by text
- Priority labels and overdue task indicators
- Responsive planner-style UI with modals for task entry and delete confirmation

## Usage

1. Open `index.html` in your browser.
2. Use the **Add Task** button to create a new task.
3. Select a list, due date, due time, and priority.
4. Use the sidebar to switch views or manage custom lists.
5. Click a task checkbox to mark it completed.

## Project Structure

- `index.html` — application layout and modal structure
- `style.css` — visual styling, responsive layout, and theme
- `app.js` — UI state, rendering, events, and task/list interactions
- `data.js` — localStorage persistence and data helpers

## Notes

- The app uses browser `localStorage` to persist tasks and lists.
- Default lists include Work, Personal, and Shopping.
- No build step is required.

## License

This project is open source and free to use.
