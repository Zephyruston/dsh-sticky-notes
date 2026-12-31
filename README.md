<p align="center">
  <img src="icon.svg" alt="dsh-sticky-notes" width="96">
</p>

# dsh-sticky-notes

> 一个 DeepSeek Harness (dsh) 插件:在聊天面板显示可折叠、可编辑、可分享的便签小贴士 HUD,并给 AI 暴露读写便签的 model tool。

面向让 AI 跑 Git / gh CLI 的 vibe coding 用户:内置中英文各 20 条 Git 协作默认贴士,每条都带一句可以直接复制发给 AI 的话;支持自定义、导出/导入 JSON 和恢复默认。

## 截图

以下截图来自 `pnpm run sandbox` 启动的隔离环境。

**聊天区便签 HUD**

![聊天区便签 HUD](docs/images/sticky-notes-hud.png)

**「全部便签」管理面板**

![全部便签管理面板](docs/images/sticky-notes-all-notes.png)

**新增 / 编辑便签**

![新增便签](docs/images/sticky-notes-editor.png)

## 特性

- **聊天区 HUD**:挂在 `conversation.input.dock`(会话级,新会话创建后立即显示,无需先发消息),默认悬浮在输入框上方;支持上一条/下一条翻阅、一键复制和收起为小标签
- **可拖动并记住位置**:拖动卡片标题栏或收起后的小标签即可移动 HUD;位置会存到 `localStorage`,切换会话、刷新或重新打开软件后保持不变,并始终限制在可见区域内、优先避开输入区;点「恢复默认位置」回到默认位置。窗口较小时卡片会优先在输入区上方自动收缩,内容在卡片内滚动;空间不足时保留最小可读高度,避免展开后只剩标题栏
- **内置双语默认贴士**:中英文各 20 条,按 **Git 实践**(10 条)与 **GitHub 协作**(10 条)分类,围绕「组织仓库 upstream + 个人 fork origin」的 fork 工作流编写;跟随 dsh 当前语言(zh/en)
- **完全可自定义**:在「全部便签」里新增、编辑、删除便签并按分类筛选,随时可恢复默认
- **导出 / 导入**:导出为 `dsh-sticky-notes.json`;发给朋友后对方在「全部便签 → 导入」选择该文件,即可一次性替换整套便签
- **host 持久化与同步**:便签保存在 host 文件,前端通过需认证的 `/dsh-sticky-notes/api/deck` 同步;`localStorage` 作为缓存与离线回退
- **AI 工具**:host 注册 `sticky_notes_read` 与 `sticky_notes_write` 两个 model tool;AI 写入后 HUD 自动同步并跳到新出现的便签

## 前置条件

- DeepSeek Harness (dsh):支持 `>=0.3.0-alpha.1 <0.4.0` 与 `>=0.4.0-alpha.1 <0.5.0` 两条版本线(见 [compatibility.json](compatibility.json)),需要 dsh CLI(`@deepseek-ai/dsh`)或 DeepSeek Harness Desktop
- Node.js ≥ 24.9(见 `package.json` 的 `engines.node`)
- 本地开发需要 pnpm(`packageManager` 为 `pnpm@12.31.0`)

## 安装

### 从 GitHub 安装

当前通过 [GitHub Release](https://github.com/Zephyruston/dsh-sticky-notes/releases) 与 GitHub 源码分发,暂不发布到 npm:

```sh
# GitHub Release 附带的 tgz(把 <version> 换成实际版本号)
dsh plugin --profile web add https://github.com/Zephyruston/dsh-sticky-notes/releases/download/v<version>/dsh-sticky-notes-<version>.tgz
# GitHub 源码(把 <sha> 换成 40 位 commit SHA)
dsh plugin --profile web add github:Zephyruston/dsh-sticky-notes#<sha>
```

桌面端把 `--profile web` 换成 `--profile desktop`(使用 Desktop 自带的 `dsh` 命令,先完全退出 Desktop),或在 Desktop 的 **Plugins → Add plugin** 填 tgz 的绝对路径。

GitHub 源码安装会在安装时执行 `prepare` 构建产物;pnpm ≥ 10 默认拒绝运行依赖的构建脚本,首次 `add` 失败时按报错把 `allowBuilds` key 写进该 profile 的 `pnpm-workspace.yaml` 后重试。只对可信源授权。

### 本地开发安装

web:

```sh
pnpm install
pnpm run register web   # dsh plugin --profile web add .
pnpm run web            # dsh web --no-open
pnpm run unregister web # 卸载本地注册并清理依赖、bundle 选择、锁文件与配置覆盖
```

桌面端使用同一份产物,不需要单独构建。先打开过一次 DeepSeek Harness Desktop 并完全退出:

```sh
pnpm build
pnpm run register desktop   # 用 Desktop 自带的 dsh 命令装进 desktop profile
# 然后重新打开 DeepSeek Harness Desktop
```

`register desktop` 要求 `dsh` 是 Desktop 安装的命令(菜单 **Manage dsh Command…**;Linux AppImage 首次提示会把命令装到 `~/.local/bin/dsh`,也可用 `DSH_DESKTOP_BIN` 指定);npm 安装的 `dsh` 会拒绝操作 `desktop` profile。不用 CLI 时,可在 Desktop 的 **Plugins → Add plugin** 填仓库绝对路径(先 `pnpm build`)。卸载用 `pnpm run unregister desktop`(Desktop 完全退出后)。

## 使用

1. 新建或打开任意对话,聊天区立即出现便签卡片(无需先发送消息);用「上一条 / 下一条」翻看,「收起」会变成小标签,点小标签重新展开
2. 拖动卡片标题栏可移动 HUD,拖动小标签同样可以移动;松手后位置自动保存,点「恢复默认位置」回到默认位置
3. 卡片上的「复制」把当前便签里的提示语或命令复制到剪贴板
4. 点「全部便签」进入管理面板(按分类分组,顶部可按分类筛选):
   - **新增 / 编辑 / 删除**:编辑器里可选分类,标题必填,删除需要二次确认
   - **导出**:下载当前整套便签为 `dsh-sticky-notes.json`
   - **导入**:选择别人分享的 JSON 文件,一次性替换当前便签(格式错误会给出提示)
   - **恢复默认**:清空自定义内容,回到内置默认贴士
5. 分享给朋友:编辑好后点「导出」,把 JSON 发给对方,对方在「全部便签 → 导入」里选择即可

便签列表为空时,卡片会显示空状态并提供「新增」入口。

## 数据与同步

- host 持久化文件:`$DSH_HOME/dsh-sticky-notes/deck.json`;未设置 `DSH_HOME`(或为空)时为 `~/.dsh/dsh-sticky-notes/deck.json`
- 同步接口:`GET` / `PUT` / `DELETE /dsh-sticky-notes/api/deck`(需认证);前端在挂载时、每 3 秒以及窗口聚焦或页面可见性变化时拉取
- `localStorage` 键 `dsh-sticky-notes:deck:v1` 作为缓存与离线回退;首次连接时若 host 还没有文件,会把旧版本地缓存迁移到 host;翻页位置与折叠状态存在 `dsh-sticky-notes:state:v1`;HUD 拖拽后的位置存在 `dsh-sticky-notes:position:v1`(与便签内容分开,不参与 host 同步)

导出文件与 host 文件共用以下格式:

```json
{
  "format": "dsh-sticky-notes",
  "version": 1,
  "notes": [
    {
      "id": "fork-and-clone",
      "category": "github",
      "title": "先 Fork, 再 Clone 自己的 Fork",
      "body": "组织里的仓库是 upstream, 大家都没有直接写权限; 先 fork 到你自己的账号, 再 clone 你的 fork(叫 origin)到本地, 并把组织仓库加为 upstream(可用 git remote -v 检查)。以后 push 只推 origin, 改动通过 PR 回到 upstream。",
      "code": "请帮我 clone 我的 fork, 并用 git remote add upstream 添加组织仓库; 我 push 只推 origin。"
    }
  ]
}
```

`category` 取值为 `git`、`github` 或 `other`(文件缺少该字段时按 `git` 归一化);`code` 可省略;导入和 host `PUT` 走同一套校验,会自动补齐缺失或重复的 `id`。

## AI 工具

插件在 host 侧注册两个 model tool,方便 AI 给用户写提醒便签:

| Tool | 参数 | 返回 |
| --- | --- | --- |
| `sticky_notes_read` | `category?`(`git` / `github` / `other`)、`locale?`(`zh` / `en`;没有自定义便签时用于选择默认贴士语言,缺省用最近一次界面语言) | `{ source, locale, notes }`;`source` 为 `stored` 或 `default` |
| `sticky_notes_write` | `id?`、`category?`、`locale?`、`title`(必填)、`body`(必填)、`code?` | `{ action, note, total }`;`action` 为 `created` 或 `updated` |

- 省略 `id` 时新建(默认分类 `other`);传已有 `id` 时整条替换其内容(未传 `category` 保持原分类);空标题、空正文或不存在的 `id` 会作为参数错误返回
- 首次写入时如果 host 还没有便签文件,会以 `locale` 指定的语言(缺省用最近一次前端请求带来的界面语言)的内置默认贴士为底稿,再追加或更新
- AI 写入后,前端 HUD 会在下一次轮询(约 3 秒)或窗口重新聚焦时同步,并自动跳到新出现的便签

## 项目结构

```text
src/host/       # host 侧:Cordis 插件、DeckStore(JSON 文件)、StickyService、两个 model tool、需认证的 deck 路由
src/client/     # 浏览器端:locale 词典、conversation.input.dock 便签 HUD、host 同步、localStorage/导入导出
src/shared/     # 双端共享:便签数据模型与分类、中英文默认贴士、导入解析/校验
tests/          # host / client / shared / compat 测试
scripts/        # check / register / unregister / web / watch / sandbox / publish 等脚本
locale/         # 插件元信息(zh/en)
.agents/skills/ # 开发、发布、质量 skill
```

## 开发

| 命令 | 作用 |
| --- | --- |
| `pnpm run check` | 提交前闸门:lint + typecheck + duplication + coverage 并发执行;`--full` 强制重跑 |
| `pnpm build` | 构建 `lib/index.js`(host ESM)与 `lib/client.js`(client CJS),并校验产物 |
| `pnpm test` | vitest + coverage(per-file 100%) |
| `pnpm run publint` | 校验 npm 发布视图(需先 `pnpm build`) |
| `pnpm run sandbox` | 在隔离 `DSH_HOME`(`.tmp/dsh-home`)里启动调试,不触碰 `~/.dsh` |
| `pnpm run watch` | tsdown watch,改动即重出产物 |
| `pnpm run template:check -- --template <模板仓库路径>` | 只读检查模板受管文件是否漂移(也支持 `DSH_TEMPLATE_HOME`) |

更多开发、调试、提交和发布流程见 [CONTRIBUTING.md](CONTRIBUTING.md);编码规范见 [AGENTS.md](AGENTS.md);新增或调整 dsh 版本线按 [UPGRADING.md](UPGRADING.md) 执行,`compatibility.json` 是支持版本的唯一事实源。

## 相关链接

- [GitHub 仓库](https://github.com/Zephyruston/dsh-sticky-notes)
- [Issues](https://github.com/Zephyruston/dsh-sticky-notes/issues)
- [Releases](https://github.com/Zephyruston/dsh-sticky-notes/releases)

## License

[MIT](LICENSE)
