![Night Shift — Schedule a queue of tasks for overnight runs](https://raw.githubusercontent.com/doganarif/paseo-night-shift/main/.github/cover.png)

# Night Shift for Paseo

Night Shift spends subscription quota you would lose at reset. You keep a list of chores, each a prompt for one project and one model. During the hours you set, it starts them one at a time in fresh worktrees and leaves the results for you to review.

![The Night Shift screen in Paseo with a quota meter, a queue of chores, one running job and one job to review](assets/night-shift.png)

## Install from Git

Requires Paseo 0.19.1 or later with plugins enabled on your host.

```sh
paseo plugin add git:doganarif/paseo-night-shift
```

[How it decides, setup and limits](OVERVIEW.md)

## Development

Use Node.js 24 and run the following in the repository.

```sh
npm ci
npm test
npm run typecheck
paseo plugin install "$PWD"
```

Paseo supplies the runtime modules. Installation from Git has no build step.
