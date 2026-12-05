---
layout: default
title: Context Propagation
description: This page explains how to propagate request context, such as a request ID or MDC entries, from a Cadence Java client to workflows, activities, and child workflows with a ContextPropagator.
keywords:
  - cadence java context propagation
  - cadence java ContextPropagator
  - cadence java MDC
  - cadence java workflow headers
  - cadence java runWithContext
  - cadence java ScopedValue
permalink: /docs/java-client/context-propagation
---

# Context Propagation

Context propagation copies request-scoped values, such as a request ID, a tenant, or [MDC](https://www.slf4j.org/manual.html#mdc) logging entries, into Cadence headers when a :workflow:, :activity:, or child workflow is started. The :worker: that runs it restores the values before your code runs. The Java client does this with the [`ContextPropagator`](https://www.javadoc.io/doc/com.uber.cadence/cadence-client/latest/com/uber/cadence/context/ContextPropagator.html) interface.

Do not put secrets or large payloads in propagated context. Header values are stored in workflow history.

## Implement a context propagator

The following propagator carries a request ID that application code keeps in the SLF4J MDC. The MDC holds values only if your SLF4J binding supports it, as Logback and Log4j 2 do.

```java
public class RequestIdPropagator implements ContextPropagator {
  private static final String MDC_KEY = "requestId";
  private static final String HEADER_KEY = "request-id";

  @Override
  public String getName() {
    return "request-id";
  }

  @Override
  public Object getCurrentContext() {
    return MDC.get(MDC_KEY);
  }

  @Override
  public Map<String, byte[]> serializeContext(Object context) {
    if (context == null) {
      return Collections.emptyMap();
    }
    return Collections.singletonMap(
        HEADER_KEY, ((String) context).getBytes(StandardCharsets.UTF_8));
  }

  @Override
  public Object deserializeContext(Map<String, byte[]> header) {
    byte[] value = header.get(HEADER_KEY);
    return value == null ? null : new String(value, StandardCharsets.UTF_8);
  }

  @Override
  public void setCurrentContext(Object context) {
    if (context != null) {
      MDC.put(MDC_KEY, (String) context);
    }
  }

  @Override
  public void unsetCurrentContext() {
    MDC.remove(MDC_KEY);
  }
}
```

The client calls these methods as follows:

- When it starts a workflow, schedules an activity, or starts a child workflow, it calls `getCurrentContext` on the calling thread and writes the map returned by `serializeContext` into the headers.
- When a worker receives a workflow or activity task, it passes the task's headers to `deserializeContext`. It calls `setCurrentContext` with the result before your code runs, and `unsetCurrentContext` after it returns.
- `getName` identifies the propagator inside the client. Give each propagator you configure a different name. The name is not written to the headers.

The headers written by all propagators share one map, and `deserializeContext` receives all of it, not only the keys its propagator wrote. Read only your own keys, and choose keys that no other propagator uses.

The worker can call `setCurrentContext` even when the task carries none of that propagator's keys, for example when only another propagator wrote headers. It passes whatever `deserializeContext` returned, `null` in the example above, so handle that value.

`unsetCurrentContext` was added in client 3.12.1.

## Configure the propagators

Configure the propagators in two places: on the `WorkflowClient` that your workers use, and on the `WorkflowOptions` of each workflow you start.

```java
List<ContextPropagator> propagators = Collections.singletonList(new RequestIdPropagator());

WorkflowClient workflowClient =
    WorkflowClient.newInstance(
        service,
        WorkflowClientOptions.newBuilder()
            .setDomain(DOMAIN)
            .setContextPropagators(propagators)
            .build());
WorkerFactory factory = WorkerFactory.newInstance(workflowClient);
```

`service` is the `IWorkflowService` for your transport, created as shown in [Starting workflow executions](/docs/java-client/starting-workflow-executions). Every worker created by this factory uses the client's propagators to restore context for workflow and activity tasks. Workflows on those workers also use them by default for the activities, local activities, and child workflows they start.

Starting a workflow uses only the propagators in its `WorkflowOptions`. The client does not apply the ones in `WorkflowClientOptions`, so a workflow started without `setContextPropagators` carries no context:

```java
MDC.put("requestId", "req-8f42");
try {
  GreetingWorkflow workflow =
      workflowClient.newWorkflowStub(
          GreetingWorkflow.class,
          new WorkflowOptions.Builder()
              .setTaskList(TASK_LIST)
              .setExecutionStartToCloseTimeout(Duration.ofMinutes(5))
              .setContextPropagators(propagators)
              .build());
  workflow.getGreeting("World");
} finally {
  MDC.remove("requestId");
}
```

The workflow, its activities, and its child workflows can then read the value with `MDC.get("requestId")`.

To use a different list for one stub, set it on `ActivityOptions`, `LocalActivityOptions`, or `ChildWorkflowOptions`. For example, an empty list schedules an activity without context:

```java
Activities activities =
    Workflow.newActivityStub(
        Activities.class,
        new ActivityOptions.Builder()
            .setScheduleToCloseTimeout(Duration.ofMinutes(1))
            .setContextPropagators(Collections.emptyList())
            .build());
```

The worker that runs the activity or child workflow restores context only with its own propagators, so a propagator you add here must also be configured on that worker.

## What carries context

| Operation | Context |
|---|---|
| Starting a workflow with a `WorkflowClient` | Read on the calling thread, using the propagators in `WorkflowOptions` |
| `signalWithStart` | Not propagated. The Java client does not add context headers to signal-with-start requests, so the workflow starts without context |
| Activities and local activities | Read on the workflow thread when the activity is scheduled |
| Child workflows | Read on the workflow thread when the child workflow is started |
| `Async.function` and `Async.procedure` | The new workflow thread starts with the context of the thread that created it |
| Continue-as-new | The new run receives the headers that the current run started with |
| Signals, queries, and cancellation requests | Not propagated, because these requests have no headers. Signal handlers run with the context the workflow started with |

Because the workflow reads the current context each time it schedules an activity or starts a child workflow, a change that workflow code makes, such as an `MDC.put` in the workflow method, applies to the activities and child workflows it starts afterward. Continue-as-new is the exception: the client copies the headers from the current run's start event, so the new run gets the context that the current run started with, without those changes.

## Lexically scoped context

Client 3.13.4 and later 3.13.x releases add a `runWithContext(Object context, ContextRunnable task)` method to `ContextPropagator`. The 4.0.0 release does not include it. The worker calls it to run workflow and activity code with the restored context. The default implementation calls `setCurrentContext`, runs the task, and calls `unsetCurrentContext` in a `finally` block, so existing propagators keep working unchanged.

Override `runWithContext` when the context is bound to a scope instead of being set and cleared, such as a Java [`ScopedValue`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/ScopedValue.html) on JDK 25 or later:

```java
public class ScopedRequestIdPropagator implements ContextPropagator {
  public static final ScopedValue<String> REQUEST_ID = ScopedValue.newInstance();
  private static final String HEADER_KEY = "request-id";

  @Override
  public String getName() {
    return "scoped-request-id";
  }

  @Override
  public Object getCurrentContext() {
    return REQUEST_ID.isBound() ? REQUEST_ID.get() : null;
  }

  // serializeContext and deserializeContext are the same as in RequestIdPropagator.

  @Override
  public void runWithContext(Object context, ContextRunnable task) throws Exception {
    if (context == null) {
      task.run();
      return;
    }
    ScopedValue.where(REQUEST_ID, (String) context)
        .call(
            () -> {
              task.run();
              return null;
            });
  }

  // Not called, because runWithContext is overridden.
  @Override
  public void setCurrentContext(Object context) {}

  @Override
  public void unsetCurrentContext() {}
}
```

Start the workflow inside a binding so that `getCurrentContext` can read the value:

```java
String greeting =
    ScopedValue.where(ScopedRequestIdPropagator.REQUEST_ID, "req-8f42")
        .call(() -> workflow.getGreeting("World"));
```

An override of `runWithContext` must call `task.run()` exactly once and let any exception it throws reach the caller. Use `try`/`finally` only for cleanup. Do not catch and suppress the exception, skip the call, or retry it: Cadence relies on these exceptions, including workflow cancellation, reaching the caller. If a propagator breaks this contract, the client throws `ContextPropagatorContractViolationError` instead of continuing as if the task had succeeded.

When you configure several propagators, the first one in the list is the outermost scope.
