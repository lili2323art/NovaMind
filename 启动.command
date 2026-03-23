#!/bin/bash
# 双击此文件即可启动 Agent 助手
# macOS 上需要先执行一次：chmod +x 启动.command

# 切换到脚本所在目录
cd "$(dirname "$0")"

echo "======================================"
echo "  🤖 正在启动 Agent 助手..."
echo "======================================"

# 检查 Node.js 是否安装
if ! command -v node &> /dev/null; then
  echo "❌ 未找到 Node.js，请先安装：https://nodejs.org"
  read -p "按任意键退出..."
  exit 1
fi

# 检查依赖是否安装
if [ ! -d "server/node_modules" ]; then
  echo "📦 首次启动，正在安装依赖..."
  cd server && npm install && cd ..
fi

# 检查 dist 是否存在，不存在则构建
if [ ! -d "dist" ]; then
  echo "🔨 正在构建前端..."
  npm install
  npm run build
fi

# 检查端口是否被占用，如果占用则先关掉
PID=$(lsof -ti:3001)
if [ -n "$PID" ]; then
  echo "⚠️  端口 3001 已被占用，正在清理..."
  kill -9 $PID 2>/dev/null
  sleep 1
fi

echo "🚀 启动服务器..."
echo ""
echo "  访问地址：http://localhost:3001"
echo "  按 Ctrl+C 停止服务"
echo ""

# 等待一秒后自动打开浏览器
(sleep 2 && open "http://localhost:3001") &

# 启动后端服务（前台运行，关闭窗口即停止）
cd server && node src/index.js
