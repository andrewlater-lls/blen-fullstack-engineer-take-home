import { db } from "@/lib/db";
import { projects, tasks } from "@/lib/schema";
import { and, count, eq, ne, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/projects/:id
 *
 * Returns a single project by ID, including task counts.
 *
 * Response fields:
 *   - All project fields
 *   - taskCount: total number of tasks
 *   - completedTaskCount: number of tasks with status "completed"
 *
 * Return 404 if the project does not exist.
 *
 * Drizzle hints:
 *   - Use `db.query.projects.findFirst()` with `where: eq(projects.id, id)`
 *   - Query task counts separately: `db.select({ count: count() }).from(tasks).where(...)`
 */
export async function GET(_request: NextRequest, _context: RouteContext) {
  const { id } = await _context.params;

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, id),
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Consider fetching the project and task counts in parallel if latency becomes a concern.
  const taskCounts = await db
    .select({
      taskCount: count(tasks.id),
      completedTaskCount: sql<number>`count(case when ${tasks.status} = 'completed' then 1 end)`,
    })
    .from(tasks)
    .where(eq(tasks.projectId, id));

  return NextResponse.json({
    ...project,
    taskCount: Number(taskCounts[0]?.taskCount ?? 0),
    completedTaskCount: Number(taskCounts[0]?.completedTaskCount ?? 0),
  });
}

/**
 * PATCH /api/projects/:id
 *
 * Updates a project's fields. Any subset of fields can be sent.
 *
 * Request body (all optional):
 *   - name: New project name — return 409 if duplicate
 *   - description: New description
 *   - status: New status ("active" | "completed" | "archived")
 *
 * Return 404 if the project does not exist.
 * Set updatedAt to current timestamp on every update.
 *
 * Drizzle hints:
 *   - Use `db.update(projects).set({ ... }).where(eq(projects.id, id)).returning()`
 *   - Catch unique constraint violations (error code "23505") and return 409
 */
export async function PATCH(_request: NextRequest, _context: RouteContext) {
  const { id } = await _context.params;

  try {
    const body = await _request.json();
    const updates: {
      name?: string;
      description?: string | null;
      status?: "active" | "completed" | "archived";
      updatedAt: Date;
    } = {
      updatedAt: new Date(),
    };

    if (typeof body?.name === "string") {
      const name = body.name.trim();

      if (!name) {
        return NextResponse.json(
          { error: "Project name is required" },
          { status: 400 },
        );
      }

      // Check if another project with the same name already exists
      const existingProject = await db.query.projects.findFirst({
        where: and(eq(projects.name, name), ne(projects.id, id)),
      });

      if (existingProject) {
        return NextResponse.json(
          { error: "Project name already exists" },
          { status: 409 },
        );
      }

      updates.name = name;
    }

    if (body?.description === null || typeof body?.description === "string") {
      updates.description = body.description;
    }

    if (
      body?.status === "active" ||
      body?.status === "completed" ||
      body?.status === "archived"
    ) {
      updates.status = body.status;
    }

    const [project] = await db
      .update(projects)
      .set(updates)
      .where(eq(projects.id, id))
      .returning();

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        { error: "Project name already exists" },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Failed to update project" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/projects/:id
 *
 * Deletes a project by ID.
 *
 * Business rules:
 *   - Return 404 if the project does not exist
 *   - Return 409 if the project has any non-completed tasks (status != "completed")
 *     with message: "Cannot delete project with active tasks"
 *   - Projects with only completed tasks (or no tasks) can be deleted
 *
 * Drizzle hints:
 *   - First check if project exists
 *   - Count non-completed tasks: `db.select({ count: count() }).from(tasks).where(and(eq(...), ne(tasks.status, "completed")))`
 *   - Use `db.delete(projects).where(eq(projects.id, id))`
 */
export async function DELETE(_request: NextRequest, _context: RouteContext) {
  const { id } = await _context.params;

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, id),
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const activeTaskCount = await db
    .select({ count: count() })
    .from(tasks)
    .where(and(eq(tasks.projectId, id), ne(tasks.status, "completed")));

  if (Number(activeTaskCount[0]?.count ?? 0) > 0) {
    return NextResponse.json(
      { error: "Cannot delete project with active tasks" },
      { status: 409 },
    );
  }

  await db.delete(projects).where(eq(projects.id, id));

  return NextResponse.json(project);

}
