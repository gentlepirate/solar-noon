# 把网站放到 GitHub Pages（固定网址）

目标：把「真太阳正午」发布到一个**永远不变**的网址：

```
https://<你的 GitHub 用户名>.github.io/solar-noon/
```

之后每次更新只要把代码推到 GitHub，1～2 分钟后**同一个网址**自动更新，不再换链接。

---

## 已经替你准备好的东西

- `.github/workflows/deploy.yml`：推送到 `main` 分支时自动跑 `npm ci → npm test → npm run build`，并把 `dist/` 发布到 GitHub Pages。
- `package-lock.json`（`npm ci` 需要）、`.gitignore`（不提交 `node_modules/`、`dist/`）、`vite.config.js` 的 `base: './'` 都已配好，不需要改代码。
- 构建在 GitHub 的机器上跑，**你的电脑不需要装 Node.js**。

开始前只需要：一个 GitHub 账号 + 一个 **Public（公开）** 仓库。免费账号的私有仓库不能开 Pages。

---

## 第 1 步：在 GitHub 建一个空仓库

1. 登录 [github.com](https://github.com)，点右上角 **+** → **New repository**。
2. **Repository name** 填 `solar-noon`（换成别的名字也行，网址里就是这个名字）。
3. 选择 **Public**。
4. **不要**勾选 Add a README / Add .gitignore / Choose a license（保持空仓库）。
5. 点 **Create repository**。页面会显示仓库地址，例如 `https://github.com/zhangsan/solar-noon`。

> 网址里的用户名就是你的 GitHub 用户名（一般是小写字母）。仓库名 `solar-noon` 会出现在网址末尾。

---

## 第 2 步：把本地项目传上去（二选一）

先解压 `solar-noon.zip`，得到 `solar-noon` 文件夹。里面应该能看到 `package.json`、`src`、`docs`、`.github`、`.gitignore` 等。

> **看不到 `.github` 或 `.gitignore`？** 它们是隐藏文件：macOS 在 Finder 里按 `⌘ + ⇧ + .`；Windows 资源管理器在「查看」里勾选「隐藏的项目」。

### 方法 A：GitHub Desktop（推荐，全程图形界面）

1. 下载安装 [GitHub Desktop](https://desktop.github.com/)，用你的 GitHub 账号登录。
2. 菜单 **File → Add local repository…**，选择解压后的 `solar-noon` 文件夹。
3. 如果提示 *This directory does not appear to be a Git repository*：点它给的 **create a repository** 链接，Local path 就选这个 `solar-noon` 文件夹，Name 保持 `solar-noon`，Create repository（不要勾选 Initialize with README / .gitignore）。
4. 左下角 Summary 填 `真太阳正午 初始版本`，点 **Commit to main**。
5. 顶部点 **Publish repository**：Repository name 填 `solar-noon`，**取消勾选 Keep this code private**，点 **Publish repository**。
   - 如果第 1 步已经建好同名仓库，Publish 会提示冲突：最简单的处理是删掉第 1 步的空仓库，重新 Publish；或者改用下面的方法 B。

### 方法 B：命令行（电脑上装了 git）

在终端进入解压后的文件夹（把 `<你的用户名>` 换掉）：

```bash
cd path/to/solar-noon
git init -b main
git add .
git commit -m "真太阳正午 初始版本"
git remote add origin https://github.com/<你的用户名>/solar-noon.git
git push -u origin main
```

首次 `git push` 会要求登录 GitHub：用户名填 GitHub 用户名，密码处填 **Personal Access Token**（生成方法见文末「可选」）。或者先装 GitHub Desktop 登录一次，它会帮 git 记住凭据。

如果仓库不是空的（创建时点了 README），先 `git pull --rebase origin main` 再 push；最省事的是建一个真正的空仓库。

---

## 第 3 步：开启 Pages

1. 打开你的仓库页面 → **Settings** → 左侧 **Pages**。
2. **Build and deployment → Source** 选择 **GitHub Actions**。
3. 点仓库顶部的 **Actions** 标签，应能看到 **Deploy to GitHub Pages** 正在运行（绿色转圈，约 1～3 分钟）。
   - 如果它在选 Source 之前已经跑过并失败：点开最近一次运行 → 右上角 **Re-run all jobs**；或改任一文件再 push 一次。
4. 等 `build` 和 `deploy` 两个任务都变成绿色对勾。回到 **Settings → Pages**，顶部会出现：

   **Your site is live at `https://<你的用户名>.github.io/solar-noon/`**

---

## 第 4 步：验收（电脑 + 手机各开一次）

- **电脑**打开 `https://<你的用户名>.github.io/solar-noon/`：
  - 地点栏先显示「正在获取定位…」，随后按 PC 规则走 IP 推测，徽标变成「IP 推测」，说明文案是「PC 版按 IP 推测为…（城市级，可能不准）」。
  - 时间范围有 14 个预设（3 天 … 1 年 / 2 年 / 3 年 / 5 年）+ 一条对数滑块；切到「5 年」应显示 2021/12/16 — 2031/12/16、共 3653 天，图表里每段有全局极值 + 逐年局部极值小字，表格能顺滑滚到底。
- **手机**打开同一网址：首次会询问定位权限；允许 →「浏览器定位」；拒绝 →「IP 推测」。
- 浏览器控制台无报错；页面无横向滚动。

第一次打开可能因为 GitHub Pages 缓存稍慢，刷新即可。

---

## 以后怎么更新

1. 我把改好的代码打成新的 `solar-noon.zip`（或只发改动说明）。
2. 你解压覆盖本地 `solar-noon` 文件夹。
3. GitHub Desktop 会列出改动 → 填一句 Summary → **Commit to main** → **Push origin**；或命令行：

   ```bash
   git add -A
   git commit -m "更新：……"
   git push
   ```

4. 仓库 **Actions** 跑完（1～2 分钟），**原网址自动更新**，不用再动 Settings。

---

## 常见问题

| 现象 | 原因与处理 |
| --- | --- |
| Settings → Pages 里没有 Source=GitHub Actions，或开着 404 | 免费账号仓库必须是 **Public**；确认默认分支叫 `main`（workflow 监听 `main`） |
| Actions 里 `npm ci` 报错 | 确认 `package-lock.json` 和 `package.json` 都在仓库根目录 |
| Actions 报部署权限 / Pages 相关错误 | Settings → Pages → Source 必须选 **GitHub Actions**；Settings → Actions → General 保持允许 Actions（默认） |
| 页面白屏或资源 404 | 确认 `vite.config.js` 里还是 `base: './'`，构建产物 `dist/` 已由 workflow 上传 |
| 仓库里没有 `.github` 文件夹（网页上传常漏掉隐藏目录） | 在仓库页面点 **Add file → Create new file**，文件名填 `.github/workflows/deploy.yml`（输入 `/` 会自动建目录），把下面内容整段粘贴进去，Commit changes。也可以改用 GitHub Desktop / 命令行上传 |
| 改了仓库名或用户名，网址变了 | 这是 GitHub Pages 的规则（网址 = 用户名 + 仓库名）；改名后重新确认 Settings → Pages 即可，页面本身没有写死路径 |

`.github/workflows/deploy.yml` 的完整内容（备用，需要手动新建文件时粘贴）：

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - name: Install dependencies
        run: npm ci
      - name: Run unit tests
        run: npm test
      - name: Build
        run: npm run build
      - name: Configure Pages
        uses: actions/configure-pages@v5
      - name: Upload artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

---

## 旧网站清理（资料空间）

之前那套部署工具每次发布都会生成新的随机子域名，而且**已发布的网站只能在资料空间页面手动删除**（我这边没有删除权限，试过会被系统拒绝）。

等上面的固定网址能正常打开之后：

1. 打开 **资料空间 → AI生成** 文件夹。
2. 删除下列网站条目（名称就是「真太阳正午-随机串」）：

   - 真太阳正午-3w7il4ksnw6h
   - 真太阳正午-5htgc5zrmjqpt
   - 真太阳正午-kcxzforh8ujx8
   - 真太阳正午-ml857r1pyir2o
   - 真太阳正午-jy5fp38j9qpfi
   - 真太阳正午-b6nehma3q523l（当前临时地址，固定网址跑通后再删）

3. 删掉的只是旧链接，不影响 GitHub Pages 上的新站。

---

## 可选：以后让我直接帮你更新

如果你不想每次手动 push，可以生成一个**只对这个仓库有效**的 fine-grained token 发给我，我就能直接推到同一个仓库，网址保持不变：

1. GitHub 右上头像 → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**。
2. **Token name** 随便写；**Expiration** 建议 30 天以内；**Repository access** 选 **Only select repositories** → 只选 `solar-noon`。
3. **Repository permissions** → **Contents** 设为 **Read and write**（如果还想让我顺手帮你开 Pages，再勾 **Pages: Read and write**；你已经手动开过 Pages 就不需要）。
4. Generate token，复制 `github_pat_...` 发我。

安全提醒：不要把 token 写进代码或公开仓库；只选这一个仓库、只给必要权限；不想要了随时在同一页面 **Revoke**。你也可以选择不提供 token，按「以后怎么更新」自己推送。
