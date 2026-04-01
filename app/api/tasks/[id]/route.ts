import { db } from "@/lib/db";
import { TaskPriority, TaskStatus, tasks } from "@/lib/schema";
import { VALID_STATUS_TRANSITIONS } from "@/lib/types";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/tasks/:id
 *
 * Returns a single task by ID, including its parent project.
 *
 * Response: Task & { project: Project }
 *
 * Return 404 if the task does not exist.
 *
 * Drizzle hints:
 *   - Use `db.query.tasks.findFirst({ where: eq(tasks.id, id), with: { project: true } })`
 */
export async function GET(_request: NextRequest, _context: RouteContext) {
  const { id } = await _context.params;

  const task = await db.query.tasks.findFirst({
    where: eq(tasks.id, id),
    with: { project: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  return NextResponse.json(task);
}

/**
 * PATCH /api/tasks/:id
 *
 * Updates a task's fields. Any subset of fields can be sent.
 *
 * Status transition rules (return 400 if violated):
 *   - open → in_progress
 *   - in_progress → in_review | open
 *   - in_review → completed | in_progress
 *   - completed → in_progress
 *
 * Use VALID_STATUS_TRANSITIONS from "@/lib/types" to validate.
 *
 * Non-status fields (title, description, priority, assignee, dueDate, labels)
 * can be updated freely.
 *
 * Return 404 if the task does not exist.
 * Set updatedAt to current timestamp on every update.
 *
 * Drizzle hints:
 *   - First fetch the task to check current status
 *   - Use `db.update(tasks).set({ ... }).where(eq(tasks.id, id)).returning()`
 */
export async function PATCH(_request: NextRequest, _context: RouteContext) {
  const { id } = await _context.params;
  const body = await _request.json();

  const existingTask = await db.query.tasks.findFirst({
    where: eq(tasks.id, id),
  });

  if (!existingTask) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const nextStatus =
    body?.status === "open" ||
    body?.status === "in_progress" ||
    body?.status === "in_review" ||
    body?.status === "completed"
      ? (body.status as TaskStatus)
      : undefined;

  if (
    nextStatus &&
    nextStatus !== existingTask.status &&
    !VALID_STATUS_TRANSITIONS[existingTask.status]?.includes(nextStatus)
  ) {
    return NextResponse.json(
      { error: "Invalid status transition" },
      { status: 400 },
    );
  }

  const priority =
    body?.priority === "low" ||
    body?.priority === "medium" ||
    body?.priority === "high" ||
    body?.priority === "critical"
      ? (body.priority as TaskPriority)
      : undefined;

  const updateData = {
    title: typeof body?.title === "string" ? body.title.trim() : undefined,
    description:
      typeof body?.description === "string" ? body.description.trim() : undefined,
    status: nextStatus,
    priority,
    assignee:
      typeof body?.assignee === "string" ? body.assignee.trim() : undefined,
    dueDate: typeof body?.dueDate === "string" ? new Date(body.dueDate) : undefined,
    labels: Array.isArray(body?.labels)
      ? body.labels.filter((label: unknown) => typeof label === "string")
      : undefined,
    updatedAt: new Date(),
  };

  const [updatedTask] = await db
    .update(tasks)
    .set(updateData)
    .where(eq(tasks.id, id))
    .returning();

  return NextResponse.json(updatedTask);
}

/**
 * DELETE /api/tasks/:id
 *
 * Deletes a task by ID.
 *
 * Return 404 if the task does not exist.
 * Return 200 with the deleted task on success.
 *
 * Drizzle hints:
 *   - Use `db.delete(tasks).where(eq(tasks.id, id)).returning()`
 *   - Check if the returned array is empty for 404
 */
export async function DELETE(_request: NextRequest, _context: RouteContext) {
  const { id } = await _context.params;

  const [deletedTask] = await db
    .delete(tasks)
    .where(eq(tasks.id, id))
    .returning();

  if (!deletedTask) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  return NextResponse.json(deletedTask);
}
