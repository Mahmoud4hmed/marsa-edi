FROM python:3.14-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    MARSA_DOCKER=1 DJANGO_DEBUG=0 SQLITE_PATH=/app/data/db.sqlite3
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir --disable-pip-version-check -r requirements.txt \
    && useradd --system --no-create-home --user-group marsa \
    && install -d -m 700 -o marsa -g marsa /app/data
COPY manage.py entrypoint.sh ./
COPY supplychain/ ./supplychain/
RUN sed -i 's/\r$//' entrypoint.sh && chmod 755 entrypoint.sh
USER marsa
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=6 \
  CMD ["python", "-c", "from urllib.request import urlopen; assert urlopen('http://127.0.0.1:8000/api/session',timeout=4).status == 200"]
ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["gunicorn", "--no-control-socket", "--bind", "0.0.0.0:8000", "--workers", "1", "--threads", "4", "supplychain.wsgi:application"]
