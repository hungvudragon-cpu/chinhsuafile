# Start DocuCraft Backend & Frontend
$BackendJob = Start-Process -FilePath "D:\Projects\DocuCraft\backend\.venv\Scripts\python.exe" `
  -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
  -WorkingDirectory "D:\Projects\DocuCraft\backend" -PassThru

Write-Host "DocuCraft Backend started (PID $($BackendJob.Id)) at http://127.0.0.1:8000"
Write-Host "Starting DocuCraft Frontend at http://localhost:5173 ..."

Set-Location "D:\Projects\DocuCraft\frontend"
npm run dev
