Night Shift spends subscription quota you would lose at reset. You keep a list of chores, each a prompt for one project and one model. During the hours you set, it starts them one at a time in fresh worktrees and leaves the results for you to review.

## How it decides

For each limit your provider reports, Night Shift works out where steady use would stand by now. A job starts only while every limit of that provider sits under that line by the reserve you chose. A limit already at 100% is never spent. Providers that report no limit that resets are never spent, so metered billing is never touched.

The chore that has waited longest goes first. One job runs at a time, up to the number of jobs you allow per night.

## Setup

Add a Git project to Paseo and sign in to a provider whose usage Paseo can read. Then add a chore, pick shift hours and turn Night Shift on. Hours follow the clock of the host that runs the daemon.

Pick a mode that never asks for permission. A job that waits on a prompt stays in the Running lane until you answer it.

## What you see

One screen: the state of the shift, a meter per limit with a tick at steady use, and a board with the queue, running jobs and jobs to review. A notification reports what ran when the shift ends.

## Limits

- The shift needs Paseo opened once after the daemon starts. It asks with a notification if that has not happened.
- Jobs are ordinary agents with a `night-shift` label. Archive a job to remove it and its worktree.
- Requires Paseo 0.19.1 or newer.
