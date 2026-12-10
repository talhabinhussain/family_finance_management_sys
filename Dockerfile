FROM python:3.13-slim

# Install the pinned uv release used to create the project lockfile.
COPY --from=ghcr.io/astral-sh/uv:0.7.2 /uv /uvx /bin/

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_NO_DEV=1 \
    PATH="/app/.venv/bin:$PATH"

WORKDIR /app

# Install only locked production dependencies in a cacheable layer.
COPY backend/pyproject.toml backend/uv.lock backend/README.md ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-install-project

# Preserve the backend's existing runtime layout. The SQL directory is needed
# by the migration runner and by report queries loaded at runtime.
COPY backend/main.py ./main.py
COPY backend/src ./src
COPY backend/sql ./sql

# Validate the lockfile again after the application files are present.
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-install-project

EXPOSE 7860

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
