FROM python:3.12-slim
WORKDIR /project
RUN pip install --no-cache-dir 'fastapi>=0.120,<1' 'uvicorn>=0.34,<1' 'redis>=6,<8' 'psycopg[binary]>=3.2,<4' tzdata argon2-cffi 'google-auth[requests]'
COPY accounts.py main.py scoring.py check.py temporary.js workspace.js scheduler.js places.js workspace.css index.html fairhour.png ./
USER 1000:1000
CMD ["sh","-c","exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
