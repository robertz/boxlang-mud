# The game server, and the specs run in the same image. production/docker-compose.yml
# builds the "app" stage; "test" is what deploy.sh runs the specs in. Always pass
# a --target: the last stage is "test", not the app.

# ── Runtime ──────────────────────────────────────────────────────────────
# The bare BoxLang CLI: BoxExpress runs its own HTTP and websocket server.
# Pinned so a rebuild never changes BoxLang underneath; bump it deliberately.
FROM ortussolutions/boxlang:cli-1.20.0 AS app

ENV APP_DIR=/app
WORKDIR $APP_DIR

# install-bx-module finds its helper scripts through this. ARG, not ENV: any
# BOXLANG_* variable present at runtime makes BoxLang drop .boxlang.json's
# "modules" block, and bx-monitor's settings with it.
ARG BOXLANG_INSTALL_HOME=/usr/local/boxlang

# The base image ships a sample site in /app.
RUN rm -rf /app/* /app/.[!.]*

# bx-compat-cfml: the game is written against it (a NULL column reads as ""),
# as it is installed globally where it's developed.
ARG BOXLANG_MODULES=boxlang-express,bx-mysql,bx-compat-cfml
# install-bx-module always takes the latest from ForgeBox, but this line never
# changes, so Docker reuses the cached layer. Change this to force a fresh pull.
ARG MODULE_CACHE_BUST=2026-12-15.1
RUN install-bx-module "$BOXLANG_MODULES" --local

# bx-monitor is a private package on ForgeBox, which install-bx-module can't
# fetch, so it comes from its public repository: the commit v0.6.0 names, less
# what the package leaves out.
ARG BX_MONITOR_COMMIT=15b8d72eacc30163f22496bfd29af9a35b85dfbf
RUN mkdir -p boxlang_modules/bx-monitor \
	&& curl -fsSL "https://github.com/robertz/bx-monitor/archive/${BX_MONITOR_COMMIT}.tar.gz" \
		| tar -xz --strip-components=1 -C boxlang_modules/bx-monitor \
	&& cd boxlang_modules/bx-monitor \
	&& rm -rf tests scripts run-tests.bxs setup-tests.bxs .editorconfig .gitignore \
	&& grep -q '"version":"0.6.0"' box.json

COPY server.bxs .boxlang.json ./
COPY services/ services/
COPY engine/ engine/
COPY areas/ areas/
COPY help/ help/
# applied at startup by services/Migrator.bx
COPY migrations/ migrations/
COPY public/ public/
COPY scripts/ scripts/

# An ordinary user, not root. BoxLang keeps its home (compiled classes, caches,
# logs) in ~/.boxlang, so the image's copy moves with it. .bx-monitor holds the
# agent id; production/docker-compose.yml mounts a volume there.
RUN useradd --system --create-home --home-dir /home/app --shell /usr/sbin/nologin app \
	&& cp -a /root/.boxlang /home/app/.boxlang \
	&& mkdir -p /app/.bx-monitor \
	&& chown -R app:app /home/app /app
USER app
# the base image sets HOME=/root, where the launcher keeps its startup cache
ENV HOME=/home/app

ENV MUD_PORT=4000
EXPOSE 4000

# Defaults for running the image on its own (1 vCPU / 1GB):
# - Xmx600m + SerialGC: a bounded heap and the low-overhead collector for 1 vCPU / 1GB.
# - MaxDirectMemorySize=64m: Undertow's buffers are off-heap; capped, a spike is
#   a loud OutOfMemoryError rather than a silent OOM-kill.
# - ExitOnOutOfMemoryError: a JVM out of memory exits and the container restarts.
# - user.timezone=UTC: the datasource talks to MySQL in UTC.
ENV JAVA_OPTS="-Duser.timezone=UTC -Xmx600m -Xms128m -XX:+UseSerialGC -XX:MaxDirectMemorySize=64m -XX:+ExitOnOutOfMemoryError"

# Java is started directly rather than through the `boxlang` launcher, which
# appends -XX:TieredStopAtLevel=1 (quick startup, but a long-running server
# never gets fully optimised code). exec keeps Java as PID 1, so it gets the
# container's SIGTERM and the server saves every player before it exits.
CMD ["sh", "-c", "exec java $JAVA_OPTS -XX:TieredStopAtLevel=4 -cp \"$(ls /usr/local/boxlang/lib/boxlang-[0-9]*.jar | head -n 1)\" ortus.boxlang.runtime.BoxRunner server.bxs"]

# ── Tests ────────────────────────────────────────────────────────────────
# The specs, run in the image above: the same BoxLang and modules as
# production. They need MySQL: they create and use boxlang_mud_test with the
# MUD_DB_* login (production/test-image.sh passes a test-only one).

# TestBox, installed from box.json as `box install` does locally. Pinned so a
# rebuild doesn't change CommandBox underneath.
FROM ortussolutions/commandbox:jdk21-alpine-3.24.0 AS testbox
WORKDIR /deps
COPY box.json ./
RUN box install && rm -rf testbox/tests testbox/bx/tests

FROM app AS test
COPY --from=testbox --chown=app:app /deps/testbox testbox/
COPY --chown=app:app tests/ tests/
# some specs check the README names every area
COPY --chown=app:app run-tests.bxs README.md ./
CMD ["boxlang", "run-tests.bxs"]
