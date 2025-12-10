import { useState, useEffect } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import TodoForm from './components/TodoForm'
import TodoItem from './components/TodoItem'

const API_URL = 'http://localhost:3001/api/todos';

function App() {
  const [todos, setTodos] = useState([])
  const [loading, setLoading] = useState(true)

  // Fetch todos on mount
  useEffect(() => {
    fetch(API_URL)
      .then(res => res.json())
      .then(data => {
        setTodos(data);
        setLoading(false);
      })
      .catch(err => console.error("Error fetching todos:", err));
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setTodos((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);

        const newItems = arrayMove(items, oldIndex, newIndex);

        // Optimistic update done, now sync with server
        // API expects simple list of IDs or we can send validation
        // Our endpoint expects [{id, position}]
        const reorderPayload = {
          items: newItems.map((item, index) => ({ id: item.id, position: index }))
        };

        fetch(`${API_URL}/reorder`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reorderPayload)
        }).catch(err => console.error("Error reordering:", err));

        return newItems;
      });
    }
  }

  const addTodo = (text) => {
    // Optimistic update often tricky with IDs. Let's wait for server response for ID.
    // Or use temp ID. Simple approach: wait.
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    })
      .then(res => res.json())
      .then(newTodo => {
        setTodos([...todos, newTodo]);
      })
      .catch(err => console.error("Error adding:", err));
  }

  const toggleTodo = (id) => {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;

    // Optimistic UI
    setTodos(todos.map(t =>
      t.id === id ? { ...t, completed: !t.completed } : t
    ))

    fetch(`${API_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !todo.completed })
    }).catch(err => {
      console.error("Error toggling:", err);
      // Revert on error
      setTodos(todos.map(t =>
        t.id === id ? { ...t, completed: todo.completed } : t
      ));
    });
  }

  const deleteTodo = (id) => {
    // Optimistic UI
    const oldTodos = [...todos];
    setTodos(todos.filter(todo => todo.id !== id))

    fetch(`${API_URL}/${id}`, {
      method: 'DELETE'
    }).catch(err => {
      console.error("Error deleting:", err);
      setTodos(oldTodos);
    });
  }

  const activeTodos = todos.filter(t => !t.completed).length

  return (
    <>
      <h1>Focus & Accomplish</h1>
      <p style={{ marginBottom: '2rem', color: 'var(--text-secondary)' }}>
        You have {activeTodos} active {activeTodos === 1 ? 'task' : 'tasks'}.
      </p>

      <TodoForm addTodo={addTodo} />

      <div className="todo-list">
        {loading && <div className="empty-state">Loading tasks...</div>}

        {!loading && todos.length === 0 && (
          <div className="empty-state">
            All tasks completed! Time to relax or plan new goals.
          </div>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={todos}
            strategy={verticalListSortingStrategy}
          >
            {todos.map(todo => (
              <TodoItem
                key={todo.id}
                todo={todo}
                toggleTodo={toggleTodo}
                deleteTodo={deleteTodo}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>
    </>
  )
}

export default App
