@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules (
  echo [init] 第一次运行，安装依赖（约 1 分钟）...
  call npm install --no-audit --no-fund
)
if not exist ".next\BUILD_ID" (
  echo [build] 首次生产启动，构建中...
  call npm run build
)
start "" /min cmd /c "timeout /t 6 /nobreak >nul && start http://127.0.0.1:3100"
echo [run] 雄安工作台（生产模式）：http://127.0.0.1:3100  （Ctrl+C 停止）
call npm run start
