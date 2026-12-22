# CellScope update - Shahriar Kabir (Backend)

Push order: 2 of 5 (Sabiha > Shahriar > Baijid > Afifa > Noboni). Sabiha merges the pull requests.

## What changed in your part
- New files: 0
- Changed files: 2
  - backend/app/experiments.py
  - backend/app/outputs.py
- Unchanged files: 7 (copying them again changes nothing)

## Steps (you already have the repo)
1. Open your ProjectCellscope folder in VS Code (or clone it again: git clone https://github.com/NoboniAhasan/ProjectCellscope.git)
2. Get the latest code and make a new branch:
       git checkout main
       git pull origin main
       git checkout -b update/backend
3. Copy everything INSIDE this zip's cellscope/ folder into the repo folder. Choose Replace when Windows asks.
       cmd/PowerShell:  xcopy <unzipped-folder>\cellscope . /E /H /Y
       Git Bash:        cp -r <unzipped-folder>/cellscope/. .
4. Check: git status  -> should list only the 2 new/changed files above
5. Commit and push:
       git add .
       git commit -m "Backend update: collaborators endpoints and export changes"
       git push -u origin update/backend
6. Open the link git prints -> Create pull request. Do not press Close or Delete branch.

## All your files (9)
- backend/README.md
- backend/app/__init__.py
- backend/app/ai_measurements.py
- backend/app/analysis.py
- backend/app/auth.py
- backend/app/experiments.py
- backend/app/main.py
- backend/app/outputs.py
- backend/requirements.txt
