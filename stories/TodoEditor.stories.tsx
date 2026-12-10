import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { TodoEditor, type TodoAction, type TodoTask } from '../components/todo/editor';

const meta = { title: 'Plugins/Todo/清单', component: TodoEditor } satisfies Meta<typeof TodoEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

function Demo() {
  const next = useRef(141);
  const [tasks, setTasks] = useState<TodoTask[]>([
    { id: 137, title: '准备产品评审 #会议', done: false },
    { id: 138, parent: 137, title: '收集各组议题，并在 [[产品评审#待确认事项|评审笔记]] 中补上相关资料 #会议', done: false },
    { id: 139, title: '整理周报 #写作', done: false },
    { id: 140, title: '发出会议邀请 #会议 #沟通', done: true },
  ]);
  async function update(action: TodoAction) {
    if (action.type === 'add') {
      const id = next.current++;
      setTasks(current => {
        const result = [...current];
        const after = result.findIndex(task => task.id === action.after);
        result.splice(after < 0 ? result.length : after + 1, 0, { id, title: action.title, done: false, parent: action.parent });
        return result;
      });
      return id;
    }
    setTasks(current => {
      if (action.type === 'remove') {
        const parent = current.find(task => task.id === action.id)?.parent;
        return current.filter(task => task.id !== action.id).map(task => task.parent === action.id ? { ...task, parent } : task);
      }
      return current.map(task => {
        if (task.id !== action.id) return task;
        if (action.type === 'rename') return { ...task, title: action.title };
        if (action.type === 'toggle') return { ...task, done: action.done };
        return { ...task, parent: action.parent };
      });
    });
  }
  return <TodoEditor title="工作" tasks={tasks} onAction={update}
    onTaskDetails={() => {}} onOpenLink={() => {}} scratch={<section className="fc-todo-scratch">
      <h3>草稿</h3><p>评审前确认需求范围。</p>
    </section>} />;
}

export const Checklist: Story = {
  args: { title: '工作', tasks: [], onAction: async () => {}, onOpenLink: () => {}, onTaskDetails: () => {} },
  render: () => <Demo />,
};
