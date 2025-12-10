const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const port = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Database Setup
const dbPath = path.resolve(__dirname, 'todos.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');

        // Create Table
        db.run(`CREATE TABLE IF NOT EXISTS todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      position INTEGER
    )`, (err) => {
            if (err) {
                console.error('Error creating table', err);
            } else {
                console.log('Todos table ready.');
            }
        });
    }
});

// Helper to handle database errors
const handleDbError = (res, err) => {
    console.error(err);
    res.status(500).json({ error: err.message });
};

// --- Routes ---

// GET all todos
app.get('/api/todos', (req, res) => {
    const sql = 'SELECT * FROM todos ORDER BY position ASC, id ASC';
    db.all(sql, [], (err, rows) => {
        if (err) return handleDbError(res, err);

        // Convert completed (0/1) to boolean
        const todos = rows.map(t => ({
            ...t,
            completed: !!t.completed
        }));
        res.json(todos);
    });
});

// POST new todo
app.post('/api/todos', (req, res) => {
    const { text } = req.body;
    if (!text) {
        return res.status(400).json({ error: 'Text is required' });
    }

    // Find max position to append to end
    db.get('SELECT MAX(position) as maxPos FROM todos', [], (err, row) => {
        if (err) return handleDbError(res, err);

        const nextPos = (row && row.maxPos !== null) ? row.maxPos + 1 : 0;

        const sql = 'INSERT INTO todos (text, completed, position) VALUES (?, ?, ?)';
        const params = [text, 0, nextPos];

        db.run(sql, params, function (err) {
            if (err) return handleDbError(res, err);

            res.json({
                id: this.lastID,
                text,
                completed: false,
                position: nextPos
            });
        });
    });
});

// PUT toggle completion / update text
app.put('/api/todos/:id', (req, res) => {
    const { completed, text } = req.body;
    const { id } = req.params;

    // Dynamic build of update query could be better but keeping it simple for now specific to toggle
    // If 'completed' is present in body
    if (completed !== undefined) {
        const sql = 'UPDATE todos SET completed = ? WHERE id = ?';
        db.run(sql, [completed ? 1 : 0, id], function (err) {
            if (err) return handleDbError(res, err);
            res.json({ message: 'Updated successfully', changes: this.changes });
        });
    } else if (text !== undefined) {
        // Future proofing
        const sql = 'UPDATE todos SET text = ? WHERE id = ?';
        db.run(sql, [text, id], function (err) {
            if (err) return handleDbError(res, err);
            res.json({ message: 'Updated successfully', changes: this.changes });
        });
    } else {
        res.status(400).json({ error: 'No fields to update' });
    }
});

// DELETE todo
app.delete('/api/todos/:id', (req, res) => {
    const { id } = req.params;
    const sql = 'DELETE FROM todos WHERE id = ?';
    db.run(sql, id, function (err) {
        if (err) return handleDbError(res, err);
        res.json({ message: 'Deleted', changes: this.changes });
    });
});

// PUT reorder
app.put('/api/reorder', (req, res) => {
    // Expects [ { id: 1, position: 0 }, { id: 2, position: 1 }, ... ]
    const { items } = req.body;

    if (!Array.isArray(items)) {
        return res.status(400).json({ error: 'Items array required' });
    }

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        const stmt = db.prepare('UPDATE todos SET position = ? WHERE id = ?');

        items.forEach((item, index) => {
            stmt.run(index, item.id);
        });

        stmt.finalize();
        db.run('COMMIT', (err) => {
            if (err) {
                console.error('Transaction fail', err);
                return res.status(500).json({ error: 'Reorder failed' });
            }
            res.json({ message: 'Reordered' });
        });
    });
});


app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
