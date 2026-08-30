FROM nginxinc/nginx-unprivileged:1.30.4-alpine3.24@sha256:93722936b82ec8a1178d48448e619226680d2de3706a1640800e186cd5fa7fd3

LABEL org.opencontainers.image.source="https://github.com/Ashlxxy/Project-Buitenworks" \
      org.opencontainers.image.description="Buitenworks static-site demo"

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html catalog.html community.html archives.html about.html login.html account.html styles.css scripts.js /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD curl --fail --silent http://127.0.0.1:8080/healthz | grep -qx healthy || exit 1
