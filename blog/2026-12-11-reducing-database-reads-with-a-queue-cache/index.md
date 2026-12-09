---
title: "Reducing Database Reads with a Queue Cache"
description: Cadence history queues now cache new tasks in memory. Across our production clusters this reduced Cassandra reads by ~50% and CPU usage by ~15%.
keywords:
  - cadence history queue
  - cadence queue cache
  - cadence database reads
  - cadence cassandra load
date: 2026-12-11
authors: [vladimir-gavrilenko, arzonus]
tags:
  - deep-dive
  - announcement
---

In [Eliminating Noisy Neighbors in Cadence Clusters](/blog/2026/09/28/2026-09-28-eliminating-noisy-neighbors/eliminating-noisy-neighbors) we described History Queue and its components. In this post, we take a closer look at one of the components, the queue reader, which loads tasks from the database.

The history service writes tasks to the database, and then reads them back to execute. Most queue reads return tasks that the same shard saved recently. To avoid these reads, we added an in-memory cache that stores new tasks at the time they are written. Across our production clusters, this reduced database reads by ~50% and Cassandra CPU usage by ~15%.

<!-- truncate -->

## Task Persistence

History tasks describe the work that the history service should do after a workflow update, e.g. scheduling a decision task or firing a timeout. In this post, we focus on two types of tasks that are processed by History Queue:

- **Transfer tasks** are executed as soon as they are created. For example, they push decision and activity tasks to the matching service, or record a workflow in visibility.
- **Timer tasks** are executed at a scheduled time. For example, they fire timeouts, retries, and user timers.

Each history shard has a transfer queue and a timer queue. A task goes through the following steps:

1. The history engine saves the new tasks together with the workflow state, atomically.
2. After the tasks are saved, the shard notifies the queue that there are new tasks.
3. The queue reads the tasks from the database with `GetHistoryTasks` and executes them.

<figure className="blog-figure">

![Without the cache: the history engine saves a task to the database and notifies the queue, and the queue reads the task from the database](./task-persistence.png)

<figcaption>Figure 1: Task persistence without the cache. The queue reads back the task that was just saved.</figcaption>

</figure>

The timer queue also makes one more read on each iteration. It reads the next timer that hasn't fired yet, so it knows when to wake up again.

## Queue Cache

Each shard is owned by a single history host, so we can keep new tasks in a local cache on that host and serve the reads from it instead of the database. When the shard saves new tasks, it first puts them into the cache, and only then notifies the queue. The queue reader then gets the tasks from the cache, or from the database if the cache doesn't have them.

<figure className="blog-figure">

![With the cache: the history engine saves a task to the database, puts it into the cache and notifies the queue, and the queue reads the task from the cache](./queue-cache.png)

<figcaption>Figure 2: Task persistence with the cache. The queue reads the task from memory.</figcaption>

</figure>

In the database, the history tasks of a shard are ordered by task key. The cache holds a copy of the tasks for a range of task keys, and it guarantees that it has every task in this range. A read is served from the cache only if the whole requested range is inside the cache range.

The timer cache keeps the timers for the next five minutes by default. They come from the shard when they are created, or from a background goroutine that prefetches them from the database.

<figure className="blog-figure">

![Timer tasks below the min read level are evicted from the cache, due and prefetched timers up to now + 5 minutes are cached, and later timers are not](./timer-cache-window.png)

<figcaption>Figure 3: Timer tasks in the database (top row) and in the cache (bottom row).</figcaption>

</figure>

The transfer cache is simpler, as there is no prefetch goroutine. Transfer tasks are executed as soon as they are created, so the cache only needs new tasks, and it gets all of them from the shard.

<figure className="blog-figure">

![Transfer tasks below the min read level are evicted from the cache, tasks up to the max read level are cached, and later tasks are not created yet](./transfer-cache-window.png)

<figcaption>Figure 4: Transfer tasks in the database (top row) and in the cache (bottom row).</figcaption>

</figure>

## Why It Is Safe

A cache miss is always safe, because the read falls back to the database. A cache hit is safe only if the cache has every task in the requested range. If a task is missing, the queue never sees it: a timer never fires, or a transfer task is never executed.

To make sure that no task is missing, we rely on the shard lock. The shard generates task IDs, saves the tasks, and puts them into the cache while it holds the lock. So tasks reach the cache in task ID order and before the queue knows about them, and the queue never reads a range that is missing a saved task.

<figure className="blog-figure">

![Under the shard lock, the shard context generates task IDs, saves the workflow and its tasks, then puts the tasks into the cache and notifies the queue](./task-id-mutex.png)

<figcaption>Figure 5: Task IDs are generated, saved, and sent to the queue under the shard lock.</figcaption>

</figure>

All task writes take this locked path. They go through one wrapper around the persistence layer, which puts the tasks into the cache under the lock. The wrapper implements every persistence method explicitly, so if someone adds a new method, the code doesn't compile until they add it to the wrapper too.

If the cache can't be sure that it has every task, we clear it, so that reads go to the database. For example, this happens when a write times out and we don't know whether the tasks were saved, or when the shard moves to another host and back.

## Rollout Results at Uber

After we enabled the cache across all our production clusters, Cassandra reads dropped by ~50%, all Cassandra requests by ~25%, and Cassandra CPU usage by ~15%.

The chart below shows the effect in one of our largest production clusters.

<figure className="blog-figure">

![Enabling the cache in one of our largest production clusters: reads dropped 61%, all requests 26%, and Cassandra CPU 14%, while writes didn't change](./cache-on-results.png)

<figcaption>Figure 6: Cassandra requests and CPU in one of our largest production clusters before and after we enabled the cache.</figcaption>

</figure>

Fewer requests are valuable by themselves, in addition to the CPU savings. Every request has an overhead on the network, on Cassandra and on the history host, and fewer reads leave more room under the persistence rate limits and in the database capacity.

Starting with Cadence v1.4.5, History Queue v2 and both caches are enabled by default. See [Queue Cache](/docs/operation-guide/domain-isolation#queue-cache) for the cache settings.

---

- **Ask a question** - [#cadence-users on CNCF Slack](https://inviter.co/cncf)
- **Open an issue** - [cadence on GitHub](https://github.com/cadence-workflow/cadence/issues)
- **Join the discussion** - [GitHub Discussions](https://github.com/cadence-workflow/cadence/discussions)
