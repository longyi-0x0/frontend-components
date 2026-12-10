import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { isClosedStatus, TodoEditor, type TodoAction, type TodoTask } from '../components/todo/editor';

const meta = { title: 'Plugins/Todo/清单', component: TodoEditor } satisfies Meta<typeof TodoEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

function Demo() {
  const next = useRef(144);
  const [tasks, setTasks] = useState<TodoTask[]>([
    { id: 137, title: '准备产品评审 #会议', done: false },
    { id: 138, parent: 137, title: '收集各组议题，并在 [[产品评审#待确认事项|评审笔记]] 中补上相关资料 #会议', done: false },
    { id: 142, parent: 137, title: '确认评审时间 #会议', done: false },
    { id: 139, title: '整理周报 #写作', done: false, status: 'in-progress', due: '2027-01-15' },
    { id: 140, title: '发出会议邀请 #会议 #沟通', done: true },
    { id: 143, title: '上次评审的准备事项', done: true, status: 'archived' },
  ]);
  async function update(action: TodoAction) {
    if (action.type === 'add') {
      const id = next.current++;
      setTasks(current => {
        const result = [...current];
        const after = result.findIndex(task => task.id === action.after);
        result.splice(after < 0 ? result.length : after + 1, 0, {
          id, title: action.title, done: false, parent: action.parent, status: action.status, due: action.due,
        });
        return result;
      });
      return id;
    }
    setTasks(current => {
      if (action.type === 'drop') {
        const task = current.find(item => item.id === action.id);
        if (!task) return current;
        const result = current.filter(item => item.id !== task.id);
        const target = result.findIndex(item => item.id === action.drop.target);
        result.splice(target < 0 ? result.length : target + Number(action.drop.place === 'after'), 0, {
          ...task, parent: result[target]?.parent, status: action.drop.region, done: isClosedStatus(action.drop.region),
        });
        return result;
      }
      if (action.type === 'remove') {
        const parent = current.find(task => task.id === action.id)?.parent;
        return current.filter(task => task.id !== action.id).map(task => task.parent === action.id ? { ...task, parent } : task);
      }
      return current.map(task => {
        if (task.id !== action.id) return task;
        if (action.type === 'rename') return { ...task, title: action.title };
        if (action.type === 'toggle') return { ...task, done: action.done, status: action.done ? 'done' : 'pending' };
        if (action.type === 'set-due') return { ...task, due: action.due, title: action.rename?.title ?? task.title };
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
