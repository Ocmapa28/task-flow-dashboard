# Run API Server in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'f:\koto\koto work place\Program practice vscode\Task-Flow-Dashboard'; pnpm --filter @workspace/api-server dev"

# Run Frontend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'f:\koto\koto work place\Program practice vscode\Task-Flow-Dashboard'; pnpm --filter @workspace/focusflow dev"

Write-Host "Started both servers in new windows!"
