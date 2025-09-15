@echo off
echo Creating GitHub repository setup...
echo.
echo Step 1: Add all files to Git
git add .

echo.
echo Step 2: Create initial commit
git commit -m "Initial commit: FixiDesk unified customer support platform with AI orchestration"

echo.
echo Step 3: Add GitHub remote (replace YOUR_USERNAME with your actual GitHub username)
echo git remote add origin https://github.com/YOUR_USERNAME/fixidesk.git

echo.
echo Step 4: Push to GitHub
echo git push -u origin main

echo.
echo NOTE: Please replace YOUR_USERNAME in the remote URL with your actual GitHub username
echo Then run the git remote add and git push commands manually
pause
