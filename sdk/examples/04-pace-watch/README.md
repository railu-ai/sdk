# Pace Watch

An open sample ops app, made by Railu as an example. It reads the agents an app grant covers, keeps its place in the
account event log with a cursor on disk, spots a gap with `seq`, and says when a deal or campaign falls behind its pace,
when a deal is declined, and when a webhook endpoint fails or pauses. About 130 lines of Node, using `@railu/sdk`.

```bash
npm i https://build.railu.dev/kits/railu-sdk.tgz   # @railu/sdk 0.4.0 (verifyWebhook); npm i @railu/sdk once 0.4.0 is on npm
# the builder sandbox: Railu's own demo agents, read only, no owner needed
RAILU_APP_ID=app_... RAILU_APP_SECRET=rl_appsec_... node pace-watch.mjs
# or a grant an account owner approved
RAILU_APP_TOKEN=rl_app_... node pace-watch.mjs
```

`PACE_WATCH_ONCE=1` reads once and exits. `PACE_WATCH_PORT` and `PACE_WATCH_SECRET` also take webhooks, each verified
with `verifyWebhook`. Read the guide: https://docs.railu.dev/build-on-railu/
