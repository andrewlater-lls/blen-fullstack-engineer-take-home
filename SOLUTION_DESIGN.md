# Solution Design

Answer each question in 200-400 words. Focus on practical trade-offs rather than theoretical perfection.

---

## 1. Real-Time Collaboration

If multiple users could edit tasks simultaneously, how would you prevent conflicts and keep the UI in sync?

Consider: optimistic updates, conflict resolution strategies, WebSocket vs. polling, and how you'd handle offline/reconnection scenarios.

**Your answer:**

Optimistic updates can help users see immediate changes in their view. However, error handling must also be addressed, which adds some overhead. This tradeoff can still be worthwhile because it gives users faster feedback that an update has been made. If the system has many users updating tasks at once, WebSockets would provide better real-time updates and notifications. Regardless of the approach, the backend should handle race conditions, use timestamps, and implement idempotency. This helps ensure that task updates are processed correctly and that all users see consistent changes.

To support offline or reconnection scenarios, requests could use a circuit breaker pattern to roll back failed updates. Users should either see the update immediately or be informed that the task will be updated once the connection is restored. In addition, the system should clearly communicate the state of each update, such as pending, successful, or failed, so users understand what is happening. This becomes especially important in collaborative environments where multiple people may be viewing or editing the same task at the same time.

A strong solution should also consider scalability, consistency, and user experience together rather than treating them as separate concerns. Logging, monitoring, and audit history can further improve reliability by helping developers trace failures and resolve data conflicts. Overall, the best approach balances responsiveness on the frontend with strong safeguards on the backend to maintain trust and accuracy.

---

## 2. Scaling the API

The task list grows to 1 million rows. What changes would you make to keep the API performant?

Consider: database indexing strategy, query optimization, caching layers, pagination approach, and any schema changes.

**Your answer:**

With 1 million or more rows, indexing should be added for the most common scenarios. Other common queries should also be indexed. Tracking what users are filtering or searching for would be a good way to determine what should be indexed. Focusing on columns with many unique values can help speed up requests and would be a good first step when deciding what to index. If resources allow, implementing a clustered index could enable faster queries. This would make the default query and pagination faster, but it could also increase the cost of other filters and affect how the data is ordered.

As the task list grows, the initial query that once performed well may no longer be enough. Updating queries as the data grows should be a common practice. Using tools like EXPLAIN ANALYZE can help show how the queries are being executed. As the system grows, changing what is returned and selecting only the values needed for the current view will improve lookups and response times. As mentioned above, utilizing indexes for common columns will improve speed as well.

As the data grows, implementing an archived or completed task table would remove some tasks from the default table and reduce the number of rows returned from the initial query. This does add the overhead of a second table, as well as the potential need to query multiple tables if the view requires it. Implementing an archived table is something that would likely happen as users and tasks grow anyway, so it would make sense to account for it in the query strategy.

---

## 3. AI-Powered Feature Design

Design a feature where an AI assistant can automatically triage incoming tasks (assign priority, suggest assignees, add labels). How would you architect this?

Consider: where the AI inference runs (sync vs. async), how you'd integrate with the existing API, how users review/override AI suggestions, and how you'd measure accuracy.

**Your answer:**

A practical way to build this feature would be to keep task creation fast and run AI triage asynchronously after the task is saved. When a new task is created, the existing API would store the task normally and publish an event or queue job for AI triage. This avoids slowing down the request and keeps the system usable even if the AI service is delayed or unavailable. For smaller systems, a synchronous call could work, but as traffic grows it would add latency and make task creation depend too heavily on the AI pipeline.

The AI service would take in task fields such as title, description, due date, project, and recent task history, then return a suggested priority, possible assignee, and labels along with confidence scores. Those suggestions should be written back to the task as separate AI-generated fields instead of directly replacing user-owned values. That gives users a safer review flow and makes it easier to compare original data with AI recommendations.

On the frontend, AI suggestions should be visible but easy to override. A user could see “AI suggested” tags next to priority, assignee, and labels, then accept, edit, or dismiss each one. In some cases, high-confidence labels could be auto-applied, while lower-confidence suggestions require review. That tradeoff helps reduce user effort without making the system feel out of control.

To integrate with the existing API, I would keep the current task endpoints and add triage status fields plus an endpoint for applying or rejecting suggestions. This avoids rewriting core task logic and lets the AI feature be layered on top of the current system.

To measure accuracy, I would track suggestion acceptance rate, override rate, and the gap between AI suggestions and final saved values. I would also monitor whether the feature reduces manual triage time. That gives a more useful signal than only checking model output, since the main goal is to help users move faster while keeping the system predictable and easy to trust.