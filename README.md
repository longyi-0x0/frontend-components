# 前端组件库

这里维护 Obsidian 插件实际使用的前端组件、样式和 Storybook 场景，包括跨插件组件和单个插件专用的表单、面板、组合视图。插件与 Storybook 使用同一份组件实现。插件负责接入 Obsidian 和真实数据，Storybook 用样例数据展示界面状态和交互。 [Storybook 站点](https://longyi-0x0.github.io/frontend-components/)

## 本地开发

Storybook 侧栏按组件性质分组。主题令牌归入「设计系统」，页面框架和侧栏归入「布局」，独立控件、表单和列表归入「基础组件」，图谱、画布、图表、编辑器和交互面板归入「重型组件」。

新增场景时，在 story 的 `title` 中使用「分类/组件名」或「分类/类型/组件名」，并设置独立于标题的 `id`，以便调整分类时保留直达链接。

1. 使用 Node.js 24 执行 `npm ci`。
2. 执行 `npm run storybook`，打开 `http://127.0.0.1:6006/`。用于直接开发场景。
3. 用 `npm run build:storybook` 构建静态预览。关闭开发服务器后运行 `npm run preview:storybook`，在浏览器访问 `http://127.0.0.1:6006/`。
4. 用 `npm pack --dry-run` 检查 npm 文件。

## 插件集成

```sh
npm install @lonyi/frontend-components react
```

```tsx
import { ActionButton } from "@lonyi/frontend-components";
import "@lonyi/frontend-components/styles.css";
```

组件包以 ESM 提供 JavaScript、类型和 CSS。Obsidian 插件的构建应将组件和 React 打进 `main.js`，并合入部署用的 `styles.css`。

### 评论鼠标

从包入口导入 `CommentCursor`，并加载 `@lonyi/frontend-components/styles.css`。在带定位的容器中传入 `x` 和 `y`，以像素指定气泡左下角的位置。省略 `number` 时显示空白鼠标气泡，传入编号后显示标记。为编号标记传入 `onActivate` 即可接收鼠标点击和键盘激活，可用 `label` 自定义无障碍名称。调用方负责更新坐标和控制标记的显隐。

传入 `composer` 可在气泡右侧打开输入栏。用 `value` 和 `onValueChange` 控制文本，点勾或按 Enter 调用 `onSubmit`。`onSettings` 和 `onMicrophone` 分别接收调整与听写按钮的点击。传入 `dictation` 可显示听写界面并提供取消、停止和确认回调。调用方负责设置、录音和提交动作。 [跟随鼠标](https://longyi-0x0.github.io/frontend-components/?path=/story/comment-cursor--tracking) · [编号标记](https://longyi-0x0.github.io/frontend-components/?path=/story/comment-cursor--numbered) · [输入评论](https://longyi-0x0.github.io/frontend-components/?path=/story/comment-cursor--composing)

### 大纲导航

从包入口导入 `OutlineNavigator`，并加载 `@lonyi/frontend-components/styles.css`。按内容顺序传入 `items`，每项包含 `id`、`title` 和可选的 `summary`。用 `currentId` 指定当前条目，两侧刻度随距离逐级变暗。用 `visibleIds` 可额外标记可见条目。鼠标停留或键盘聚焦时显示预览，点击或按 Enter 时通过 `onSelect(id)` 通知调用方定位。

用 `side` 匹配外层布局中的摆放位置。默认 `left`，预览向右展开。把导航放在内容右侧时，传入 `side="right"`，预览会向左展开。通过 `--outline-preview-max-width` 按容器调整预览宽度。 [左侧示例](https://longyi-0x0.github.io/frontend-components/?path=/story/outline-navigator--left) · [右侧示例](https://longyi-0x0.github.io/frontend-components/?path=/story/outline-navigator--right)

### 系统建模画布

从包入口导入 `SystemModelingCanvas`，在有明确高度的容器中通过 `model` 和 `layouts` 渲染图形。模型参数存放在 `model.parameters`。用 `view` 指定要素关系图 `structure` 或变量图 `variables`，用 `zoom` 设置适应比例的倍数，用 `selection` 设置选中项。交互变化通过 `onSelectionChange` 和 `onLayoutsChange` 返回。也可以传入 `initialLayouts`，由组件保存拖动后的布局。Storybook 的参数在预览区外通过 Controls 配置。 [数据类型](components/system-modeling/model.ts) · [工单模型示例](stories/service-desk-modeling-fixture.ts)

需要编辑时，从 `@lonyi/frontend-components/system-modeling` 导入 `SystemModelingEditor`，并加载 `@lonyi/frontend-components/system-modeling.css`。工具栏支持点按放置和拖动连线，选中对象后可从画布打开详情。`onEdit(edit, candidate)` 提供待验证的模型与布局，流量变量和对应管线作为一次修改提交。`onLayoutsChange` 返回拖动后的布局。调用方负责验证、保存和提供 `history.undo`、`history.redo`，可用 `reconcileModelingLayouts` 整理布局。 [编辑器场景](stories/SystemModelingEditor.stories.tsx)

同一张变量图在 `layouts.variables` 中存放节点坐标，管线、计算依赖和因果回路共用这些节点。兼容旧版 `sfd` 和 `cld` 布局输入，导入时以 `sfd` 的节点位置为主，补入仅存在于 `cld` 的节点，拖动后通过 `onLayoutsChange` 返回合并后的布局。

在系统要素层，展开的父要素通过区域外框连接，也可以直接连到其中的子要素。点击父要素名称左侧的箭头可折叠或展开。折叠时，跨出区域的连线接到最近可见的父要素，完全位于折叠范围内的连线暂时隐藏。重新展开会恢复原端点，模型关系和布局坐标保持原值。

变量的 `owner` 指向要素或关系。结构层与变量层切换时，变量从归属位置展开或收回。跨层显示会沿用当前的 `selection`，把选中的变量映射到其归属，或在变量图中标出一个要素或关系所承载的变量。Storybook 的「跨层归属」场景可通过 Controls 中的 `view` 体验。

## 发布

1. 在 GitHub 仓库的 Settings → Pages 将 Source 设为 GitHub Actions。
2. 在拥有 `@lonyi` scope 的 npm 账号下完成包的首次发布。然后在 npm 的包设置中添加 GitHub Actions Trusted Publisher，填写仓库 `longyi-0x0/frontend-components` 和工作流文件 `release.yml`。
3. 发布组件改动时更新 `package.json` 和 `package-lock.json` 的版本，合并到 `main`。工作流发布尚未出现在 npm 的版本，并将当前 Storybook 构建部署到 GitHub Pages。

[GitHub Pages 配置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)
