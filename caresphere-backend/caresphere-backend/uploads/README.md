# CareSphere Uploads

This directory stores all patient-uploaded files.

## Subdirectories (auto-created by the server)
- `reports/`       — Lab reports & medical documents (PDF, images)
- `prescriptions/` — Prescription scans
- `avatars/`       — User profile pictures

## Notes
- Max file size: 10 MB (configurable via MAX_FILE_SIZE_MB in .env)
- Allowed types: JPEG, PNG, WebP, PDF, TXT
- Files are served at: http://localhost:5000/uploads/<subdir>/<filename>
- This directory is git-ignored — never commit real patient files
