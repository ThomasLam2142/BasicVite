import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function TodoItem({ todo, toggleTodo, deleteTodo }) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: todo.id });

    const style = {
        // Basic Transform.toString is good, but let's be safe slightly for axis if needed. Default is fine.
        transform: CSS.Transform.toString(transform),
        // Critical: If dragging, we must DISABLE transition so it follows mouse 1:1. 
        // Otherwise fallback to dnd-kit's transition (for sorting anims) or undefined (CSS).
        transition: isDragging ? 'none' : transition,
        zIndex: isDragging ? 20 : 'auto', // Boost z-index while dragging
        opacity: isDragging ? 0.8 : 1,
        position: 'relative',
        touchAction: 'none', // Critical for touch devices
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            className={`todo-item ${todo.completed ? "completed" : ""}`}
        >
            <div className="todo-content" onClick={() => toggleTodo(todo.id)}>
                <button
                    className={`checkbox ${todo.completed ? "checked" : ""}`}
                    // We want to prevent Drag when clicking the checkbox/button
                    onPointerDown={(e) => {
                        // If we stop propagation here, dnd-kit won't receive the event -> no drag start.
                        // This is correct behavior for interactive elements inside a draggable.
                        // However, dnd-kit sometimes needs a Sensor configuration to ignore buttons.
                        // But stopPropagation is the manual way.
                        e.stopPropagation();
                    }}
                >
                    {todo.completed && "✓"}
                </button>
                <span className="todo-text">
                    {todo.text}
                </span>
            </div>
            <button
                className="delete-btn"
                onClick={(e) => {
                    e.stopPropagation();
                    deleteTodo(todo.id);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Delete task"
            >
                ×
            </button>
        </div>
    );
}

export default TodoItem;
