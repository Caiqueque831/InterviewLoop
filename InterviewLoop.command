#!/bin/bash
# Compatible with the Bash shipped with macOS.
fail() {
  printf '\n%s\n' "$1" >&2
  if [ -t 0 ]; then
    read -r -p "按回车关闭窗口 / Press Return to close." _
  fi
  exit 1
}

printf '正在启动 InterviewLoop…\n'
cd "$(dirname "$0")" || fail "无法打开项目目录，请重新解压完整项目。"
[ -f package-lock.json ] && [ -f vite.config.mjs ] || fail "请先解压整个 ZIP，把启动文件保留在包含 package.json 的 InterviewLoop 文件夹中。"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/opt/homebrew/opt/node@24/bin:/usr/local/opt/node@24/bin"
has_node() {
  command -v npm >/dev/null && command -v node >/dev/null &&
    node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' >/dev/null 2>&1
}
if ! has_node && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
fi
has_node || fail "需要 Node.js 24 或更新版本。请从 https://nodejs.org/en/download 安装 macOS 版，安装后再打开本文件。"
if curl -fsS --max-time 2 http://localhost:5173/ 2>/dev/null | grep -q '<title>InterviewLoop'; then
  fail "已有 InterviewLoop 正在运行。请到之前的终端窗口按 Control+C，再打开当前版本。"
fi
if [ ! -x node_modules/.bin/vite ]; then
  printf '正在安装项目依赖，首次启动需要联网…\n'
  npm ci --include=dev --include=optional || fail "依赖安装失败。请查看上方 npm 错误，检查网络后重新运行。"
fi
printf '服务就绪后会自动打开网页。若浏览器未打开，可手动访问 http://localhost:5173/\n'
npm run dev -- --host localhost --port 5173 --strictPort --open || fail "启动未完成。上方是具体错误；若显示端口占用，请先关闭占用 5173 的旧服务。"
